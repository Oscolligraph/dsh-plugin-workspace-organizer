# dsh-plugin-workspace-organizer

English | [简体中文](README.zh.md)

A local plugin for DeepSeek Harness (DSH) that adds **virtual categories**, **pinning**, drag-and-drop sorting, search and session status indicators to the workspace list in the sidebar, plus an **overview and category editor** in Settings.

Categories, pins, ordering, assignments and each section's collapsed/expanded state are stored only in the plugin's own state file, **per DSH profile**. The plugin **never moves a real workspace directory and never rewrites the DSH workspace registry**.

## Features

### Sidebar workspace browser

- **Own workspace browser**: replaces the default `sidebar.workspaces` region with the plugin's browser (single-slot shadow registration, priority `-1`).
- **Categories**: create one from the header button, the "＋ New category" row at the bottom of the list, or the Settings page. Each workspace belongs to at most one category; unassigned workspaces appear under "Uncategorized". Categories can be renamed, deleted, moved up/down, or reordered by dragging their handle. "Pinned", "Uncategorized" and "Other sessions" are reserved names.
- **Pinning**: the top "Pinned" section. A pinned workspace is shown only there; unpinning returns it to its previous category (the assignment is kept while pinned). Pinned workspaces can be reordered by dragging.
- **Drag and drop**: drag a workspace onto a category / Uncategorized / Pinned section, or onto the upper or lower half of another workspace to insert it at that position. Drag a category by its handle to reorder categories.
- **Context menu / "⋯" menu**: workspaces offer new session, rename, pin/unpin, move to category and delete; sessions offer open, pin/unpin and archive/unarchive. Archiving a session that still has work running asks for confirmation, then stops that work and archives (the same flow as the built-in browser); unarchiving is one click.
- **Search**: the header search button or `Ctrl+K` (`Cmd+K` on macOS) calls DSH's session search stream (`searchStream`). If the host does not provide it or the call fails, the plugin falls back to local title filtering and says so above the results. Archived sessions can be toggled from the search bar.
- **Shortcuts**: `Ctrl+K` / `Cmd+K` opens search; `Ctrl+O` / `Cmd+O` adds a workspace.
- **Other sessions**: sessions that do not belong to any workspace are collected in a collapsible "Other sessions" section.
- **Blank sessions**: matching the built-in browser, a new session that has no conversation yet is shown only while it is the current main-view session, at the top of its workspace (or of "Other sessions"). After you switch to another session it is hidden from the list. This is a display rule, not deletion of session data; DSH reuses that blank session the next time you start a new session. Blank sessions are also hidden while a global panel such as Settings is open.
- **Remembered collapsed state**: the collapsed/expanded state of "Pinned", "Uncategorized", "Other sessions" and every category section is saved with the organizer data, so DSH reopens with the sections as you left them. New categories start expanded; deleting a category also removes its collapsed record.
- **Typography**: workspace row titles use 14px / 20px, matching the bottom-left account name (14px); session titles use 13px and are indented relative to their workspace. Workspace rows always keep the small folder icon, collapsed or expanded.
- **Session status indicators** (leading dot on each session row):
  - **Working**: a blue dot slowly turns into a hollow blue ring and back (3 s loop).
  - **Needs input** (approval, plan review or question): the same slow dot ↔ hollow ring animation in yellow (3 s loop).
  - **Done and unread**: a static green dot. **Failed and unread**: a static red dot.
  - Idle or already-read sessions show no dot; archived and blank sessions are not decorated. The dots carry accessible labels and respect `prefers-reduced-motion`.
- **Chinese / English**: follows DSH's active language (`ctx.locale` namespace `workspaceOrganizer`).
- **Wallpaper Engine compatibility**: uses DSH theme tokens (`--dsw-*`) and translucent surfaces only. It does not paint opaque backgrounds or override global styles, and leaves the `[data-slot="sidebar"]` element and the glass styles injected by the Wallpaper Engine plugin untouched. Menus and dialogs use the theme menu surface tokens and `--dsw-menu-backdrop-filter`. No DOM or CSS selectors are shared with other plugins beyond the documented `sidebar.workspaces` slot.

### Settings page — "Workspace organizer"

Registered at `settings.section` (id `workspace-organizer`, order 30) with a navigation icon, and shown on the Settings page (and on the plugin's row on the Plugins page):

- **Overview**: totals for workspaces, categories, pinned workspaces and uncategorized workspaces; a per-section distribution bar; session status counts (working / needs input / unread done / failed) when the host exposes session statuses; and the workspace list grouped the same way as the sidebar.
- **Edit categories**: create categories (trimmed, 40-character limit, reserved-name and duplicate checks), rename, move up/down, and delete after an explicit confirmation (the category's workspaces move to Uncategorized; no workspace, folder or session is deleted). Every workspace can be moved to a category (or back to Uncategorized) from a dropdown and pinned/unpinned from the same row. Choosing a category has the same meaning as in the sidebar: the workspace moves there and is unpinned if it was pinned (the row says so); its category assignment is kept while it is merely pinned. Changes are shared live with the sidebar and saved through the same store.

## Compatibility

- Target host: DeepSeek Harness `0.4.0-rc.1` (`engines.dsh: >=0.4.0-rc.1`); compatibility re-checked against the running `0.4.0-rc.2` runtime. Other host versions are untested.
- Uses only built-in client packages already loaded by DSH: `@deepseek-ai/dsh-client-runtime`, `@deepseek-ai/dsh-client-locale`, `@deepseek-ai/dsh-client-ui-slots`, `@deepseek-ai/dsh-client-ui-sidebar`, `@deepseek-ai/dsh-client-ui-workspace`, `@deepseek-ai/dsh-api-session-controller`, `@deepseek-ai/dsh-api-workspace-controller`.
- No third-party npm dependencies; no build step. `index.js` (host, ESM) and `client.js` (browser module) are loaded as-is.

## Installation

The package directory is `dsh-plugin-workspace-organizer`.

- Install it as a local bundle with DSH's plugin manager (`plugin_manager` → `install_bundle`, passing the absolute path of this directory), then enable it if it is not enabled automatically.
- The host entry `index.js` exports `inject = ['webServer']` and `apply(ctx)` and mounts under the patch id `workspace-organizer` from `cordis.patch.yml`. The client entry `client.js` is exported as `./client` and registers a module whose service `inject` is `['slots', 'locale', 'sessions', 'workspaces', 'uiWorkspace']`.
- Updating or uninstalling keeps the state file; disable the bundle in the plugin manager to return to the built-in workspace browser. If the page does not pick up a change automatically, refresh DSH.
- After installation, open **Settings → Workspace organizer** to see the overview and category editor, and use the workspace list in the sidebar as before.

## Data and privacy

- State is saved **per DSH profile** at `<profileDir>/.dsh-workspace-organizer/state.json`. `profileDir` is resolved from `DSH_PROFILE_DIR`, then `ctx.baseDir` (when absolute), then `$DSH_HOME/profiles/$DSH_PROFILE`, then `~/.dsh/profiles/desktop`. The `web` and `desktop` profiles therefore keep separate data.
- State shape: `{ version: 1, categories: [{ id, name }], assignments: { [workspaceId]: categoryId }, pinnedWorkspaceIds: [...], order: { [sectionKey]: [...] }, collapsedSections: [sectionKey, ...] }`. A `sectionKey` is a category id or `__uncategorized__`; the Pinned order is expressed by `pinnedWorkspaceIds`; `collapsedSections` lists the sections that are collapsed (category ids, or `__pinned__`, `__uncategorized__`, `__other__`) and defaults to an empty array (everything expanded) when absent.
- Writes are atomic (temporary file in the same directory, then rename) and serialized through a queue. Each write from the plugin carries the revision it is based on and a strictly increasing write stamp; the host applies a stamped write only if its stamp is newer than the stored one. A late request or another tab therefore cannot overwrite newer data with older state. A corrupt state file is preserved as `state.corrupt-<timestamp>.json` before the first successful rewrite and is never silently deleted.
- If the state cannot be read (HTTP error, network failure or malformed response), the sidebar list and the Settings page stay **read-only** and show an explicit error with a Retry button. The plugin never fabricates an empty editable board in that case, so the first edit cannot erase stored organization data.
- Deleting a workspace or a category only removes the corresponding ids / assignments from plugin state. Real directories and DSH session data are not touched. Renaming, deleting a workspace, creating or archiving a session call DSH's official client APIs, exactly like the built-in browser.
- The only network request the plugin makes is same-origin `fetch` to its own `/api/workspace-organizer/state` route, which requires the normal DSH web authentication.

## HTTP API

- `GET /api/workspace-organizer/state` → `200 { ok: true, state, exists, corrupt, writeStamp }` (`exists: false`, `writeStamp: 0` and an empty state when no file exists; an empty state with `corrupt: true` when the file is unreadable). `writeStamp` is the stamp of the stored state, `0` for a file written before stamps existed.
- `PUT /api/workspace-organizer/state` with a body of `state`, `{ "state": ... }` or `{ "state": ..., "stamp": 123 }` → `200 { ok: true, state, applied, writeStamp }`. With a valid positive safe-integer `stamp`, the write is applied only when the stamp is strictly greater than the stored one; otherwise the response is still `200` with `applied: false` and the current stored state. The plugin's own client always sends a stamp; legacy writes without one are accepted unchanged and keep the stored stamp. Errors: `400 invalid-state`, `400 invalid-stamp`, `400 invalid-json`, `413 payload-too-large`, `405 method-not-allowed` (with `Allow: GET, PUT`), `404 not-found`. Authentication is required by default (the browser's same-origin credentials are sent automatically).
- Request body limit: 256 KB. Category names are trimmed and truncated to 40 characters; at most 500 categories; `order` allows at most 1000 keys and 5000 ids per key; `collapsedSections` allows at most 5000 entries, each a string of 1–256 characters, with duplicates removed.

## Known boundaries

- The plugin shadows the single `sidebar.workspaces` slot. Child extensions declared by the built-in browser (for example entries of third-party plugins on `sidebar.workspaces.header.action` or `sidebar.session.row.action`) are not rendered in the plugin's list; the plugin does not redeclare those already-declared child slots.
- In rail mode (the collapsed icon column) only three buttons are shown: expand sidebar, search and add workspace. Clicking search expands the sidebar first.
- Compared with the built-in browser, the plugin does not offer: built-in view options (group by workspace / workspace tree / flat; manual or updated ordering; archived filters beyond the show toggle), current-session highlighting and auto-expanding its workspace, pinned-session-first ordering, session rename or fork, the recent-directory flow of "Add workspace", and third-party buttons on the built-in browser's sub-slots. Disabling the plugin returns to the built-in list; organizer data is kept.
- Session status dots follow the built-in browser's rules: a session with a pending interaction of kind `approval`, `plan-review` or `question` shows a yellow dot (any other pending kind is ignored, as in the built-in sidebar); otherwise it is working when the host's live status says `running: true` (falling back to the session summary until the live status arrives) or when one of its subagent sessions is running; otherwise a completion reminder that is unread shows a static green dot, or a static red dot when it also reports failure. Idle or already-read sessions have no dot. With `prefers-reduced-motion: reduce` animations stop: both working and needs-input show a static hollow ring, in blue and yellow respectively.
- The plugin is read-only until its state has loaded successfully. While it is loading or after a load error, the sidebar shows an error with Retry instead of a workspace list and the Settings page shows the same error; it does not silently treat the board as empty.
- The write-stamp rule only orders the plugin's own stamped writes. Writes without a stamp (for example a manual edit of the state file through the API) are accepted as before; do not mix unstamped writers with a running plugin.
- Search depends on the host's `sessions.searchStream`; the fallback only filters session titles locally and has no message snippets. Like the built-in browser, it does not return blank sessions.
- Category names longer than 40 characters are truncated instead of rejected.
- There is no import/export UI for moving organizer state between profiles; the state file can be copied by hand.
- Collapsed state is remembered per section (category, Pinned, Uncategorized, Other sessions) only; expanding or collapsing the session list under an individual workspace is not persisted. Category ids in `collapsedSections` that no longer exist are pruned on the next load.

## Verification

- Host state module: 28 automated cases pass (state validation including deduplication and rejection of malformed `collapsedSections`, atomic writes, concurrent writes, corrupt-file recovery, route auth and error codes, and the write-order stamp protocol: newer stamp applied and persisted, stale/equal stamps rejected without touching the file, late older stamp unable to win, invalid stamps refused, legacy unstamped writes keeping the stored stamp, large safe-integer stamps).
- Client and host scripts pass `node --check`; the Chinese and English dictionaries are aligned at 117 keys each.
- Live slot inspection on DSH `0.4.0-rc.1` / `0.4.0-rc.2`: the `sidebar.workspaces` occupant at priority `-1`, the `settings.section` entry `workspace-organizer` (order 30) and the matching `settings.section.icon` entry are all active.
- Visual appearance, animation timing, pointer/keyboard interaction and the glass overlay under Wallpaper Engine were **not** exercised in a real desktop session in this environment; they need to be confirmed in the running DSH window.

## License

[MIT](LICENSE)
