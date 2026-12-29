/**
 * dsh-plugin-workspace-organizer — host half.
 *
 * Persists the user's virtual workspace structure (categories, one category per
 * workspace, pinned workspaces, manual ordering and collapsed sections) inside the current DSH
 * profile directory. It never moves real workspace directories and never writes
 * to the DSH workspace registry.
 *
 * Storage: <profileDir>/.dsh-workspace-organizer/state.json
 *   profileDir is DSH_PROFILE_DIR (verified in the desktop host), falling back
 *   to ctx.baseDir, then $DSH_HOME/profiles/$DSH_PROFILE, then ~/.dsh/profiles/desktop.
 *
 * HTTP (same-origin, authenticated by the DSH web server by default):
 *   GET  /api/workspace-organizer/state -> 200 { ok: true, state, exists, corrupt, writeStamp }
 *   PUT  /api/workspace-organizer/state  body { state, stamp } | state
 *                                        -> 200 { ok: true, state, applied, writeStamp }
 *                                        -> 400 { ok: false, error: 'invalid-state' | 'invalid-json' | 'invalid-stamp' }
 *                                        -> 413 { ok: false, error: 'payload-too-large' }
 *
 * Write ordering: the client sends a strictly increasing numeric `stamp` with
 * each wrapped write. The host persists the highest stamp as `_writeStamp` and
 * ignores (applied: false) any stamped write that is not newer, so a slow
 * in-flight save can never overwrite a newer state. Unstamped legacy writes
 * (including a raw state body) are still accepted and keep the current stamp.
 */
import { promises as fsp, existsSync } from 'node:fs'
import path from 'node:path'
import os from 'node:os'

export const inject = ['webServer']

const ROUTE = '/api/workspace-organizer/state'
const STATE_DIR = '.dsh-workspace-organizer'
const STATE_FILE = 'state.json'
const MAX_BODY_BYTES = 256 * 1024
const MAX_CATEGORIES = 500
const MAX_CATEGORY_NAME = 40
const MAX_ID_LENGTH = 256
const MAX_ORDER_KEYS = 1000
const MAX_ORDER_IDS = 5000

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function emptyState() {
  return { version: 1, categories: [], assignments: {}, pinnedWorkspaceIds: [], order: {}, collapsedSections: [] }
}

/**
 * Validate and normalize a persisted state. Returns null when the shape is not
 * a workspace-organizer state; otherwise returns a fresh normalized state.
 * Lenient where losing the whole state would be worse than cleaning it
 * (unknown ids in `order`, duplicate entries, over-long names are cleaned);
 * strict about types and container shapes.
 */
export function normalizeState(raw) {
  if (!isRecord(raw)) return null
  if (raw.version !== undefined && raw.version !== 1) return null
  const out = emptyState()

  if (raw.categories !== undefined) {
    if (!Array.isArray(raw.categories) || raw.categories.length > MAX_CATEGORIES) return null
    const seenIds = new Set()
    for (const category of raw.categories) {
      if (!isRecord(category)) return null
      if (typeof category.id !== 'string' || category.id.length === 0 || category.id.length > MAX_ID_LENGTH) return null
      if (typeof category.name !== 'string') return null
      const name = category.name.trim().slice(0, MAX_CATEGORY_NAME).trim()
      if (!name) return null
      if (seenIds.has(category.id)) continue
      seenIds.add(category.id)
      out.categories.push({ id: category.id, name })
    }
  }

  if (raw.assignments !== undefined) {
    if (!isRecord(raw.assignments)) return null
    const known = new Set(out.categories.map((category) => category.id))
    for (const [workspaceId, categoryId] of Object.entries(raw.assignments)) {
      if (typeof categoryId !== 'string') return null
      if (workspaceId.length === 0 || workspaceId.length > MAX_ID_LENGTH) continue
      if (!known.has(categoryId)) continue
      out.assignments[workspaceId] = categoryId
    }
  }

  if (raw.pinnedWorkspaceIds !== undefined) {
    if (!Array.isArray(raw.pinnedWorkspaceIds) || raw.pinnedWorkspaceIds.length > MAX_ORDER_IDS) return null
    const seen = new Set()
    for (const workspaceId of raw.pinnedWorkspaceIds) {
      if (typeof workspaceId !== 'string' || workspaceId.length === 0 || workspaceId.length > MAX_ID_LENGTH) return null
      if (seen.has(workspaceId)) continue
      seen.add(workspaceId)
      out.pinnedWorkspaceIds.push(workspaceId)
    }
  }

  if (raw.order !== undefined) {
    if (!isRecord(raw.order)) return null
    const keys = Object.keys(raw.order)
    if (keys.length > MAX_ORDER_KEYS) return null
    for (const key of keys) {
      const list = raw.order[key]
      if (key.length === 0 || key.length > MAX_ID_LENGTH) return null
      if (!Array.isArray(list) || list.length > MAX_ORDER_IDS) return null
      const seen = new Set()
      const ids = []
      for (const workspaceId of list) {
        if (typeof workspaceId !== 'string' || workspaceId.length === 0 || workspaceId.length > MAX_ID_LENGTH) return null
        if (seen.has(workspaceId)) continue
        seen.add(workspaceId)
        ids.push(workspaceId)
      }
      out.order[key] = ids
    }
  }

  if (raw.collapsedSections !== undefined) {
    if (!Array.isArray(raw.collapsedSections) || raw.collapsedSections.length > MAX_ORDER_IDS) return null
    const seen = new Set()
    for (const key of raw.collapsedSections) {
      if (typeof key !== 'string' || key.length === 0 || key.length > MAX_ID_LENGTH) return null
      if (seen.has(key)) continue
      seen.add(key)
      out.collapsedSections.push(key)
    }
  }

  return out
}

export function resolveProfileDir(ctx) {
  const envDir = typeof process.env.DSH_PROFILE_DIR === 'string' ? process.env.DSH_PROFILE_DIR.trim() : ''
  if (envDir) return path.resolve(envDir)
  // `baseDir` is a Cordis service property: reading it without declaring it in
  // `inject` throws. This fallback is optional, so never let it break the plugin.
  let baseDir = ''
  try {
    baseDir = ctx && typeof ctx.baseDir === 'string' ? ctx.baseDir : ''
  } catch {
    baseDir = ''
  }
  if (baseDir && path.isAbsolute(baseDir)) return path.resolve(baseDir)
  const home = typeof process.env.DSH_HOME === 'string' && process.env.DSH_HOME.trim()
    ? process.env.DSH_HOME.trim()
    : path.join(os.homedir(), '.dsh')
  const profile = typeof process.env.DSH_PROFILE === 'string' && process.env.DSH_PROFILE.trim()
    ? process.env.DSH_PROFILE.trim()
    : 'desktop'
  return path.join(home, 'profiles', profile)
}

class HttpError extends Error {
  constructor(status, code) {
    super(code)
    this.status = status
    this.code = code
  }
}

function sendJson(res, status, payload, extraHeaders) {
  if (res.headersSent) return
  const body = JSON.stringify(payload)
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
    ...(extraHeaders || {}),
  }
  res.writeHead(status, headers)
  res.end(body)
}

function readJsonBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0
    let tooLarge = false
    const chunks = []
    req.on('data', (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buf.length
      if (size > limit) tooLarge = true
      else chunks.push(buf)
    })
    req.on('end', () => {
      if (tooLarge) {
        reject(new HttpError(413, 'payload-too-large'))
        return
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(new HttpError(400, 'invalid-json'))
      }
    })
    req.on('error', () => reject(new HttpError(400, 'request-aborted')))
    req.on('aborted', () => reject(new HttpError(400, 'request-aborted')))
  })
}

export function apply(ctx) {
  const profileDir = resolveProfileDir(ctx)
  if (!existsSync(profileDir)) {
    throw new Error(`[workspace-organizer] DSH profile directory was not found: ${profileDir}`)
  }
  const stateDir = path.join(profileDir, STATE_DIR)
  const stateFile = path.join(stateDir, STATE_FILE)
  const webServer = ctx && ctx.webServer
  if (!webServer || typeof webServer.register !== 'function') {
    throw new Error('[workspace-organizer] the webServer service is unavailable; cannot register the state route')
  }

  let writeChain = Promise.resolve()

  async function readState() {
    let text
    try {
      text = await fsp.readFile(stateFile, 'utf8')
    } catch (err) {
      if (err && err.code === 'ENOENT') return { state: emptyState(), exists: false, corrupt: false, writeStamp: 0 }
      throw err
    }
    let parsed
    try {
      parsed = JSON.parse(text)
    } catch {
      return { state: emptyState(), exists: true, corrupt: true, writeStamp: 0 }
    }
    const normalized = normalizeState(parsed)
    if (!normalized) return { state: emptyState(), exists: true, corrupt: true, writeStamp: 0 }
    // `_writeStamp` is write ordering metadata stored beside the state. It is
    // never part of the normalized state that API clients or the UI see.
    const writeStamp = isRecord(parsed) && Number.isSafeInteger(parsed._writeStamp) && parsed._writeStamp > 0 ? parsed._writeStamp : 0
    return { state: normalized, exists: true, corrupt: false, writeStamp }
  }

  async function writeState(state, stamp) {
    await fsp.mkdir(stateDir, { recursive: true })
    // Never silently destroy an unreadable previous file: park it beside the
    // new state before the first successful write.
    try {
      const previous = await fsp.readFile(stateFile, 'utf8')
      let previousValid = false
      try {
        previousValid = normalizeState(JSON.parse(previous)) !== null
      } catch {
        previousValid = false
      }
      if (!previousValid) {
        const backup = path.join(stateDir, `state.corrupt-${Date.now()}.json`)
        await fsp.rename(stateFile, backup)
      }
    } catch (err) {
      if (!err || err.code !== 'ENOENT') throw err
    }
    const tmp = path.join(stateDir, `.state.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`)
    const body = `${JSON.stringify(stamp > 0 ? { ...state, _writeStamp: stamp } : state, null, 2)}\n`
    try {
      await fsp.writeFile(tmp, body, 'utf8')
      await fsp.rename(tmp, stateFile)
    } catch (err) {
      try {
        await fsp.unlink(tmp)
      } catch {
        // best effort cleanup of our own temp file
      }
      throw err
    }
  }

  function enqueueWrite(state, stamp) {
    const run = writeChain.then(async () => {
      const current = await readState()
      // Decide inside the write chain, so request arrival order cannot bypass
      // the stamp check. A stale write must never overwrite a newer state.
      if (stamp !== null && stamp <= current.writeStamp) {
        return { applied: false, state: current.state, writeStamp: current.writeStamp }
      }
      const nextStamp = stamp !== null ? stamp : current.writeStamp
      await writeState(state, nextStamp)
      return { applied: true, state, writeStamp: nextStamp }
    })
    writeChain = run.then(() => undefined, () => undefined)
    return run
  }

  async function handler(req, res) {
    try {
      const method = req.method || 'GET'
      const pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname
      if (pathname !== ROUTE) {
        sendJson(res, 404, { ok: false, error: 'not-found' })
        return
      }
      if (method === 'GET') {
        const result = await readState()
        sendJson(res, 200, { ok: true, state: result.state, exists: result.exists, corrupt: result.corrupt, writeStamp: result.writeStamp })
        return
      }
      if (method === 'PUT') {
        const body = await readJsonBody(req, MAX_BODY_BYTES)
        const wrapped = isRecord(body) && Object.prototype.hasOwnProperty.call(body, 'state')
        const candidate = wrapped ? body.state : body
        const state = normalizeState(candidate)
        if (!state) {
          sendJson(res, 400, { ok: false, error: 'invalid-state' })
          return
        }
        let stamp = null
        if (wrapped && body.stamp !== undefined) {
          if (!Number.isSafeInteger(body.stamp) || body.stamp <= 0) {
            sendJson(res, 400, { ok: false, error: 'invalid-stamp' })
            return
          }
          stamp = body.stamp
        }
        const result = await enqueueWrite(state, stamp)
        sendJson(res, 200, { ok: true, state: result.state, applied: result.applied, writeStamp: result.writeStamp })
        return
      }
      sendJson(res, 405, { ok: false, error: 'method-not-allowed' }, { allow: 'GET, PUT' })
    } catch (err) {
      if (err instanceof HttpError) {
        sendJson(res, err.status, { ok: false, error: err.code })
        return
      }
      sendJson(res, 500, { ok: false, error: 'internal' })
    }
  }

  ctx.effect(() => webServer.register({ kind: 'exact', path: ROUTE, handler }), 'workspace-organizer: state route')
}

export const __internals = { ROUTE, STATE_DIR, STATE_FILE, HttpError }
