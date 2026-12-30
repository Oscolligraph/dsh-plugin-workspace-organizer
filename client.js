/**
 * dsh-plugin-workspace-organizer — client half.
 *
 * Takes over the `sidebar.workspaces` slot (priority -1) and renders a
 * workspace browser with virtual categories, a global pinned section and
 * drag/drop ordering. All organization data lives in the plugin's own state
 * file (per DSH profile); real workspace folders and the DSH workspace
 * registry are never moved or rewritten by this plugin.
 */
window.__ModuleLoader__.load({
  id: 'dsh-plugin-workspace-organizer',
  factory(require) {
    'use strict';
    const React = require('react');
    const ReactDOM = require('react-dom');
    const h = React.createElement;
    const useState = React.useState;
    const useEffect = React.useEffect;
    const useRef = React.useRef;
    const useMemo = React.useMemo;
    const useCallback = React.useCallback;
    const useSyncExternalStore = React.useSyncExternalStore;
    const useLayoutEffect = React.useLayoutEffect;
    const useStableId = React.useId || function useFallbackDialogId() { return 'wo-dialog-title'; };

    const NS = 'workspaceOrganizer';
    const API = '/api/workspace-organizer/state';
    const MIME = 'application/x-dsh-workspace-organizer';
    const PINNED = '__pinned__';
    const UNCATEGORIZED = '__uncategorized__';
    const OTHER = '__other__';
    const MAX_NAME = 40;
    const MAX_RESULTS = 200;
    const STYLE_ID = 'dsh-workspace-organizer-style';

    const CSS = `
.wo-root, .wo-root *, .wo-root *::before, .wo-root *::after { box-sizing: border-box; }
.wo-root { position: relative; display: flex; flex-direction: column; flex: none; min-height: 0; max-height: 100cqh; color: var(--dsw-alias-label-primary, #1f2329); font-size: 14px; line-height: 20px; }
.wo-root.wo-rail { flex: none; align-items: center; max-height: none; }
.wo-root.wo-search-open { height: 100cqh; }
.wo-header { display: flex; align-items: center; justify-content: flex-end; gap: 4px; height: 36px; flex: none; padding-inline-start: var(--dsh-sidebar-row-padding, 12px); border-radius: var(--dsw-radius-md, 8px); color: var(--dsw-alias-label-tertiary, #8a8f98); overflow: hidden; }
.wo-header.wo-rail { flex-direction: column; height: auto; padding: 6px 0 0; align-items: center; }
.wo-header .wo-title { margin-inline-end: auto; font-size: 12px; line-height: 20px; letter-spacing: .02em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wo-icon-btn { width: 28px; height: 28px; flex: none; display: inline-flex; align-items: center; justify-content: center; padding: 0; border: none; border-radius: var(--dsw-radius-sm, 6px); background: transparent; color: var(--dsw-alias-label-secondary, #5c6370); cursor: pointer; font: inherit; }
.wo-icon-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.1)); color: var(--dsw-alias-label-primary, #1f2329); }
.wo-icon-btn:disabled { opacity: .4; cursor: default; }
.wo-icon-btn:focus-visible, .wo-row-main:focus-visible, .wo-section-toggle:focus-visible, .wo-search-result:focus-visible, .wo-btn:focus-visible, .wo-link:focus-visible, .wo-add-category:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #4f7cff)); outline-offset: -2px; }
.wo-icon-btn.wo-sm { width: 24px; height: 24px; border-radius: var(--dsw-radius-xs, 4px); }
.wo-rail > .wo-icon-btn { width: 36px; height: 36px; }
.wo-banner { display: flex; align-items: center; gap: 8px; margin: 2px 4px 6px; padding: 6px 8px; border-radius: var(--dsw-radius-sm, 6px); background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.1)); color: var(--dsw-alias-state-error-primary, #c0392b); font-size: 12px; line-height: 18px; }
.wo-banner-text { flex: 1; min-width: 0; word-break: break-word; }
.wo-link { flex: none; border: none; background: transparent; color: var(--dsw-alias-state-business-primary, #4f7cff); font: inherit; padding: 2px 4px; border-radius: 4px; cursor: pointer; }
.wo-link:hover { text-decoration: underline; }
.wo-loading, .wo-empty { padding: 8px 12px; color: var(--dsw-alias-label-tertiary, #8a8f98); font-size: 12px; line-height: 18px; user-select: none; }
.wo-empty { border-radius: var(--dsw-radius-sm, 6px); }
.wo-section.wo-drop-inside > .wo-empty { color: var(--dsw-alias-state-business-primary, #4f7cff); background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.1)); }
.wo-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; overflow-x: hidden; display: flex; flex-direction: column; gap: 2px; padding: 0 0 10px 0; scrollbar-width: thin; }
.wo-section { position: relative; display: flex; flex-direction: column; gap: 2px; border-radius: var(--dsw-radius-md, 8px); }
.wo-section.wo-drop-inside { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.08)); outline: 1px dashed var(--dsw-alias-state-business-primary, #4f7cff); outline-offset: -1px; }
.wo-section.wo-drop-before::before, .wo-section.wo-drop-after::after { content: ''; position: absolute; left: 4px; right: 4px; height: 2px; border-radius: 1px; background: var(--dsw-alias-state-business-primary, #4f7cff); pointer-events: none; }
.wo-section.wo-drop-before::before { top: -2px; }
.wo-section.wo-drop-after::after { bottom: -2px; }
.wo-section-header { position: relative; display: flex; align-items: center; gap: 2px; height: 30px; flex: none; padding: 0 4px 0 2px; border-radius: var(--dsw-radius-sm, 6px); color: var(--dsw-alias-label-tertiary, #8a8f98); font-size: 12px; line-height: 18px; user-select: none; }
.wo-section-header:hover { color: var(--dsw-alias-label-secondary, #5c6370); }
.wo-grip { display: none; align-items: center; justify-content: center; width: 14px; height: 22px; flex: none; color: var(--dsw-alias-label-caption, #a0a6b0); cursor: grab; border-radius: 3px; }
.wo-grip:active { cursor: grabbing; }
.wo-section-header:hover .wo-grip, .wo-section-header:focus-within .wo-grip { display: inline-flex; }
.wo-section-toggle { flex: 1; min-width: 0; display: flex; align-items: center; gap: 4px; height: 100%; padding: 0 2px; border: none; background: transparent; color: inherit; font: inherit; text-align: start; cursor: pointer; border-radius: var(--dsw-radius-sm, 6px); }
.wo-sec-chev { flex: none; display: inline-flex; align-items: center; justify-content: center; transition: transform 150ms var(--ds-ease-in-out, ease); }
.wo-sec-chev.wo-open { transform: rotate(90deg); }
.wo-section-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wo-count { flex: none; font-size: 11px; opacity: .75; font-variant-numeric: tabular-nums; padding-inline-start: 2px; }
.wo-section-actions { display: none; align-items: center; flex: none; }
.wo-section-header:hover .wo-section-actions, .wo-section-header:focus-within .wo-section-actions { display: inline-flex; }
.wo-icon-btn.wo-xs { width: 22px; height: 22px; }
.wo-row { position: relative; display: flex; align-items: center; gap: var(--dsh-sidebar-label-gap, 6px); min-height: 32px; padding: 0 6px 0 calc(var(--dsh-sidebar-row-padding, 12px) - var(--dsh-sidebar-paint-inset, 3px)); border-inline: var(--dsh-sidebar-paint-inset, 3px) solid transparent; border-radius: var(--dsw-radius-md, 8px); background-clip: padding-box; color: var(--dsw-alias-label-primary, #1f2329); font-size: 14px; line-height: 20px; cursor: pointer; user-select: none; }
.wo-row:hover { background-color: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.08)); }
.wo-row.wo-indented { padding-inline-start: calc(var(--dsh-sidebar-row-padding, 12px) - var(--dsh-sidebar-paint-inset, 3px) + 34px); }
.wo-row.wo-dragging { opacity: .45; }
.wo-row.wo-archived { opacity: .55; }
.wo-row.wo-archived:hover { opacity: .8; }
.wo-row-main { flex: 1; min-width: 0; display: flex; align-items: center; gap: inherit; height: 32px; padding: 0; margin: 0; border: none; background: transparent; color: inherit; font: inherit; text-align: start; cursor: pointer; border-radius: var(--dsw-radius-xs, 4px); }
.wo-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; line-height: 20px; }
.wo-session-row .wo-title { font-size: 13px; line-height: 19px; }
.wo-sess-lead { flex: none; min-width: 14px; display: inline-flex; align-items: center; justify-content: center; gap: 2px; }
.wo-row-icon { position: relative; width: 16px; height: 16px; flex: none; display: inline-flex; align-items: center; justify-content: center; color: var(--dsw-alias-label-tertiary, #8a8f98); }
.wo-row-open > .wo-row-main > .wo-row-icon { color: var(--dsw-alias-label-secondary, #5c6370); }
.wo-row-actions { display: none; align-items: center; gap: 2px; flex: none; }
.wo-row:hover .wo-row-actions, .wo-row:focus-within .wo-row-actions { display: inline-flex; }
.wo-row.wo-drop-before::before, .wo-row.wo-drop-after::after { content: ''; position: absolute; left: 0; right: 0; height: 2px; border-radius: 1px; background: var(--dsw-alias-state-business-primary, #4f7cff); pointer-events: none; z-index: 1; }
.wo-row.wo-drop-before::before { top: -2px; }
.wo-row.wo-drop-after::after { bottom: -2px; }
.wo-pin-ind { flex: none; display: inline-flex; align-items: center; justify-content: center; color: var(--dsw-alias-label-caption, #a0a6b0); }
.wo-status-dot { position: relative; flex: none; display: inline-flex; align-items: center; justify-content: center; width: 14px; height: 14px; border-radius: 50%; color: var(--dsw-alias-state-idle-primary, #8a8f98); }
.wo-status-dot::before { content: ''; position: absolute; left: 50%; top: 50%; width: 6px; height: 6px; margin: -3px 0 0 -3px; border-radius: 50%; background: currentColor; }
.wo-status-dot[data-kind="done"] { color: var(--dsw-alias-state-success-primary, #2ea44f); }
.wo-status-dot[data-kind="failed"] { color: var(--dsw-alias-state-error-primary, #c0392b); }
.wo-status-dot[data-kind="approval"] { color: var(--dsw-alias-state-warn-primary, #d99a00); }
.wo-status-dot[data-kind="working"] { color: var(--dsw-alias-state-business-primary, #4f7cff); }
.wo-status-dot[data-kind="working"]::before, .wo-status-dot[data-kind="approval"]::before { animation: wo-work-dot 3s ease-in-out infinite; }
.wo-status-dot[data-kind="working"]::after, .wo-status-dot[data-kind="approval"]::after { content: ''; position: absolute; inset: 2px; border: 1.5px solid currentColor; border-radius: 50%; opacity: 0; animation: wo-work-ring 3s ease-in-out infinite; }
@keyframes wo-work-dot { 0%, 100% { transform: scale(1); opacity: 1; } 30% { transform: scale(.55); opacity: .25; } 48%, 62% { transform: scale(.4); opacity: 0; } 82% { transform: scale(1); opacity: 1; } }
@keyframes wo-work-ring { 0%, 30% { transform: scale(.35); opacity: 0; } 50% { transform: scale(1); opacity: 1; } 62% { transform: scale(1); opacity: 1; } 82%, 100% { transform: scale(.35); opacity: 0; } }
.wo-badge { flex: none; font-size: 10px; line-height: 16px; padding: 0 5px; border-radius: 4px; color: var(--dsw-alias-label-tertiary, #8a8f98); background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.1)); }
.wo-inline-input { flex: 1; min-width: 0; height: 26px; padding: 0 6px; border: .5px solid var(--dsw-alias-border-l4, rgba(127,127,127,.35)); border-radius: var(--dsw-radius-sm, 6px); background: var(--dsw-alias-button-elevated-fill, rgba(127,127,127,.08)); color: inherit; font: inherit; outline: none; }
.wo-inline-input:focus { border-color: var(--dsw-alias-state-business-primary, #4f7cff); }
.wo-ws-input { height: 28px; font-size: 13px; }
.wo-cat-input { height: 24px; font-size: 12px; }
.wo-add-category { display: flex; align-items: center; gap: 6px; height: 30px; flex: none; width: 100%; padding: 0 8px 0 calc(var(--dsh-sidebar-row-padding, 12px) - var(--dsh-sidebar-paint-inset, 3px)); margin-top: 2px; border: none; border-radius: var(--dsw-radius-md, 8px); background: transparent; color: var(--dsw-alias-label-tertiary, #8a8f98); font: inherit; font-size: 12px; cursor: pointer; text-align: start; }
.wo-add-category:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.08)); color: var(--dsw-alias-label-secondary, #5c6370); }
.wo-add-category:disabled { opacity: .4; cursor: default; }
.wo-add-row { display: flex; align-items: center; height: 30px; flex: none; padding: 0 4px 0 calc(var(--dsh-sidebar-row-padding, 12px) - var(--dsh-sidebar-paint-inset, 3px)); margin-top: 2px; }
.wo-search { flex: 1; min-width: 0; height: 28px; padding: 0 8px; border: .5px solid var(--dsw-alias-border-l4, rgba(127,127,127,.35)); border-radius: var(--dsw-radius-sm, 6px); background: transparent; color: inherit; font: inherit; font-size: 13px; line-height: 20px; outline: none; }
.wo-search::placeholder { color: var(--dsw-alias-label-caption, #a0a6b0); }
.wo-search:focus { border-color: var(--dsw-alias-state-business-primary, #4f7cff); }
.wo-search-result { display: flex; flex-direction: column; gap: 2px; padding: 6px 8px; border-radius: var(--dsw-radius-md, 8px); cursor: pointer; color: var(--dsw-alias-label-primary, #1f2329); min-width: 0; }
.wo-search-result:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.08)); }
.wo-search-result.wo-archived { opacity: .6; }
.wo-sr-title { font-size: 13px; line-height: 18px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wo-sr-ws { font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-tertiary, #8a8f98); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wo-sr-snippet { font-size: 12px; line-height: 17px; color: var(--dsw-alias-label-tertiary, #8a8f98); overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; word-break: break-word; }
.wo-sr-snippet mark { background: transparent; color: var(--dsw-alias-state-business-primary, #4f7cff); font-weight: 600; }
.wo-empty-sessions { padding-inline-start: calc(var(--dsh-sidebar-row-padding, 12px) + 34px + 20px); }
.wo-menu { position: fixed; z-index: 2147483000; min-width: 180px; max-width: 280px; max-height: min(70vh, 420px); overflow-y: auto; padding: 5px; display: flex; flex-direction: column; gap: 1px; border: .5px solid var(--dsw-alias-border-l4, rgba(127,127,127,.35)); border-radius: 12px; background: var(--dsw-specific-menu, var(--dsw-alias-button-elevated-fill, rgba(248,249,251,.92))); -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%)); backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%)); box-shadow: 0 10px 32px rgba(0,0,0,.18), 0 2px 8px rgba(0,0,0,.08); color: var(--dsw-alias-label-primary, #1f2329); font-size: 13px; line-height: 18px; }
.wo-menu-item { display: flex; align-items: center; gap: 8px; min-height: 30px; width: 100%; padding: 5px 8px; border: none; border-radius: 7px; background: transparent; color: inherit; font: inherit; text-align: start; cursor: pointer; }
.wo-menu-item:hover:not(:disabled), .wo-menu-item:focus-visible { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.1)); outline: none; }
.wo-menu-item:disabled { opacity: .4; cursor: default; }
.wo-menu-item[aria-checked=true] .wo-menu-icon { color: var(--dsw-alias-state-business-primary, #4f7cff); }
.wo-menu-item.wo-menu-danger { color: var(--dsw-alias-state-error-primary, #c0392b); }
.wo-menu-item.wo-menu-danger .wo-menu-icon { color: inherit; }
.wo-menu-icon { width: 16px; height: 16px; flex: none; display: inline-flex; align-items: center; justify-content: center; color: var(--dsw-alias-menu-icon, var(--dsw-alias-label-secondary, #5c6370)); }
.wo-menu-label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wo-menu-sep { height: 1px; margin: 4px 6px; background: var(--dsw-alias-border-l2, rgba(127,127,127,.18)); flex: none; }
.wo-menu-caption { padding: 6px 8px 2px; color: var(--dsw-alias-label-tertiary, #8a8f98); font-size: 11px; line-height: 16px; user-select: none; }
.wo-overlay { position: fixed; inset: 0; z-index: 2147483000; display: flex; align-items: center; justify-content: center; padding: 16px; background: var(--dsw-alias-bg-overlay, rgba(0,0,0,.35)); }
.wo-dialog { width: 340px; max-width: 100%; max-height: calc(100vh - 48px); overflow-y: auto; padding: 20px; border-radius: var(--dsw-radius-lg, 14px); border: .5px solid var(--dsw-alias-border-l4, rgba(127,127,127,.35)); background: var(--dsw-specific-menu, var(--dsw-alias-button-elevated-fill, #ffffff)); -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%)); backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%)); box-shadow: 0 18px 48px rgba(0,0,0,.24), 0 2px 10px rgba(0,0,0,.1); color: var(--dsw-alias-label-primary, #1f2329); }
.wo-dialog-title { font-size: 15px; line-height: 22px; font-weight: 600; margin-bottom: 8px; word-break: break-word; }
.wo-dialog-msg { font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary, #5c6370); white-space: pre-wrap; word-break: break-word; }
.wo-dialog-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px; }
.wo-btn { height: 32px; padding: 0 14px; border-radius: 8px; border: .5px solid transparent; font: inherit; font-size: 13px; cursor: pointer; }
.wo-btn-ghost { background: transparent; border-color: var(--dsw-alias-border-l4, rgba(127,127,127,.35)); color: var(--dsw-alias-label-primary, #1f2329); }
.wo-btn-ghost:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.1)); }
.wo-btn-primary { background: var(--dsw-alias-state-business-primary, #4f7cff); color: #fff; }
.wo-btn-danger { background: var(--dsw-alias-state-error-primary, #d0402f); color: #fff; }
.wo-btn:disabled { opacity: .5; cursor: default; }
.wo-toast { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 2147483000; max-width: min(420px, calc(100vw - 32px)); padding: 9px 14px; border-radius: 10px; border: .5px solid var(--dsw-alias-border-l4, rgba(127,127,127,.35)); background: var(--dsw-specific-menu, var(--dsw-alias-button-elevated-fill, rgba(248,249,251,.95))); -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%)); backdrop-filter: var(--dsw-menu-backdrop-filter, blur(40px) saturate(150%)); box-shadow: 0 8px 28px rgba(0,0,0,.2); color: var(--dsw-alias-label-primary, #1f2329); font-size: 13px; line-height: 19px; word-break: break-word; }
.wo-toast.wo-toast-error { color: var(--dsw-alias-state-error-primary, #c0392b); }
@media (prefers-reduced-motion: reduce) {
  .wo-sec-chev { transition: none; }
  .wo-status-dot::before, .wo-status-dot::after { animation: none !important; }
  .wo-status-dot[data-kind="working"]::before, .wo-status-dot[data-kind="approval"]::before { opacity: 0; }
  .wo-status-dot[data-kind="working"]::after, .wo-status-dot[data-kind="approval"]::after { opacity: 1; transform: none; }
}
.wo-search-archived { flex: none; white-space: nowrap; font-size: 12px; padding: 0 4px; }
@media (pointer: coarse) { .wo-inline-input, .wo-search { font-size: 16px; } }
.wo-settings { display: flex; flex-direction: column; gap: 24px; padding: 8px 0; font-size: 13px; line-height: 22px; color: var(--dsw-alias-label-primary, #1f2329); }
.wo-settings *, .wo-settings *::before, .wo-settings *::after { box-sizing: border-box; }
.wo-set-head { display: flex; flex-direction: column; gap: 4px; }
.wo-set-heading { margin: 0; font-size: 16px; line-height: 24px; font-weight: 600; color: var(--dsw-alias-label-primary, #1f2329); }
.wo-set-desc, .wo-set-note { margin: 0; color: var(--dsw-alias-label-tertiary, #8a8f98); font-size: 12px; line-height: 18px; }
.wo-set-block { display: flex; flex-direction: column; gap: 10px; }
.wo-set-subtitle { margin: 0; font-size: 14px; line-height: 22px; font-weight: 600; color: var(--dsw-alias-label-primary, #1f2329); }
.wo-set-card-title { margin: 0; font-size: 13px; line-height: 20px; font-weight: 600; color: var(--dsw-alias-label-primary, #1f2329); }
.wo-set-card { display: flex; flex-direction: column; gap: 12px; padding: 16px; border: .5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2, rgba(127,127,127,.25))); border-radius: var(--dsw-radius-xl, 16px); background: var(--dsw-alias-settings-card-fill, transparent); }
.wo-set-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.wo-set-stat { display: flex; flex-direction: column; gap: 2px; padding: 12px 14px; border: .5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2, rgba(127,127,127,.25))); border-radius: var(--dsw-radius-xl, 16px); background: var(--dsw-alias-settings-card-fill, transparent); min-width: 0; }
.wo-set-stat-value { font-size: 22px; line-height: 28px; font-weight: 600; font-variant-numeric: tabular-nums; }
.wo-set-stat-label { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary, #8a8f98); }
.wo-set-bars { display: flex; flex-direction: column; gap: 10px; }
.wo-set-bar-row { display: grid; grid-template-columns: minmax(80px, 160px) minmax(0, 1fr) auto; align-items: center; gap: 10px; }
.wo-set-bar-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-secondary, #5c6370); }
.wo-set-bar-track { position: relative; height: 8px; border-radius: 4px; background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.1)); overflow: hidden; }
.wo-set-bar-fill { position: absolute; inset: 0 auto 0 0; border-radius: 4px; background: var(--dsw-alias-state-business-primary, #4f7cff); }
.wo-set-bar-count { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary, #8a8f98); font-variant-numeric: tabular-nums; white-space: nowrap; }
.wo-set-groups { display: flex; flex-direction: column; gap: 8px; }
.wo-set-group { display: flex; flex-direction: column; gap: 1px; }
.wo-set-group-title { display: flex; align-items: center; gap: 6px; padding: 2px 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary, #8a8f98); }
.wo-set-ws { display: flex; align-items: center; gap: 8px; min-height: 30px; padding: 4px 6px; border-radius: var(--dsw-radius-sm, 6px); min-width: 0; }
.wo-set-ws:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.08)); }
.wo-set-ws-icon { flex: none; display: inline-flex; align-items: center; justify-content: center; color: var(--dsw-alias-label-tertiary, #8a8f98); }
.wo-set-ws-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.wo-set-ws-name { font-size: 13px; line-height: 20px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wo-set-ws-path { font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-tertiary, #8a8f98); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wo-set-muted { color: var(--dsw-alias-label-tertiary, #8a8f98); font-size: 12px; line-height: 18px; margin: 0; }
.wo-set-row-wrap { display: flex; flex-direction: column; gap: 4px; padding: 4px 0; }
.wo-set-row-wrap + .wo-set-row-wrap { border-top: .5px solid var(--dsw-alias-border-l2, rgba(127,127,127,.18)); }
.wo-set-row { display: flex; align-items: center; gap: 8px; min-height: 32px; }
.wo-set-row-main { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; }
.wo-set-index { flex: none; width: 18px; text-align: end; font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-caption, #a0a6b0); font-variant-numeric: tabular-nums; }
.wo-set-row-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wo-set-count { flex: none; padding: 0 6px; border-radius: 999px; background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.1)); color: var(--dsw-alias-label-tertiary, #8a8f98); font-size: 11px; line-height: 18px; font-variant-numeric: tabular-nums; }
.wo-set-row-actions { display: inline-flex; align-items: center; gap: 2px; flex: none; }
.wo-set-input { min-width: 0; height: 32px; padding: 0 10px; border: .5px solid var(--dsw-alias-border-l4, rgba(127,127,127,.35)); border-radius: var(--dsw-radius-md, 8px); background: transparent; color: inherit; font: inherit; outline: none; }
.wo-set-input:focus { border-color: var(--dsw-alias-state-business-primary, #4f7cff); }
.wo-set-form { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.wo-set-form .wo-set-input { flex: 1; min-width: 140px; }
.wo-set-btn { height: 32px; flex: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 0 12px; border: .5px solid var(--dsw-alias-border-l3, rgba(127,127,127,.3)); border-radius: var(--dsw-radius-md, 8px); background: transparent; color: var(--dsw-alias-label-primary, #1f2329); font: inherit; font-size: 13px; line-height: 20px; cursor: pointer; white-space: nowrap; }
.wo-set-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.1)); }
.wo-set-btn.wo-set-primary { border-color: transparent; background: var(--dsw-alias-state-business-primary, #4f7cff); color: #fff; }
.wo-set-btn.wo-set-primary:hover:not(:disabled) { background: var(--dsw-alias-state-business-primary, #4f7cff); filter: brightness(1.06); }
.wo-set-btn.wo-set-danger { color: var(--dsw-alias-state-error-primary, #c0392b); }
.wo-set-btn:disabled { opacity: .45; cursor: default; }
.wo-set-icon-btn { width: 28px; height: 28px; flex: none; display: inline-flex; align-items: center; justify-content: center; padding: 0; border: none; border-radius: var(--dsw-radius-sm, 6px); background: transparent; color: var(--dsw-alias-label-secondary, #5c6370); cursor: pointer; }
.wo-set-icon-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.1)); color: var(--dsw-alias-label-primary, #1f2329); }
.wo-set-icon-btn.wo-set-danger:hover:not(:disabled) { color: var(--dsw-alias-state-error-primary, #c0392b); }
.wo-set-icon-btn:disabled { opacity: .35; cursor: default; }
.wo-set-select { flex: none; height: 30px; min-width: 110px; max-width: 190px; padding: 0 8px; border: .5px solid var(--dsw-alias-border-l3, rgba(127,127,127,.3)); border-radius: var(--dsw-radius-md, 8px); background-color: var(--dsw-alias-button-elevated-fill, rgba(127,127,127,.08)); color: var(--dsw-alias-label-primary, #1f2329); font: inherit; font-size: 12px; line-height: 18px; }
.wo-set-error { color: var(--dsw-alias-state-error-primary, #c0392b); font-size: 12px; line-height: 18px; word-break: break-word; }
.wo-set-ok { color: var(--dsw-alias-state-success-primary, #2ea44f); font-size: 12px; line-height: 18px; word-break: break-word; }
.wo-set-banner { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: var(--dsw-radius-md, 8px); background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.08)); color: var(--dsw-alias-state-error-primary, #c0392b); font-size: 12px; line-height: 18px; flex-wrap: wrap; }
.wo-set-link { border: none; background: transparent; padding: 0; color: var(--dsw-alias-state-business-primary, #4f7cff); font: inherit; cursor: pointer; text-decoration: underline; }
.wo-set-ws-list { display: flex; flex-direction: column; }
.wo-set-ws-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 8px 0; min-width: 0; }
.wo-set-ws-row + .wo-set-ws-row { border-top: .5px solid var(--dsw-alias-border-l2, rgba(127,127,127,.18)); }
.wo-set-ws-row .wo-set-ws-copy { flex: 1 1 140px; }
.wo-set-pill { flex: none; display: inline-flex; align-items: center; gap: 4px; height: 24px; padding: 0 8px; border-radius: 999px; background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.1)); color: var(--dsw-alias-label-secondary, #5c6370); font-size: 11px; line-height: 16px; white-space: nowrap; }
.wo-set-status { display: flex; flex-direction: column; gap: 8px; }
.wo-set-dot-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 16px; color: var(--dsw-alias-label-secondary, #5c6370); }
.wo-set-dot-item { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; line-height: 18px; white-space: nowrap; }
.wo-set-btn:focus-visible, .wo-set-icon-btn:focus-visible, .wo-set-select:focus-visible, .wo-set-link:focus-visible, .wo-set-input:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #4f7cff)); outline-offset: 2px; }
@media (max-width: 560px) { .wo-set-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (pointer: coarse) { .wo-set-input, .wo-set-select { font-size: 16px; } }
`;

    const zh = {
      title: '工作区',
      workspacesAria: '工作区列表',
      search: '搜索会话',
      addWorkspace: '添加工作区',
      more: '更多选项',
      expandSidebar: '展开侧边栏',
      loadError: '无法读取分类与置顶数据',
      saveError: '保存失败，更改尚未写入',
      retry: '重试',
      loading: '正在加载…',
      pinnedSection: '已置顶',
      uncategorized: '未分类',
      otherSessions: '其他会话',
      emptyCategory: '暂无工作区',
      dropHere: '放到这里',
      noWorkspaces: '还没有工作区',
      newCategory: '新建分类',
      newCategoryPlaceholder: '新分类名称',
      categoryNameAria: '分类名称',
      categoryOptions: '分类选项',
      rename: '重命名',
      renameCategory: '重命名分类',
      renameWorkspace: '重命名工作区',
      deleteCategory: '删除分类',
      deleteWorkspace: '删除工作区',
      delete: '删除',
      cancel: '取消',
      moveUp: '上移',
      moveDown: '下移',
      dragCategory: '拖动以排序分类',
      newSession: '新建会话',
      untitledSession: '新会话',
      untitledWorkspace: '未命名工作区',
      noSessions: '暂无会话',
      sessionOptions: '会话选项',
      openSession: '打开会话',
      pinWorkspace: '置顶工作区',
      unpinWorkspace: '取消置顶',
      pinSession: '置顶会话',
      unpinSession: '取消置顶会话',
      archiveSession: '归档会话',
      unarchiveSession: '取消归档',
      showArchived: '显示已归档会话',
      archivedBadge: '已归档',
      archivedNotOpenable: '已归档的会话不能直接打开，请先取消归档',
      pinnedSession: '已置顶会话',
      running: '运行中',
      categoryGroup: '分类',
      searchPlaceholder: '搜索会话…',
      searching: '正在搜索…',
      noResults: '没有匹配的会话',
      moreResultsHint: '仅显示前 200 条结果，请输入更精确的关键词',
      closeSearch: '关闭搜索',
      duplicateCategoryName: '已有同名分类',
      reservedCategoryName: '“{name}”是内置分区名，请换一个名称',
      defaultWorkspace: '默认工作区',
      searchLocalOnly: '搜索服务暂不可用，仅按标题匹配，结果可能不完整',
      hideArchived: '隐藏已归档会话',
      actionFailed: '操作失败',
      corruptState: '旧的整理数据无法读取，已重置为默认状态',
      searchResultsAria: '会话搜索结果',
      deleteWorkspaceTitle: '删除工作区“{name}”？',
      deleteWorkspaceMessage: '只会移除侧边栏里的这个工作区，以及它在插件里的分类和置顶设置。不会删除磁盘上的文件夹，也不会删除会话。',
      deleteCategoryTitle: '删除分类“{name}”？',
      deleteCategoryMessage: '分类里的工作区会移到“未分类”，不会删除工作区或会话。',
      statusApproval: '等待审批',
      statusPlanReview: '等待确认计划',
      statusQuestion: '等待回答',
      statusDone: '已完成',
      statusFailed: '执行失败（未查看）',
      statusSubagents: '子代理运行中（{n}）',
      noStatusSessions: '当前没有带状态的会话',
      statusLegend: '蓝点与空心蓝圈交替表示正在工作（含运行中的子代理）；慢闪黄点表示等待审批、计划确认或回答；静止绿点表示已完成（未查看）；红点表示执行失败（未查看）。',
      settingsNav: '工作区整理',
      settingsTitle: '工作区整理',
      settingsDesc: '给侧边栏的工作区分类与置顶。只改变显示方式，不会移动真实文件夹。',
      overviewTitle: '总览',
      overviewHint: '按侧边栏的显示口径统计：已置顶的工作区单独计数，不计入分类和未分类。',
      statWorkspaces: '工作区',
      statCategories: '分类',
      statPinned: '已置顶',
      statUncategorized: '未分类',
      distributionTitle: '工作区分布',
      workspacesTitle: '工作区清单',
      workspacesHint: '按侧边栏分区列出工作区名称与路径。',
      sessionStatusTitle: '会话状态',
      editTitle: '编辑分类',
      editHint: '新建、重命名、排序或删除分类，并调整工作区的归属与置顶。所有改动会立即保存并同步到侧边栏。',
      categoriesTitle: '分类',
      noCategories: '还没有分类，先在上方新建一个。',
      categoryNameRequired: '分类名称不能为空',
      save: '保存',
      assignTitle: '工作区归属与置顶',
      assignHint: '为每个工作区选择分类，或切换置顶状态。选择分类会把工作区移到该分类并取消置顶；取消置顶后它会回到原来的分类。置顶的工作区显示在侧边栏顶部的“已置顶”分区。',
      assignSelectAria: '“{name}”的分类',
      categoryCreated: '已新建分类“{name}”',
      categoryRenamed: '已重命名分类为“{name}”',
      categoryDeleted: '已删除分类“{name}”，其中的工作区已移到“未分类”',
      categoryMoved: '已调整分类顺序',
      workspaceAssigned: '已将“{name}”移到“{section}”',
      workspaceAssignedUnpinned: '已将“{name}”移到“{section}”并取消置顶',
      workspacePinned: '已置顶“{name}”',
      workspaceUnpinned: '已取消置顶“{name}”',
      archiveStopTitle: '停止并归档此会话？',
      archiveStopDesc: '“{title}”仍有正在进行的工作。归档会先停止这些工作；之后可在“已归档”中取消归档，被停止的工作不会自动继续。',
      archiveStopActivity: '将被停止的工作',
      archiveStopConfirm: '停止并归档',
      archiveListSeparator: '、',
      archiveTurn: '进行中的回合',
      archiveSubagentOne: '{n} 个运行中的子智能体：{names}',
      archiveSubagentOther: '{n} 个运行中的子智能体：{names}',
      archiveJobOne: '{n} 个后台任务：{names}',
      archiveJobOther: '{n} 个后台任务：{names}',
      archiveScheduleOne: '{n} 条定时提醒：{names}',
      archiveScheduleOther: '{n} 条定时提醒：{names}',
      archiveOtherOne: '{n} 项其他工作（{kind}）',
      archiveOtherOther: '{n} 项其他工作（{kind}）',
    };

    const en = {
      title: 'Workspaces',
      workspacesAria: 'Workspace list',
      search: 'Search sessions',
      addWorkspace: 'Add workspace',
      more: 'More options',
      expandSidebar: 'Expand sidebar',
      loadError: 'Could not read category and pin data',
      saveError: 'Save failed; changes are not persisted yet',
      retry: 'Retry',
      loading: 'Loading…',
      pinnedSection: 'Pinned',
      uncategorized: 'Uncategorized',
      otherSessions: 'Other sessions',
      emptyCategory: 'No workspaces',
      dropHere: 'Drop here',
      noWorkspaces: 'No workspaces yet',
      newCategory: 'New category',
      newCategoryPlaceholder: 'Category name',
      categoryNameAria: 'Category name',
      categoryOptions: 'Category options',
      rename: 'Rename',
      renameCategory: 'Rename category',
      renameWorkspace: 'Rename workspace',
      deleteCategory: 'Delete category',
      deleteWorkspace: 'Delete workspace',
      delete: 'Delete',
      cancel: 'Cancel',
      moveUp: 'Move up',
      moveDown: 'Move down',
      dragCategory: 'Drag to reorder categories',
      newSession: 'New session',
      untitledSession: 'New session',
      untitledWorkspace: 'Untitled workspace',
      noSessions: 'No sessions',
      sessionOptions: 'Session options',
      openSession: 'Open session',
      pinWorkspace: 'Pin workspace',
      unpinWorkspace: 'Unpin workspace',
      pinSession: 'Pin session',
      unpinSession: 'Unpin session',
      archiveSession: 'Archive session',
      unarchiveSession: 'Unarchive session',
      showArchived: 'Show archived sessions',
      archivedBadge: 'Archived',
      archivedNotOpenable: 'Archived sessions can’t be opened directly. Unarchive it first.',
      pinnedSession: 'Pinned session',
      running: 'Running',
      categoryGroup: 'Category',
      searchPlaceholder: 'Search sessions…',
      searching: 'Searching…',
      noResults: 'No matching sessions',
      moreResultsHint: 'Only the first 200 results are shown. Try a more specific query.',
      closeSearch: 'Close search',
      duplicateCategoryName: 'A category with this name already exists',
      reservedCategoryName: '“{name}” is a built-in section name. Choose another name.',
      defaultWorkspace: 'Default workspace',
      searchLocalOnly: 'Search service is unavailable; matching titles only, so results may be incomplete',
      hideArchived: 'Hide archived sessions',
      actionFailed: 'Action failed',
      corruptState: 'The previous organizer data could not be read and was reset',
      searchResultsAria: 'Session search results',
      deleteWorkspaceTitle: 'Delete workspace “{name}”?',
      deleteWorkspaceMessage: 'This only removes the workspace from the sidebar and its category/pin settings in this plugin. It never deletes folders on disk or your sessions.',
      deleteCategoryTitle: 'Delete category “{name}”?',
      deleteCategoryMessage: 'Workspaces in this category move to “Uncategorized”. No workspace or session is deleted.',
      statusApproval: 'Awaiting approval',
      statusPlanReview: 'Plan needs review',
      statusQuestion: 'Waiting for an answer',
      statusDone: 'Completed',
      statusFailed: 'Failed (unread)',
      statusSubagents: 'Subagents running ({n})',
      noStatusSessions: 'No sessions with an active status',
      statusLegend: 'A blue dot pulsing into a hollow ring means working (including running subagents); a slow-blinking yellow dot means waiting for approval, plan confirmation, or an answer; a static green dot means completed (unread); a red dot means failed (unread).',
      settingsNav: 'Workspace organizer',
      settingsTitle: 'Workspace organizer',
      settingsDesc: 'Categorize and pin workspaces in the sidebar. Display only — real folders are never moved.',
      overviewTitle: 'Overview',
      overviewHint: 'Counts follow the sidebar: pinned workspaces are counted separately and excluded from categories and uncategorized.',
      statWorkspaces: 'Workspaces',
      statCategories: 'Categories',
      statPinned: 'Pinned',
      statUncategorized: 'Uncategorized',
      distributionTitle: 'Workspace distribution',
      workspacesTitle: 'Workspaces by section',
      workspacesHint: 'Workspace names and paths grouped the way the sidebar shows them.',
      sessionStatusTitle: 'Session status',
      editTitle: 'Edit categories',
      editHint: 'Create, rename, reorder, or delete categories, and adjust workspace assignment and pinning. Changes save immediately and sync to the sidebar.',
      categoriesTitle: 'Categories',
      noCategories: 'No categories yet. Create one above.',
      categoryNameRequired: 'Category name can’t be empty',
      save: 'Save',
      assignTitle: 'Assignment and pinning',
      assignHint: 'Pick a category for each workspace, or toggle pinning. Choosing a category moves the workspace there and unpins it; unpinning returns it to its previous category. Pinned workspaces appear in the “Pinned” section at the top of the sidebar.',
      assignSelectAria: 'Category for “{name}”',
      categoryCreated: 'Created category “{name}”',
      categoryRenamed: 'Renamed category to “{name}”',
      categoryDeleted: 'Deleted category “{name}”; its workspaces moved to “Uncategorized”',
      categoryMoved: 'Category order updated',
      workspaceAssigned: 'Moved “{name}” to “{section}”',
      workspaceAssignedUnpinned: 'Moved “{name}” to “{section}” and unpinned it',
      workspacePinned: 'Pinned “{name}”',
      workspaceUnpinned: 'Unpinned “{name}”',
      archiveStopTitle: 'Stop and archive this session?',
      archiveStopDesc: '“{title}” still has work in progress. Archiving stops it first; you can unarchive the session later from “Archived”. Stopped work will not resume on its own.',
      archiveStopActivity: 'Work that will be stopped',
      archiveStopConfirm: 'Stop and archive',
      archiveListSeparator: ', ',
      archiveTurn: 'The turn in progress',
      archiveSubagentOne: '{n} running subagent: {names}',
      archiveSubagentOther: '{n} running subagents: {names}',
      archiveJobOne: '{n} background job: {names}',
      archiveJobOther: '{n} background jobs: {names}',
      archiveScheduleOne: '{n} scheduled reminder: {names}',
      archiveScheduleOther: '{n} scheduled reminders: {names}',
      archiveOtherOne: '{n} other item of work ({kind})',
      archiveOtherOther: '{n} other items of work ({kind})',
    };

    const EMPTY_WS = { items: [], archivedSessionIds: [], pinnedSessionIds: [], state: 'idle', phase: 'pending', error: null };
    const EMPTY_SESSIONS = { ids: [], byId: {}, phase: 'pending' };

    function cls() {
      let out = '';
      for (let i = 0; i < arguments.length; i++) {
        const a = arguments[i];
        if (!a) continue;
        if (typeof a === 'string') out += (out ? ' ' : '') + a;
        else if (typeof a === 'object') {
          for (const k of Object.keys(a)) if (a[k]) out += (out ? ' ' : '') + k;
        }
      }
      return out;
    }

    function emptyState() {
      return { version: 1, categories: [], assignments: {}, pinnedWorkspaceIds: [], order: {}, collapsedSections: [] };
    }

    function isRecord(v) {
      return v !== null && typeof v === 'object' && !Array.isArray(v);
    }

    function normalizeState(raw) {
      const out = emptyState();
      if (!isRecord(raw)) return out;
      const seen = new Set();
      if (Array.isArray(raw.categories)) {
        for (const c of raw.categories) {
          if (!isRecord(c) || typeof c.id !== 'string' || !c.id || c.id.length > 256 || typeof c.name !== 'string') continue;
          const name = c.name.trim().slice(0, MAX_NAME).trim();
          if (!name || seen.has(c.id)) continue;
          seen.add(c.id);
          out.categories.push({ id: c.id, name });
        }
      }
      if (isRecord(raw.assignments)) {
        for (const wsId of Object.keys(raw.assignments)) {
          const catId = raw.assignments[wsId];
          if (typeof catId === 'string' && wsId && seen.has(catId)) out.assignments[wsId] = catId;
        }
      }
      if (Array.isArray(raw.pinnedWorkspaceIds)) {
        for (const id of raw.pinnedWorkspaceIds) {
          if (typeof id === 'string' && id && !out.pinnedWorkspaceIds.includes(id)) out.pinnedWorkspaceIds.push(id);
        }
      }
      if (isRecord(raw.order)) {
        for (const k of Object.keys(raw.order)) {
          const v = raw.order[k];
          if (!k || !Array.isArray(v)) continue;
          const ids = [];
          for (const id of v) if (typeof id === 'string' && id && !ids.includes(id)) ids.push(id);
          out.order[k] = ids;
        }
      }
      if (Array.isArray(raw.collapsedSections)) {
        for (const key of raw.collapsedSections) {
          if (typeof key === 'string' && key && key.length <= 256 && !out.collapsedSections.includes(key)) out.collapsedSections.push(key);
        }
      }
      return out;
    }

    function pruneState(state, validIds) {
      const keep = function (id) { return validIds.has(id); };
      const catIds = new Set(state.categories.map(function (c) { return c.id; }));
      let changed = false;
      const assignments = {};
      for (const wsId of Object.keys(state.assignments)) {
        const catId = state.assignments[wsId];
        if (keep(wsId) && catIds.has(catId)) assignments[wsId] = catId;
        else changed = true;
      }
      const pinnedWorkspaceIds = state.pinnedWorkspaceIds.filter(keep);
      if (pinnedWorkspaceIds.length !== state.pinnedWorkspaceIds.length) changed = true;
      const order = {};
      for (const key of Object.keys(state.order)) {
        if (key !== UNCATEGORIZED && !catIds.has(key)) { changed = true; continue; }
        const ids = state.order[key].filter(keep);
        if (ids.length !== state.order[key].length) changed = true;
        order[key] = ids;
      }
      const prevCollapsed = Array.isArray(state.collapsedSections) ? state.collapsedSections : [];
      const collapsedSections = prevCollapsed.filter(function (key) {
        return key === PINNED || key === UNCATEGORIZED || key === OTHER || catIds.has(key);
      });
      if (collapsedSections.length !== prevCollapsed.length) changed = true;
      if (!changed) return state;
      return { version: 1, categories: state.categories, assignments, pinnedWorkspaceIds, order, collapsedSections };
    }

    function newId(prefix) {
      return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    }

    function basename(p) {
      const s = String(p || '');
      const last = s.split(String.fromCharCode(92)).pop().split('/').filter(Boolean);
      return last.length ? last[last.length - 1] : '';
    }

    function workspaceLabel(w, t) {
      const title = w && typeof w.title === 'string' ? w.title.trim() : '';
      if (title === 'default-workspace') return t('defaultWorkspace');
      return title || basename(w && w.path) || t('untitledWorkspace');
    }

    // Same rule as the built-in workspace browser: the selected main-view
    // session is current; a focused subagent/side row resolves to its parent.
    function currentRowSessionId(list) {
      const byId = (list && list.byId) || {};
      let session;
      for (const id of Object.keys(byId)) {
        const row = byId[id];
        if (row && row.retainedBy && (row.retainedBy.mainView || 0) > 0) { session = row; break; }
      }
      const seen = new Set();
      while (session && (session.origin === 'subagent' || session.origin === 'side')
        && session.parentId !== undefined && !seen.has(session.id)) {
        seen.add(session.id);
        const parent = byId[session.parentId];
        if (parent === undefined) break;
        session = parent;
      }
      return session ? session.id : undefined;
    }

    function orderedWorkspaceIds(wsItems, state, sectionKey) {
      if (sectionKey === PINNED) {
        const exists = new Set(wsItems.map(function (w) { return w.workspaceId; }));
        return state.pinnedWorkspaceIds.filter(function (id) { return exists.has(id); });
      }
      const pinned = new Set(state.pinnedWorkspaceIds);
      const cats = new Set(state.categories.map(function (c) { return c.id; }));
      const map = new Map();
      for (const w of wsItems) {
        const id = w.workspaceId;
        if (pinned.has(id)) continue;
        const a = state.assignments[id];
        const belongs = sectionKey === UNCATEGORIZED ? !(a && cats.has(a)) : (a === sectionKey && cats.has(a));
        if (belongs) map.set(id, w);
      }
      const saved = state.order[sectionKey] || [];
      const out = [];
      for (const id of saved) {
        if (map.has(id)) { out.push(id); map.delete(id); }
      }
      for (const id of map.keys()) out.push(id);
      return out;
    }

    function computeMoved(prev, wsItems, workspaceId, targetKey, targetWsId, pos, skipIfPresent) {
      if (!wsItems.some(function (w) { return w.workspaceId === workspaceId; })) return prev;
      if (targetKey !== PINNED && targetKey !== UNCATEGORIZED && !prev.categories.some(function (c) { return c.id === targetKey; })) return prev;
      const currentIds = orderedWorkspaceIds(wsItems, prev, targetKey);
      if (skipIfPresent && currentIds.includes(workspaceId)) return prev;
      const isPinnedTarget = targetKey === PINNED;
      const list = currentIds.filter(function (id) { return id !== workspaceId; });
      let inserted = false;
      if (targetWsId && pos && targetWsId !== workspaceId) {
        const idx = list.indexOf(targetWsId);
        if (idx >= 0) {
          list.splice(pos === 'before' ? idx : idx + 1, 0, workspaceId);
          inserted = true;
        }
      }
      if (!inserted) list.push(workspaceId);
      const assignments = {};
      for (const k of Object.keys(prev.assignments)) assignments[k] = prev.assignments[k];
      if (!isPinnedTarget) {
        if (targetKey === UNCATEGORIZED) delete assignments[workspaceId];
        else assignments[workspaceId] = targetKey;
      }
      const order = {};
      for (const k of Object.keys(prev.order)) {
        order[k] = prev.order[k].filter(function (id) { return id !== workspaceId; });
      }
      if (!isPinnedTarget) order[targetKey] = list;
      const pinnedWorkspaceIds = isPinnedTarget
        ? list
        : prev.pinnedWorkspaceIds.filter(function (id) { return id !== workspaceId; });
      return { version: 1, categories: prev.categories, assignments, pinnedWorkspaceIds, order, collapsedSections: prev.collapsedSections || [] };
    }

    function formatError(err, t) {
      const msg = err && typeof err.message === 'string' ? err.message.trim() : '';
      return msg || t('actionFailed');
    }

    // The Host refuses to archive a session with work still running unless
    // stopActivity is requested. Recognize that refusal by name/code because
    // client bundles do not share error-class identity with the host plugins.
    function archiveRefusalActivity(reason) {
      if (!(reason instanceof Error) || reason.name !== 'WorkspaceArchiveError') return null;
      const rpcError = reason.rpcError;
      if (!rpcError || rpcError.code !== 'workspace/session-active') return null;
      return Array.isArray(rpcError.details && rpcError.details.activity) ? rpcError.details.activity : [];
    }

    function archiveActivityLines(activity, t) {
      const lines = [];
      for (const entry of activity || []) {
        const kind = entry && entry.kind != null ? String(entry.kind) : 'unknown';
        if (kind === 'turn') { lines.push(t('archiveTurn')); continue; }
        const items = Array.isArray(entry && entry.items) ? entry.items : [];
        const names = items.map(function (item) {
          return item && item.label != null ? String(item.label) : item && item.id != null ? String(item.id) : '';
        }).filter(Boolean).join(t('archiveListSeparator'));
        const n = items.length;
        const one = n === 1;
        if (kind === 'subagent') {
          lines.push(t(one ? 'archiveSubagentOne' : 'archiveSubagentOther', { n: n, names: names }));
        } else if (kind === 'job') {
          lines.push(t(one ? 'archiveJobOne' : 'archiveJobOther', { n: n, names: names }));
        } else if (kind === 'schedule') {
          lines.push(t(one ? 'archiveScheduleOne' : 'archiveScheduleOther', { n: n, names: names }));
        } else {
          lines.push(t(one ? 'archiveOtherOne' : 'archiveOtherOther', { n: n, kind: kind }));
        }
      }
      return lines;
    }

    function isImeComposing(e) {
      if (!e) return false;
      const native = e.nativeEvent;
      if (native && (native.isComposing === true || native.keyCode === 229)) return true;
      return e.keyCode === 229;
    }

    function selectAllOnFirstFocus(e) {
      const el = e.currentTarget;
      if (el && el.dataset && !el.dataset.woSel) {
        el.dataset.woSel = '1';
        try { el.select(); } catch (err) { /* ignore */ }
      }
    }

    function renderHighlighted(text, highlights) {
      const str = typeof text === 'string' ? text : '';
      if (!Array.isArray(highlights) || highlights.length === 0) return str;
      const ranges = [];
      for (const hl of highlights) {
        if (!hl || typeof hl.start !== 'number' || typeof hl.end !== 'number') continue;
        const start = Math.max(0, Math.min(str.length, Math.floor(hl.start)));
        const end = Math.max(start, Math.min(str.length, Math.floor(hl.end)));
        if (end > start) ranges.push([start, end]);
      }
      if (ranges.length === 0) return str;
      ranges.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      const out = [];
      let cursor = 0;
      let k = 0;
      for (const r of ranges) {
        const s = Math.max(r[0], cursor);
        const e = Math.max(r[1], s);
        if (e <= s) continue;
        if (s > cursor) out.push(str.slice(cursor, s));
        out.push(h('mark', { key: 'mk' + (k++) }, str.slice(s, e)));
        cursor = e;
      }
      if (cursor < str.length) out.push(str.slice(cursor));
      return out;
    }

    function Icon(props) {
      const name = props.name;
      const size = props.size || 16;
      let children;
      switch (name) {
        case 'folder':
          children = [h('path', { key: 'p', d: 'M3 6.6A1.6 1.6 0 0 1 4.6 5h4.1l1.6 1.8h5.1A1.6 1.6 0 0 1 17 8.4v6A1.6 1.6 0 0 1 15.4 16H4.6A1.6 1.6 0 0 1 3 14.4z' })];
          break;
        case 'folderPlus':
          children = [
            h('path', { key: 'p', d: 'M3 6.6A1.6 1.6 0 0 1 4.6 5h4.1l1.6 1.8h5.1A1.6 1.6 0 0 1 17 8.4v6A1.6 1.6 0 0 1 15.4 16H4.6A1.6 1.6 0 0 1 3 14.4z' }),
            h('path', { key: 'q', d: 'M10 9v4M8 11h4' }),
          ];
          break;
        case 'plus':
          children = [h('path', { key: 'p', d: 'M10 4.5v11M4.5 10h11' })];
          break;
        case 'search':
          children = [
            h('circle', { key: 'c', cx: 8.7, cy: 8.7, r: 5.2 }),
            h('path', { key: 'p', d: 'M12.6 12.6 16.5 16.5' }),
          ];
          break;
        case 'chevron':
          children = [h('path', { key: 'p', d: 'M7.5 4.5l5.5 5.5-5.5 5.5' })];
          break;
        case 'more':
          children = [
            h('circle', { key: 'a', cx: 5, cy: 10, r: 1.15, fill: 'currentColor', stroke: 'none' }),
            h('circle', { key: 'b', cx: 10, cy: 10, r: 1.15, fill: 'currentColor', stroke: 'none' }),
            h('circle', { key: 'c', cx: 15, cy: 10, r: 1.15, fill: 'currentColor', stroke: 'none' }),
          ];
          break;
        case 'pin':
          children = [h('path', { key: 'p', d: 'M6.5 3.5h7v12.8L10 13.6l-3.5 2.7z' })];
          break;
        case 'check':
          children = [h('path', { key: 'p', d: 'M4.5 10.4l3.6 3.6 7.4-8' })];
          break;
        case 'edit':
          children = [
            h('path', { key: 'p', d: 'M4 16l.9-3.9L13.4 3.6a1.4 1.4 0 0 1 2 0l1 1a1.4 1.4 0 0 1 0 2L8 15.1z' }),
            h('path', { key: 'q', d: 'M11.8 5.2l3 3' }),
          ];
          break;
        case 'trash':
          children = [h('path', { key: 'p', d: 'M4.5 6.5h11M8 6.5V4.8h4v1.7M6.5 6.5l.6 9.2h5.8l.6-9.2' })];
          break;
        case 'arrowUp':
          children = [h('path', { key: 'p', d: 'M10 15.5V4.5M6 8.5l4-4 4 4' })];
          break;
        case 'arrowDown':
          children = [h('path', { key: 'p', d: 'M10 4.5v11M6 11.5l4 4 4-4' })];
          break;
        case 'newSession':
          children = [
            h('path', { key: 'p', d: 'M3.5 6.5A2.5 2.5 0 0 1 6 4h8a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 14 16H6a2.5 2.5 0 0 1-2.5-2.5z' }),
            h('path', { key: 'q', d: 'M10 7.5v5M7.5 10h5' }),
          ];
          break;
        case 'grip':
          children = ['6 6', '6 10', '6 14', '14 6', '14 10', '14 14'].map(function (xy, i) {
            const parts = xy.split(' ');
            return h('circle', { key: 'g' + i, cx: Number(parts[0]), cy: Number(parts[1]), r: 1, fill: 'currentColor', stroke: 'none' });
          });
          break;
        case 'x':
          children = [h('path', { key: 'p', d: 'M5 5l10 10M15 5L5 15' })];
          break;
        case 'archive':
          children = [
            h('rect', { key: 'r', x: 3.5, y: 4.5, width: 13, height: 4, rx: 1.2 }),
            h('path', { key: 'p', d: 'M5 8.5V15h10V8.5M8 11.5h4' }),
          ];
          break;
        default:
          children = [h('circle', { key: 'c', cx: 10, cy: 10, r: 6 })];
          break;
      }
      return h('svg', {
        viewBox: '0 0 20 20', width: size, height: size, fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false',
      }, children);
    }

    function pendingSimpleKind(pending) {
      if (!pending) return '';
      if (typeof pending === 'string') return pending;
      return typeof pending.kind === 'string' ? pending.kind : '';
    }

    // Mirrors the built-in sidebar's `runningChildCount`: count subagent
    // sessions currently running, using the status map and falling back to the
    // session summary's own `running` flag.
    function runningChildCount(list, parentId, statuses) {
      try {
        const projections = list && list.projectionsBySession ? list.projectionsBySession[parentId] : null;
        const values = projections && projections.values;
        const catalog = values && values.subagentCatalog;
        if (!Array.isArray(catalog)) return 0;
        let count = 0;
        for (const child of catalog) {
          const cid = child && child.id;
          if (typeof cid !== 'string') continue;
          const st = statuses && typeof statuses.get === 'function' ? statuses.get(cid) : undefined;
          const sum = list && list.byId ? list.byId[cid] : undefined;
          const running = st && st.running !== undefined
            ? st.running
            : (sum && typeof sum.running === 'boolean' ? sum.running : false);
          if (running === true) count += 1;
        }
        return count;
      } catch (err) { return 0; }
    }

    // Presentation mirrors SessionNode/sessionStatuses in the built-in
    // sidebar: only approval, plan-review and question are user-actionable
    // pending kinds (unknown kinds are ignored); `running` falls back to the
    // session summary when the live status has not established it yet; running
    // subagents count as working activity before completion reminders.
    function describeSessionStatus(status, summary, subagentRunningCount, t) {
      const pendingKind = status ? pendingSimpleKind(status.pendingInteraction) : '';
      if (pendingKind === 'approval') return { kind: 'approval', label: t('statusApproval') };
      if (pendingKind === 'plan-review') return { kind: 'approval', label: t('statusPlanReview') };
      if (pendingKind === 'question') return { kind: 'approval', label: t('statusQuestion') };
      const running = status && status.running !== undefined
        ? status.running
        : (summary && typeof summary.running === 'boolean' ? summary.running : undefined);
      if (running === true) return { kind: 'working', label: t('running') };
      const subs = typeof subagentRunningCount === 'number' && isFinite(subagentRunningCount) && subagentRunningCount > 0
        ? Math.floor(subagentRunningCount)
        : 0;
      if (subs > 0) return { kind: 'working', label: t('statusSubagents', { n: subs }) };
      if (status && status.completionUnread === true) {
        return status.completionFailed === true
          ? { kind: 'failed', label: t('statusFailed') }
          : { kind: 'done', label: t('statusDone') };
      }
      return null;
    }

    // Category names may not collide with any built-in section label, in any
    // of the UI languages this plugin ships (the sidebar and settings follow
    // the active locale, but the stored name is shared by both).
    function reservedSectionNameSet(t) {
      const out = new Set();
      const keys = ['pinnedSection', 'uncategorized', 'otherSessions'];
      for (const key of keys) {
        for (const dict of [zh, en]) {
          const value = dict && dict[key];
          if (typeof value === 'string' && value.trim()) out.add(value.trim().toLowerCase());
        }
        try {
          const value = t(key);
          if (typeof value === 'string' && value.trim()) out.add(value.trim().toLowerCase());
        } catch (err) { /* ignore a broken translate call here */ }
      }
      return out;
    }

    function StatusDot(props) {
      return h('span', {
        className: 'wo-status-dot',
        'data-kind': props.kind,
        role: props.label ? 'img' : undefined,
        'aria-label': props.label || undefined,
        title: props.label || undefined,
        'aria-hidden': props.label ? undefined : true,
      });
    }

    function WoMenu(props) {
      const x = props.x;
      const y = props.y;
      const items = props.items;
      const onClose = props.onClose;
      const ref = useRef(null);
      const posState = useState({ left: x, top: y, ready: false });
      const pos = posState[0];
      const setPos = posState[1];

      useLayoutEffect(function () {
        const el = ref.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const pad = 8;
        let left = x;
        let top = y;
        if (left + rect.width > window.innerWidth - pad) left = Math.max(pad, window.innerWidth - rect.width - pad);
        if (top + rect.height > window.innerHeight - pad) top = Math.max(pad, window.innerHeight - rect.height - pad);
        left = Math.max(pad, left);
        top = Math.max(pad, top);
        setPos({ left: left, top: top, ready: true });
      }, [x, y, items]);

      useEffect(function () {
        const onDown = function (e) { const el = ref.current; if (el && el.contains(e.target)) return; onClose(); };
        const onKey = function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); } };
        const onDismiss = function () { onClose(); };
        document.addEventListener('pointerdown', onDown, true);
        document.addEventListener('keydown', onKey, true);
        window.addEventListener('blur', onDismiss);
        window.addEventListener('resize', onDismiss);
        window.addEventListener('scroll', onDismiss, true);
        return function () {
          document.removeEventListener('pointerdown', onDown, true);
          document.removeEventListener('keydown', onKey, true);
          window.removeEventListener('blur', onDismiss);
          window.removeEventListener('resize', onDismiss);
          window.removeEventListener('scroll', onDismiss, true);
        };
      }, [onClose]);

      useEffect(function () {
        const el = ref.current;
        if (!el) return;
        const first = el.querySelector('[role^=menuitem]:not([disabled])');
        if (first) { try { first.focus({ preventScroll: true }); } catch (err) { /* ignore */ } }
      }, []);

      const onKeyDown = function (e) {
        const el = ref.current;
        if (!el) return;
        const nodes = Array.prototype.slice.call(el.querySelectorAll('[role^=menuitem]:not([disabled])'));
        if (nodes.length === 0) return;
        const idx = nodes.indexOf(document.activeElement);
        if (e.key === 'ArrowDown') { e.preventDefault(); nodes[(idx + 1 + nodes.length) % nodes.length].focus(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); nodes[(idx - 1 + nodes.length) % nodes.length].focus(); }
        else if (e.key === 'Home') { e.preventDefault(); nodes[0].focus(); }
        else if (e.key === 'End') { e.preventDefault(); nodes[nodes.length - 1].focus(); }
        else if (e.key === 'Tab') { onClose(); }
      };

      const children = [];
      items.forEach(function (item, i) {
        if (!item) return;
        if (item.separator) { children.push(h('div', { key: 'sep' + i, className: 'wo-menu-sep', role: 'separator' })); return; }
        if (item.caption) { children.push(h('div', { key: 'cap' + i, className: 'wo-menu-caption' }, item.caption)); return; }
        const checkable = item.checked !== undefined;
        const glyph = item.checked ? h(Icon, { name: 'check', size: 15 }) : (item.icon ? h(Icon, { name: item.icon, size: 15 }) : null);
        children.push(h('button', {
          key: 'it' + i,
          type: 'button',
          role: checkable ? 'menuitemcheckbox' : 'menuitem',
          'aria-checked': checkable ? item.checked === true : undefined,
          disabled: item.disabled === true,
          className: cls('wo-menu-item', item.danger && 'wo-menu-danger'),
          onClick: function () {
            if (item.disabled) return;
            onClose();
            try { if (typeof item.onSelect === 'function') item.onSelect(); }
            catch (err) { /* the parent already reports its own errors */ }
          },
        }, h('span', { className: 'wo-menu-icon' }, glyph), h('span', { className: 'wo-menu-label' }, item.label)));
      });

      return ReactDOM.createPortal(h('div', {
        ref: ref, className: 'wo-menu', role: 'menu',
        style: { left: pos.left + 'px', top: pos.top + 'px', visibility: pos.ready ? 'visible' : 'hidden' },
        onKeyDown: onKeyDown,
        onContextMenu: function (e) { e.preventDefault(); },
      }, children), document.body);
    }

    function WoDialog(props) {
      const title = props.title;
      const message = props.message;
      const danger = props.danger === true;
      const onConfirm = props.onConfirm;
      const onCancel = props.onCancel;
      const ref = useRef(null);
      const dialogId = useStableId();

      useEffect(function () {
        const onKey = function (e) {
          if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel(); }
        };
        document.addEventListener('keydown', onKey, true);
        return function () { document.removeEventListener('keydown', onKey, true); };
      }, [onCancel]);

      useEffect(function () {
        const el = ref.current;
        if (!el) return;
        const target = el.querySelector('[data-wo-initial-focus]');
        if (target) { try { target.focus({ preventScroll: true }); } catch (err) { /* ignore */ } }
      }, []);

      return ReactDOM.createPortal(h('div', {
        className: 'wo-overlay',
        onMouseDown: function (e) { if (e.target === e.currentTarget) onCancel(); },
      }, h('div', { ref: ref, className: 'wo-dialog', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': dialogId },
        h('div', { id: dialogId, className: 'wo-dialog-title' }, title),
        message ? h('div', { className: 'wo-dialog-msg' }, message) : null,
        h('div', { className: 'wo-dialog-actions' },
          h('button', {
            type: 'button', className: 'wo-btn wo-btn-ghost', onClick: onCancel,
            'data-wo-initial-focus': danger ? '' : undefined,
          }, props.cancelLabel || 'Cancel'),
          h('button', {
            type: 'button', className: cls('wo-btn', danger ? 'wo-btn-danger' : 'wo-btn-primary'), onClick: onConfirm,
            'data-wo-initial-focus': danger ? undefined : '',
          }, props.confirmLabel || 'OK')
        )
      )), document.body);
    }

    function createBoardStore(services) {
      let snapshot = { board: emptyState(), hydrated: false, loadError: false, saveError: false, notice: null };
      const listeners = new Set();
      const boardRef = { current: snapshot.board };
      const hydratedRef = { current: false };
      let dirtyVersion = 0; // bumped on every local change not yet persisted
      let savedVersion = 0; // highest dirtyVersion the server confirmed
      let lastStamp = 0;    // highest write stamp issued or observed
      const inflight = new Set(); // AbortControllers of this store's requests
      let pruned = false;
      let saveTimer = null;
      let started = false;
      let disposed = false;
      let loadSeq = 0;
      let noticeSeq = 0;

      function emit(patch) {
        snapshot = Object.assign({}, snapshot, patch);
        listeners.forEach(function (fn) {
          try { fn(); } catch (err) { /* a subscriber must not break the store */ }
        });
      }

      function subscribe(fn) {
        listeners.add(fn);
        return function () { listeners.delete(fn); };
      }

      function getSnapshot() { return snapshot; }

      function nextStamp() {
        // Wall-clock based so a reloaded page or another tab issues stamps
        // newer than anything an older page wrote; the +1 keeps one page
        // strictly increasing even inside the same millisecond.
        lastStamp = Math.max(lastStamp + 1, Date.now() * 1000);
        return lastStamp;
      }

      function isDirty() { return hydratedRef.current && dirtyVersion > savedVersion; }

      function noteApplied(version) {
        if (disposed) return;
        if (version > savedVersion) savedVersion = version;
        if (savedVersion >= dirtyVersion && snapshot.saveError) emit({ saveError: false });
      }

      function noteFailure(version) {
        if (disposed) return;
        // Only the newest unsaved revision may surface an error. An older
        // in-flight save that lost to a newer one is expected to be rejected.
        if (version === dirtyVersion && version > savedVersion && !snapshot.saveError) emit({ saveError: true });
      }

      function scheduleSave(delay) {
        if (disposed || !isDirty()) return;
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(function () { saveTimer = null; sendSave(false); }, delay);
      }

      // Every write carries the revision it is based on and a strictly
      // increasing stamp. The host applies a stamped write only when the stamp
      // is newer than the stored one, so an old request that was still in
      // flight can never overwrite a newer state, whatever order they arrive
      // in. A keepalive save (pagehide / hidden tab) takes the same path; it
      // simply does not wait for a pending timer.
      function sendSave(keepalive) {
        if (disposed || !isDirty()) return;
        const version = dirtyVersion;
        const sending = boardRef.current;
        const stamp = nextStamp();
        let controller = null;
        try { controller = new AbortController(); } catch (err) { controller = null; }
        if (controller) inflight.add(controller);
        const cleanup = function () { if (controller) inflight.delete(controller); };
        let request;
        try {
          request = fetch(API, {
            method: 'PUT', credentials: 'same-origin', cache: 'no-store', keepalive: keepalive === true,
            signal: controller ? controller.signal : undefined,
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ state: sending, stamp: stamp }),
          });
        } catch (err) {
          cleanup();
          noteFailure(version);
          return;
        }
        request.then(function (res) {
          return res.json().catch(function () { return null; }).then(function (body) {
            if (!res.ok || !body || body.ok !== true) throw new Error('save-failed');
            return body;
          });
        }).then(function (body) {
          cleanup();
          if (disposed) return;
          if (body.applied === false) { noteFailure(version); return; }
          const ws = typeof body.writeStamp === 'number' && isFinite(body.writeStamp) ? body.writeStamp : 0;
          if (ws > lastStamp) lastStamp = ws;
          noteApplied(version);
        }).catch(function () {
          cleanup();
          noteFailure(version);
        });
      }

      function mutate(updater) {
        if (disposed || !hydratedRef.current) return;
        const prev = boardRef.current;
        let next;
        try { next = updater(prev); }
        catch (err) { return; }
        if (!next || next === prev) return;
        boardRef.current = next;
        dirtyVersion += 1;
        emit({ board: next });
        scheduleSave(250);
      }

      function maybePrune() {
        if (disposed || !hydratedRef.current || pruned) return;
        const snap = services.workspaces.list.getSnapshot();
        if (!snap || snap.phase !== 'ready') return;
        pruned = true;
        const ids = new Set((snap.items || []).map(function (w) { return w.workspaceId; }));
        const prev = boardRef.current;
        const next = pruneState(prev, ids);
        if (next !== prev) {
          boardRef.current = next;
          dirtyVersion += 1;
          emit({ board: next });
          scheduleSave(250);
        }
      }

      function load() {
        if (disposed) return;
        // A retry must never replace a board the user is already editing. Only
        // the not-yet-hydrated state may fetch.
        if (hydratedRef.current) return;
        const gen = ++loadSeq;
        pruned = false;
        if (snapshot.loadError) emit({ loadError: false });
        fetch(API, { method: 'GET', credentials: 'same-origin', cache: 'no-store', headers: { accept: 'application/json' } })
          .then(function (res) {
            return res.json().catch(function () { return null; }).then(function (body) {
              if (!res.ok || !body || body.ok !== true) throw new Error('load-failed');
              return body;
            });
          })
          .then(function (body) {
            if (disposed || gen !== loadSeq || hydratedRef.current) return;
            let next = normalizeState(body.state);
            const snap = services.workspaces.list.getSnapshot();
            if (snap && snap.phase === 'ready') {
              const ids = new Set((snap.items || []).map(function (w) { return w.workspaceId; }));
              next = pruneState(next, ids);
              pruned = true;
            }
            const ws = typeof body.writeStamp === 'number' && isFinite(body.writeStamp) ? body.writeStamp : 0;
            if (ws > lastStamp) lastStamp = ws;
            dirtyVersion = 0;
            savedVersion = 0;
            boardRef.current = next;
            hydratedRef.current = true;
            const patch = { board: next, hydrated: true, loadError: false, saveError: false };
            if (body.corrupt === true) {
              noticeSeq += 1;
              patch.notice = { seq: noticeSeq, key: 'corruptState', kind: 'error' };
            }
            emit(patch);
          })
          .catch(function () {
            if (disposed || gen !== loadSeq) return;
            // Unreadable organization data must stay read-only. Pretending the
            // board were empty and editable would overwrite the stored data on
            // the first change; the user gets an explicit error and a retry.
            if (!snapshot.loadError) emit({ loadError: true });
          });
      }

      function retrySave() {
        if (snapshot.saveError) emit({ saveError: false });
        scheduleSave(0);
      }

      function start() {
        if (started) return function () { /* already started */ };
        started = true;
        disposed = false;
        const unsub = services.workspaces.list.subscribe(function () { maybePrune(); });
        const onVisibility = function () { if (document.visibilityState === 'hidden') sendSave(true); };
        const onPageHide = function () { sendSave(true); };
        window.addEventListener('pagehide', onPageHide);
        document.addEventListener('visibilitychange', onVisibility);
        load();
        return function () {
          if (!started) return;
          started = false;
          disposed = true;
          loadSeq += 1;
          if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
          try { if (typeof unsub === 'function') unsub(); } catch (err) { /* ignore */ }
          window.removeEventListener('pagehide', onPageHide);
          document.removeEventListener('visibilitychange', onVisibility);
          for (const controller of inflight) { try { controller.abort(); } catch (err) { /* ignore */ } }
          inflight.clear();
        };
      }

      return {
        subscribe: subscribe,
        getSnapshot: getSnapshot,
        mutate: mutate,
        retryLoad: load,
        retrySave: retrySave,
        start: start,
        boardRef: boardRef,
        hydratedRef: hydratedRef,
      };
    }

    function createOrganizer(ctx, boardStore) {
      const services = { workspaces: ctx.workspaces, sessions: ctx.sessions, ui: ctx.uiWorkspace };

      return function WorkspaceOrganizer(props) {
        const t = props.t;
        const wide = props.wide !== false;
        const expandSidebar = typeof props.expandSidebar === 'function' ? props.expandSidebar : null;

        const wsList = services.workspaces.list;
        const slList = services.sessions.list;
        const subscribeWs = useCallback(function (listener) { return wsList.subscribe(listener); }, [wsList]);
        const getWs = useCallback(function () { return wsList.getSnapshot(); }, [wsList]);
        const wsRaw = useSyncExternalStore(subscribeWs, getWs, getWs);
        const subscribeSl = useCallback(function (listener) { return slList.subscribe(listener); }, [slList]);
        const getSl = useCallback(function () { return slList.getSnapshot(); }, [slList]);
        const slRaw = useSyncExternalStore(subscribeSl, getSl, getSl);
        const wsSnapshot = wsRaw || EMPTY_WS;
        const slSnapshot = slRaw || EMPTY_SESSIONS;
        const wsItems = wsSnapshot.items || [];
        const sessionById = slSnapshot.byId || {};
        const sessionIds = slSnapshot.ids || [];

        const wsById = useMemo(function () {
          const m = new Map();
          for (const w of wsItems) m.set(w.workspaceId, w);
          return m;
        }, [wsItems]);
        const archivedSet = useMemo(function () { return new Set(wsSnapshot.archivedSessionIds || []); }, [wsSnapshot]);
        const pinnedSessionSet = useMemo(function () { return new Set(wsSnapshot.pinnedSessionIds || []); }, [wsSnapshot]);
        const sessionWorkspaceMap = useMemo(function () {
          const m = new Map();
          for (const w of wsItems) for (const sid of (w.sessionIds || [])) if (!m.has(sid)) m.set(sid, w);
          return m;
        }, [wsItems]);

        const subscribeStore = useCallback(function (listener) { return boardStore.subscribe(listener); }, []);
        const getStore = useCallback(function () { return boardStore.getSnapshot(); }, []);
        const storeState = useSyncExternalStore(subscribeStore, getStore, getStore);
        const board = storeState.board;
        const hydrated = storeState.hydrated;
        const loadError = storeState.loadError;
        const saveError = storeState.saveError;
        const notice = storeState.notice;
        const boardRef = boardStore.boardRef;
        const hydratedRef = boardStore.hydratedRef;
        const mutate = boardStore.mutate;
        const statusHook = props.useSessionStatus;
        const statusMap = typeof statusHook === 'function' ? statusHook(function (s) { return s; }) : null;
        const panelInfoHook = props.usePanelInfo;
        const panelActive = typeof panelInfoHook === 'function'
          ? panelInfoHook(function (info) { return !!(info && info.activePanelId != null); })
          : false;
        const currentRowId = panelActive ? undefined : currentRowSessionId(slSnapshot);
        const currentBlankId = currentRowId !== undefined && sessionById[currentRowId] && sessionById[currentRowId].blank === true
          ? currentRowId
          : undefined;
        const wsSnapshotRef = useRef(wsSnapshot);
        const wsItemsRef = useRef(wsItems);
        const archivedSetRef = useRef(archivedSet);
        const pinnedSessionSetRef = useRef(pinnedSessionSet);
        const sessionSnapshotRef = useRef(slSnapshot);
        const toastTimerRef = useRef(null);
        const seenNoticeRef = useRef(0);

        const collapsed = useMemo(function () { return new Set(board.collapsedSections || []); }, [board]);
        const expandedState = useState(function () { return new Set(); });
        const expanded = expandedState[0];
        const setExpanded = expandedState[1];
        const archivedModeState = useState('default');
        const archivedMode = archivedModeState[0];
        const setArchivedMode = archivedModeState[1];

        const searchOpenState = useState(false);
        const searchOpen = searchOpenState[0];
        const setSearchOpen = searchOpenState[1];
        const queryState = useState('');
        const query = queryState[0];
        const setQuery = queryState[1];
        const searchResultsState = useState(null);
        const searchResults = searchResultsState[0];
        const setSearchResults = searchResultsState[1];
        const searchingState = useState(false);
        const searching = searchingState[0];
        const setSearching = searchingState[1];
        const searchTruncatedState = useState(false);
        const searchTruncated = searchTruncatedState[0];
        const setSearchTruncated = searchTruncatedState[1];
        const searchFallbackState = useState(false);
        const searchFallback = searchFallbackState[0];
        const setSearchFallback = searchFallbackState[1];

        const menuState = useState(null);
        const menu = menuState[0];
        const setMenu = menuState[1];
        const menuSeqRef = useRef(0);
        const dialogState = useState(null);
        const dialog = dialogState[0];
        const setDialog = dialogState[1];

        const editingCategoryState = useState(null);
        const editingCategoryId = editingCategoryState[0];
        const setEditingCategoryId = editingCategoryState[1];
        const categoryDraftState = useState('');
        const categoryDraft = categoryDraftState[0];
        const setCategoryDraft = categoryDraftState[1];
        const addingCategoryState = useState(false);
        const addingCategory = addingCategoryState[0];
        const setAddingCategory = addingCategoryState[1];
        const newCategoryNameState = useState('');
        const newCategoryName = newCategoryNameState[0];
        const setNewCategoryName = newCategoryNameState[1];
        const editingWorkspaceState = useState(null);
        const editingWorkspaceId = editingWorkspaceState[0];
        const setEditingWorkspaceId = editingWorkspaceState[1];
        const workspaceDraftState = useState('');
        const workspaceDraft = workspaceDraftState[0];
        const setWorkspaceDraft = workspaceDraftState[1];

        const toastState = useState(null);
        const toast = toastState[0];
        const setToast = toastState[1];
        const dragState = useState(null);
        const drag = dragState[0];
        const setDrag = dragState[1];
        const dragRef = useRef(null);
        const dropState = useState(null);
        const drop = dropState[0];
        const setDrop = dropState[1];
        const dropRef = useRef(null);

        const renameCancelRef = useRef(false);
        const renameWsCancelRef = useRef(false);
        const newCategoryCancelRef = useRef(false);

        const showToast = useCallback(function (message, kind) {
          if (!message) return;
          if (toastTimerRef.current) { clearTimeout(toastTimerRef.current); toastTimerRef.current = null; }
          setToast({ id: Date.now() + Math.random(), message: message, kind: kind || 'info' });
          toastTimerRef.current = setTimeout(function () {
            toastTimerRef.current = null;
            setToast(null);
          }, kind === 'error' ? 5200 : 3200);
        }, []);

        const closeMenu = useCallback(function () { setMenu(null); }, []);
        const cancelDialog = useCallback(function () { setDialog(null); }, []);

        useEffect(function () {
          if (!notice || notice.seq === seenNoticeRef.current) return;
          seenNoticeRef.current = notice.seq;
          showToast(t(notice.key), notice.kind);
        }, [notice, t, showToast]);

        /* ---- refs sync (after every render) ---- */
        useEffect(function () {
          wsSnapshotRef.current = wsSnapshot;
          wsItemsRef.current = wsItems;
          archivedSetRef.current = archivedSet;
          pinnedSessionSetRef.current = pinnedSessionSet;
          sessionSnapshotRef.current = slSnapshot;
        });

        /* ---- session search (host stream, local fallback) ---- */
        useEffect(function () {
          if (!searchOpen) {
            setSearchResults(null);
            setSearching(false);
            setSearchTruncated(false);
            setSearchFallback(false);
            return undefined;
          }
          const q = query.replace(/\u0000/g, '').trim().slice(0, 500);
          if (!q) {
            setSearchResults(null);
            setSearching(false);
            setSearchTruncated(false);
            setSearchFallback(false);
            return undefined;
          }
          let cancelled = false;
          const controller = new AbortController();
          setSearching(true);
          const timer = setTimeout(function () {
            let collected = [];
            let available = true;
            let hasMore = false;
            let done = false;
            const run = async function () {
              try {
                const stream = services.sessions.searchStream({
                  query: q,
                  archived: archivedMode === 'show' ? 'include' : 'exclude',
                }, controller.signal);
                for await (const frame of stream) {
                  if (cancelled) break;
                  if (!frame) continue;
                  if (frame.type === 'matches' && Array.isArray(frame.items)) {
                    const byIdNow = (sessionSnapshotRef.current && sessionSnapshotRef.current.byId) || {};
                    for (const item of frame.items) {
                      const itemSum = item && byIdNow[item.sessionId];
                      if (itemSum && itemSum.blank === true) continue;
                      collected.push(item);
                    }
                  } else if (frame.type === 'done') {
                    done = true;
                    if (frame.available === false) available = false;
                    hasMore = !!frame.hasMore;
                  }
                }
                if (cancelled) return;
                if (!available) throw new Error('search-unavailable');
                setSearchResults(collected.slice(0, MAX_RESULTS));
                setSearchTruncated(hasMore || collected.length > MAX_RESULTS);
                setSearchFallback(false);
                setSearching(false);
              } catch (err) {
                if (cancelled || (err && err.name === 'AbortError')) return;
                // local fallback: title match over the session snapshot
                try {
                  const snap = sessionSnapshotRef.current;
                  const byId = snap.byId || {};
                  const ids = snap.ids || [];
                  const arch = archivedSetRef.current;
                  const ql = q.toLowerCase();
                  const items = [];
                  if (!done) {
                    for (const sid of ids) {
                      const sum = byId[sid];
                      if (!sum) continue;
                      if (sum.origin === 'subagent' || sum.origin === 'side') continue;
                      if (sum.blank) continue;
                      const isArchived = arch.has(sid);
                      if (archivedMode !== 'show' && isArchived) continue;
                      const title = sum.displayTitle || sum.title || '';
                      if (!title || title.toLowerCase().indexOf(ql) < 0) continue;
                      items.push({ sessionId: sid, title: title, field: 'title', snippet: title, highlights: [] });
                      if (items.length >= MAX_RESULTS) break;
                    }
                  }
                  if (cancelled) return;
                  setSearchResults(items);
                  setSearchTruncated(false);
                  setSearchFallback(true);
                  setSearching(false);
                } catch (err2) {
                  if (!cancelled) { setSearchResults([]); setSearching(false); }
                }
              }
            };
            run();
          }, 180);
          return function () { cancelled = true; clearTimeout(timer); controller.abort(); };
        }, [searchOpen, query, archivedMode]);

        /* ---- unmount cleanup ---- */
        useEffect(function () {
          return function () {
            if (toastTimerRef.current) { clearTimeout(toastTimerRef.current); toastTimerRef.current = null; }
          };
        }, []);

        /* ---- basic handlers ---- */
        const toggleSection = function (key) {
          mutate(function (prev) {
            const current = Array.isArray(prev.collapsedSections) ? prev.collapsedSections : [];
            const has = current.indexOf(key) >= 0;
            return Object.assign({}, prev, {
              collapsedSections: has
                ? current.filter(function (k) { return k !== key; })
                : current.concat([key]),
            });
          });
        };
        const toggleWorkspace = function (id) {
          setExpanded(function (prev) {
            const s = new Set(prev);
            if (s.has(id)) s.delete(id); else s.add(id);
            return s;
          });
        };

        const sessionRowsOf = function (w) {
          const rows = [];
          let blankRow = null;
          for (const sid of (w.sessionIds || [])) {
            const sum = sessionById[sid];
            if (!sum) continue;
            if (sum.origin === 'subagent' || sum.origin === 'side') continue;
            if (sum.blank === true && sid !== currentBlankId) continue;
            const isArchived = archivedSet.has(sid);
            if (isArchived && archivedMode !== 'show') continue;
            const row = { id: sid, summary: sum, archived: isArchived, pinnedSession: pinnedSessionSet.has(sid) };
            if (sum.blank === true) blankRow = row;
            else rows.push(row);
          }
          if (blankRow) rows.unshift(blankRow);
          return rows;
        };
        const groupedSessionIds = new Set();
        for (const w of wsItems) for (const sid of (w.sessionIds || [])) groupedSessionIds.add(sid);
        const otherRows = [];
        let otherBlankRow = null;
        for (const sid of sessionIds) {
          if (groupedSessionIds.has(sid)) continue;
          const sum = sessionById[sid];
          if (!sum) continue;
          if (sum.origin === 'subagent' || sum.origin === 'side') continue;
          if (sum.blank === true && sid !== currentBlankId) continue;
          const isArchived = archivedSet.has(sid);
          if (isArchived && archivedMode !== 'show') continue;
          const row = { id: sid, summary: sum, archived: isArchived, pinnedSession: pinnedSessionSet.has(sid) };
          if (sum.blank === true) otherBlankRow = row;
          else otherRows.push(row);
        }
        if (otherBlankRow) otherRows.unshift(otherBlankRow);

        const openSessionById = function (sid) {
          if (archivedSetRef.current.has(sid)) { showToast(t('archivedNotOpenable'), 'info'); return; }
          try { services.ui.openSession(sid); }
          catch (err) { showToast(formatError(err, t), 'error'); }
        };
        const startSessionIn = function (workspaceId) {
          try { services.ui.startSession(workspaceId); }
          catch (err) { showToast(formatError(err, t), 'error'); }
        };
        const toggleSessionPin = function (row) {
          // Call on the service itself: uiWorkspace methods use `this`, so an
          // extracted function reference would fail with an undefined receiver.
          Promise.resolve().then(function () {
            return row.pinnedSession ? services.ui.unpinSession(row.id) : services.ui.pinSession(row.id);
          })
            .catch(function (err) { showToast(formatError(err, t), 'error'); });
        };
        const toggleSessionArchive = function (row) {
          const sid = row.id;
          if (row.archived) {
            Promise.resolve().then(function () { return services.ui.unarchiveSession(sid); })
              .catch(function (err) { showToast(formatError(err, t), 'error'); });
            return;
          }
          Promise.resolve().then(function () { return services.ui.archiveSession(sid); })
            .catch(function (err) {
              const activity = archiveRefusalActivity(err);
              if (activity === null) { showToast(formatError(err, t), 'error'); return; }
              const snap = sessionSnapshotRef.current;
              const summary = snap.byId ? snap.byId[sid] : null;
              const title = summary && summary.displayTitle ? summary.displayTitle : sid;
              const lines = archiveActivityLines(activity, t);
              let message = t('archiveStopDesc', { title: title });
              if (lines.length) message += '\n\n' + t('archiveStopActivity') + '\n' + lines.join('\n');
              setDialog({
                title: t('archiveStopTitle'),
                message: message,
                confirmLabel: t('archiveStopConfirm'),
                cancelLabel: t('cancel'),
                danger: true,
                onConfirm: function () {
                  setDialog(null);
                  Promise.resolve().then(function () { return services.ui.archiveSession(sid, { stopActivity: true }); })
                    .catch(function (err2) { showToast(formatError(err2, t), 'error'); });
                },
              });
            });
        };

        /* ---- board mutations ---- */
        const pinWorkspaceTop = function (workspaceId) {
          mutate(function (prev) {
            if (prev.pinnedWorkspaceIds.includes(workspaceId)) return prev;
            return Object.assign({}, prev, {
              pinnedWorkspaceIds: [workspaceId].concat(prev.pinnedWorkspaceIds.filter(function (x) { return x !== workspaceId; })),
            });
          });
        };
        const unpinWorkspace = function (workspaceId) {
          mutate(function (prev) {
            if (!prev.pinnedWorkspaceIds.includes(workspaceId)) return prev;
            return Object.assign({}, prev, { pinnedWorkspaceIds: prev.pinnedWorkspaceIds.filter(function (x) { return x !== workspaceId; }) });
          });
        };
        const moveWorkspaceTo = function (workspaceId, targetKey, targetWsId, pos) {
          mutate(function (prev) { return computeMoved(prev, wsItemsRef.current, workspaceId, targetKey, targetWsId, pos, false); });
        };
        const assignWorkspace = function (workspaceId, targetKey) {
          if (targetKey === PINNED) { pinWorkspaceTop(workspaceId); return; }
          mutate(function (prev) { return computeMoved(prev, wsItemsRef.current, workspaceId, targetKey, null, null, true); });
        };
        const moveCategoryBy = function (catId, delta) {
          mutate(function (prev) {
            const idx = prev.categories.findIndex(function (c) { return c.id === catId; });
            const j = idx + delta;
            if (idx < 0 || j < 0 || j >= prev.categories.length) return prev;
            const next = prev.categories.slice();
            const tmp = next[idx];
            next[idx] = next[j];
            next[j] = tmp;
            return Object.assign({}, prev, { categories: next });
          });
        };
        const moveCategoryRelative = function (catId, targetId, pos) {
          mutate(function (prev) {
            const from = prev.categories.find(function (c) { return c.id === catId; });
            if (!from) return prev;
            const rest = prev.categories.filter(function (c) { return c.id !== catId; });
            const idx = rest.findIndex(function (c) { return c.id === targetId; });
            if (idx < 0) return prev;
            rest.splice(pos === 'before' ? idx : idx + 1, 0, from);
            return Object.assign({}, prev, { categories: rest });
          });
        };

        /* ---- search handlers ---- */
        const openSearch = function () {
          setSearchOpen(true);
          setQuery('');
          setSearchResults(null);
          setSearching(false);
          setSearchTruncated(false);
          setSearchFallback(false);
        };
        const closeSearch = function () {
          setSearchOpen(false);
          setQuery('');
          setSearchResults(null);
          setSearching(false);
          setSearchTruncated(false);
          setSearchFallback(false);
        };

        /* ---- inline category creation / rename ---- */
        const isReservedCategoryName = function (name) {
          const n = String(name || '').trim().toLowerCase();
          return reservedSectionNameSet(t).has(n);
        };
        const beginAddCategory = function () {
          if (!hydratedRef.current) return;
          newCategoryCancelRef.current = false;
          setNewCategoryName('');
          setAddingCategory(true);
          mutate(function (prev) {
            const current = Array.isArray(prev.collapsedSections) ? prev.collapsedSections : [];
            const next = current.filter(function (key) { return key !== UNCATEGORIZED && key !== OTHER; });
            if (next.length === current.length) return prev;
            return Object.assign({}, prev, { collapsedSections: next });
          });
        };
        const commitNewCategory = function () {
          const cancelled = newCategoryCancelRef.current;
          newCategoryCancelRef.current = false;
          setAddingCategory(false);
          const draft = newCategoryName;
          setNewCategoryName('');
          if (cancelled) return;
          const raw = Array.from(String(draft || '').trim()).slice(0, MAX_NAME).join('').trim();
          if (!raw) return;
          if (boardRef.current.categories.some(function (c) { return c.name.toLowerCase() === raw.toLowerCase(); })) {
            showToast(t('duplicateCategoryName'), 'error');
            return;
          }
          if (isReservedCategoryName(raw)) {
            showToast(t('reservedCategoryName', { name: raw }), 'error');
            return;
          }
          const created = { id: newId('c'), name: raw };
          mutate(function (prev) { return Object.assign({}, prev, { categories: prev.categories.concat([created]) }); });
        };
        const beginCategoryRename = function (cat) {
          renameCancelRef.current = false;
          setCategoryDraft(cat.name);
          setEditingCategoryId(cat.id);
        };
        const commitCategoryRename = function (catId) {
          const cancelled = renameCancelRef.current;
          renameCancelRef.current = false;
          setEditingCategoryId(null);
          if (cancelled) return;
          const cur = boardRef.current.categories.find(function (c) { return c.id === catId; });
          if (!cur) return;
          const raw = Array.from(String(categoryDraft || '').trim()).slice(0, MAX_NAME).join('').trim();
          if (!raw || raw === cur.name) return;
          if (boardRef.current.categories.some(function (c) { return c.id !== catId && c.name.toLowerCase() === raw.toLowerCase(); })) {
            showToast(t('duplicateCategoryName'), 'error');
            return;
          }
          if (isReservedCategoryName(raw)) {
            showToast(t('reservedCategoryName', { name: raw }), 'error');
            return;
          }
          mutate(function (prev) {
            return Object.assign({}, prev, {
              categories: prev.categories.map(function (c) { return c.id === catId ? { id: c.id, name: raw } : c; }),
            });
          });
        };
        const beginWorkspaceRename = function (w) {
          renameWsCancelRef.current = false;
          setWorkspaceDraft(typeof w.title === 'string' ? w.title : '');
          setEditingWorkspaceId(w.workspaceId);
        };
        const commitWorkspaceRename = function (workspaceId) {
          const cancelled = renameWsCancelRef.current;
          renameWsCancelRef.current = false;
          setEditingWorkspaceId(null);
          if (cancelled) return;
          const w = wsByIdRefFind(workspaceId);
          if (!w) return;
          const raw = String(workspaceDraft || '').trim();
          const cur = typeof w.title === 'string' ? w.title.trim() : '';
          if (!raw || raw === cur) return;
          Promise.resolve().then(function () { return services.workspaces.rename(workspaceId, raw); })
            .catch(function (err) { showToast(formatError(err, t), 'error'); });
        };
        const wsByIdRefFind = function (workspaceId) {
          const items = wsItemsRef.current || [];
          for (const w of items) if (w.workspaceId === workspaceId) return w;
          return null;
        };

        /* ---- destructive actions (custom confirm dialog) ---- */
        const runDeleteCategory = function (catId) {
          mutate(function (prev) {
            const cat = prev.categories.find(function (c) { return c.id === catId; });
            if (!cat) return prev;
            const idsInCat = orderedWorkspaceIds(wsItemsRef.current, prev, catId);
            const assignments = Object.assign({}, prev.assignments);
            for (const id of Object.keys(assignments)) if (assignments[id] === catId) delete assignments[id];
            const order = {};
            for (const k of Object.keys(prev.order)) if (k !== catId) order[k] = prev.order[k].slice();
            const un = Array.isArray(order[UNCATEGORIZED]) ? order[UNCATEGORIZED].slice() : [];
            for (const id of idsInCat) if (!un.includes(id)) un.push(id);
            order[UNCATEGORIZED] = un;
            return Object.assign({}, prev, {
              categories: prev.categories.filter(function (c) { return c.id !== catId; }),
              assignments: assignments,
              order: order,
              collapsedSections: (prev.collapsedSections || []).filter(function (key) { return key !== catId; }),
            });
          });
        };
        const confirmDeleteCategory = function (cat) {
          setMenu(null);
          setDialog({
            title: t('deleteCategoryTitle', { name: cat.name }),
            message: t('deleteCategoryMessage'),
            confirmLabel: t('delete'),
            cancelLabel: t('cancel'),
            danger: true,
            onConfirm: function () { runDeleteCategory(cat.id); },
          });
        };
        const runDeleteWorkspace = function (workspaceId) {
          Promise.resolve().then(function () { return services.workspaces.delete(workspaceId); })
            .then(function () {
              mutate(function (prev) {
                const assignments = Object.assign({}, prev.assignments);
                delete assignments[workspaceId];
                const order = {};
                for (const k of Object.keys(prev.order)) order[k] = prev.order[k].filter(function (x) { return x !== workspaceId; });
                return Object.assign({}, prev, {
                  assignments: assignments,
                  pinnedWorkspaceIds: prev.pinnedWorkspaceIds.filter(function (x) { return x !== workspaceId; }),
                  order: order,
                });
              });
            })
            .catch(function (err) { showToast(formatError(err, t), 'error'); });
        };
        const confirmDeleteWorkspace = function (w) {
          const name = workspaceLabel(w, t);
          setMenu(null);
          setDialog({
            title: t('deleteWorkspaceTitle', { name: name }),
            message: t('deleteWorkspaceMessage'),
            confirmLabel: t('delete'),
            cancelLabel: t('cancel'),
            danger: true,
            onConfirm: function () { runDeleteWorkspace(w.workspaceId); },
          });
        };

        const addWorkspace = function () {
          Promise.resolve().then(function () { return services.ui.pickDirectory(); })
            .then(function (dir) { if (dir) return services.workspaces.create({ path: dir }); return null; })
            .catch(function (err) { showToast(formatError(err, t), 'error'); });
        };
        const shortcutActionsRef = useRef(null);
        shortcutActionsRef.current = { search: openSearch, add: addWorkspace };
        useEffect(function () {
          const onKey = function (e) {
            if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
            const key = typeof e.key === 'string' ? e.key.toLowerCase() : '';
            if (key === 'k') { e.preventDefault(); e.stopPropagation(); shortcutActionsRef.current.search(); }
            else if (key === 'o') { e.preventDefault(); e.stopPropagation(); shortcutActionsRef.current.add(); }
          };
          window.addEventListener('keydown', onKey, true);
          return function () { window.removeEventListener('keydown', onKey, true); };
        }, []);

        /* ---- menu builders ---- */
        const openMenuAt = function (x, y, items) {
          menuSeqRef.current += 1;
          setMenu({ x: x, y: y, items: items, seq: menuSeqRef.current });
        };
        const openHeaderMenu = function (x, y) {
          openMenuAt(x, y, [
            { label: t('newCategory'), icon: 'folderPlus', onSelect: beginAddCategory },
            { separator: true },
            {
              label: t('showArchived'), checked: archivedMode === 'show',
              onSelect: function () { setArchivedMode(function (m) { return m === 'show' ? 'default' : 'show'; }); },
            },
          ]);
        };
        const openCategoryMenu = function (section, x, y) {
          const idx = boardRef.current.categories.findIndex(function (c) { return c.id === section.id; });
          const total = boardRef.current.categories.length;
          openMenuAt(x, y, [
            { label: t('rename'), icon: 'edit', onSelect: function () { beginCategoryRename({ id: section.id, name: section.title }); } },
            { label: t('moveUp'), icon: 'arrowUp', disabled: idx <= 0, onSelect: function () { moveCategoryBy(section.id, -1); } },
            { label: t('moveDown'), icon: 'arrowDown', disabled: idx < 0 || idx >= total - 1, onSelect: function () { moveCategoryBy(section.id, 1); } },
            { separator: true },
            { label: t('deleteCategory'), icon: 'trash', danger: true, onSelect: function () { confirmDeleteCategory({ id: section.id, name: section.title }); } },
          ]);
        };
        const openWorkspaceMenu = function (w, x, y) {
          const snapshot = boardRef.current;
          const wid = w.workspaceId;
          const pinned = snapshot.pinnedWorkspaceIds.includes(wid);
          const cats = new Set(snapshot.categories.map(function (c) { return c.id; }));
          const a = snapshot.assignments[wid];
          const currentCat = a && cats.has(a) ? a : '';
          const items = [
            { label: t('newSession'), icon: 'newSession', onSelect: function () { startSessionIn(wid); } },
            { label: t('rename'), icon: 'edit', onSelect: function () { beginWorkspaceRename(w); } },
            { separator: true },
            pinned
              ? { label: t('unpinWorkspace'), icon: 'pin', onSelect: function () { unpinWorkspace(wid); } }
              : { label: t('pinWorkspace'), icon: 'pin', onSelect: function () { pinWorkspaceTop(wid); } },
            { caption: t('categoryGroup') },
          ];
          for (const c of snapshot.categories) {
            (function (cat) {
              items.push({
                label: cat.name, checked: !pinned && currentCat === cat.id,
                onSelect: function () { assignWorkspace(wid, cat.id); },
              });
            })(c);
          }
          items.push({
            label: t('uncategorized'), checked: !pinned && !currentCat,
            onSelect: function () { assignWorkspace(wid, UNCATEGORIZED); },
          });
          items.push({ separator: true });
          items.push({ label: t('deleteWorkspace'), icon: 'trash', danger: true, onSelect: function () { confirmDeleteWorkspace(w); } });
          openMenuAt(x, y, items);
        };
        const openSessionMenu = function (row, x, y) {
          openMenuAt(x, y, [
            { label: t('openSession'), disabled: row.archived, onSelect: function () { openSessionById(row.id); } },
            { label: row.pinnedSession ? t('unpinSession') : t('pinSession'), icon: 'pin', onSelect: function () { toggleSessionPin(row); } },
            { separator: true },
            {
              label: row.archived ? t('unarchiveSession') : t('archiveSession'), icon: 'archive',
              onSelect: function () { toggleSessionArchive(row); },
            },
          ]);
        };

        /* ---- drag & drop ---- */
        const applyDropState = function (next) {
          const prev = dropRef.current;
          if (!prev && !next) return;
          if (prev && next && prev.key === next.key) return;
          dropRef.current = next;
          setDrop(next);
        };
        const endDrag = function () {
          dragRef.current = null;
          applyDropState(null);
          setDrag(null);
        };
        const parseDrag = function (e) {
          let payload = dragRef.current;
          try {
            const raw = e.dataTransfer ? e.dataTransfer.getData(MIME) : '';
            if (raw) payload = JSON.parse(raw);
          } catch (err) { /* keep the in-memory payload */ }
          return payload;
        };
        const startWorkspaceDrag = function (e, workspaceId) {
          if (!hydratedRef.current) return;
          const payload = { kind: 'workspace', workspaceId: workspaceId };
          dragRef.current = payload;
          try {
            e.dataTransfer.effectAllowed = 'copyMove';
            e.dataTransfer.setData(MIME, JSON.stringify(payload));
            e.dataTransfer.setData('text/plain', workspaceLabel(wsByIdRefFind(workspaceId) || {}, t));
          } catch (err) { /* ignore */ }
          setDrag(payload);
          setMenu(null);
        };
        const startCategoryDrag = function (e, categoryId) {
          if (!hydratedRef.current) return;
          const payload = { kind: 'category', categoryId: categoryId };
          dragRef.current = payload;
          try {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData(MIME, JSON.stringify(payload));
            e.dataTransfer.setData('text/plain', '');
          } catch (err) { /* ignore */ }
          setDrag(payload);
          setMenu(null);
        };
        const onRowDragOver = function (e, sectionKey, workspaceId) {
          const payload = dragRef.current;
          if (!payload || payload.kind !== 'workspace') return;
          if (payload.workspaceId === workspaceId) {
            // Dropping a row on itself is a no-op; do not let it bubble into "append to section".
            e.preventDefault();
            e.stopPropagation();
            applyDropState(null);
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          try { e.dataTransfer.dropEffect = 'move'; } catch (err) { /* ignore */ }
          const rect = e.currentTarget.getBoundingClientRect();
          const pos = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
          applyDropState({ type: 'row', sectionKey: sectionKey, targetId: workspaceId, pos: pos, key: 'row:' + sectionKey + ':' + workspaceId + ':' + pos });
        };
        const onRowDrop = function (e, sectionKey, workspaceId) {
          const payload = parseDrag(e);
          if (!payload || payload.kind !== 'workspace') return;
          if (payload.workspaceId === workspaceId) {
            e.preventDefault();
            e.stopPropagation();
            endDrag();
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          const pos = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
          moveWorkspaceTo(payload.workspaceId, sectionKey, workspaceId, pos);
          endDrag();
        };
        const onSectionDragOver = function (e, sectionKey) {
          const payload = dragRef.current;
          if (!payload || payload.kind !== 'workspace') return;
          e.preventDefault();
          try { e.dataTransfer.dropEffect = 'move'; } catch (err) { /* ignore */ }
          applyDropState({ type: 'section', sectionKey: sectionKey, key: 'section:' + sectionKey });
        };
        const onSectionDrop = function (e, sectionKey) {
          const payload = parseDrag(e);
          if (!payload || payload.kind !== 'workspace') return;
          e.preventDefault();
          moveWorkspaceTo(payload.workspaceId, sectionKey, null, null);
          endDrag();
        };
        const onSectionHeaderDragOver = function (e, section) {
          const payload = dragRef.current;
          if (!payload) return;
          if (payload.kind === 'category' && section.kind === 'category' && payload.categoryId !== section.id) {
            e.preventDefault();
            e.stopPropagation();
            try { e.dataTransfer.dropEffect = 'move'; } catch (err) { /* ignore */ }
            const rect = e.currentTarget.getBoundingClientRect();
            const pos = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
            applyDropState({ type: 'category', targetId: section.id, pos: pos, key: 'cat:' + section.id + ':' + pos });
          }
        };
        const onSectionHeaderDrop = function (e, section) {
          const payload = parseDrag(e);
          if (!payload) return;
          if (payload.kind === 'category' && section.kind === 'category' && payload.categoryId !== section.id) {
            e.preventDefault();
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            const pos = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
            moveCategoryRelative(payload.categoryId, section.id, pos);
            endDrag();
          }
        };

        /* ============================ rendering ============================ */

        const renderSessionRow = function (row, opts) {
          const sum = row.summary || {};
          const sid = row.id;
          const titleText = sum.blank ? t('untitledSession') : (sum.displayTitle || sum.title || t('untitledSession'));
          // Archived rows are not decorated with a live status dot (the
          // Settings overview counts exclude archived sessions as well).
          const statusInfo = row.archived ? null : describeSessionStatus(
            statusMap && typeof statusMap.get === 'function' ? statusMap.get(sid) : null,
            sum,
            runningChildCount(slSnapshot, sid, statusMap),
            t
          );
          return h('div', {
            key: 'ses:' + sid,
            'data-wo-row': 'session',
            className: cls('wo-row', 'wo-session-row', opts && opts.indent && 'wo-indented', row.archived && 'wo-archived'),
            onContextMenu: function (e) { e.preventDefault(); e.stopPropagation(); openSessionMenu(row, e.clientX, e.clientY); },
          },
            h('button', {
              type: 'button', className: 'wo-row-main', title: titleText,
              onClick: function () { openSessionById(sid); },
            },
              h('span', { className: 'wo-sess-lead' },
                row.pinnedSession ? h('span', { className: 'wo-pin-ind', role: 'img', 'aria-label': t('pinnedSession'), title: t('pinnedSession') }, h(Icon, { name: 'pin', size: 12 })) : null,
                statusInfo ? h(StatusDot, { kind: statusInfo.kind, label: statusInfo.label }) : null
              ),
              h('span', { className: 'wo-title' }, titleText),
              row.archived ? h('span', { className: 'wo-badge' }, t('archivedBadge')) : null
            ),
            h('span', { className: 'wo-row-actions' },
              h('button', {
                type: 'button', className: 'wo-icon-btn wo-sm', title: t('sessionOptions'), 'aria-label': t('sessionOptions'),
                onClick: function (e) {
                  e.stopPropagation();
                  const r = e.currentTarget.getBoundingClientRect();
                  openSessionMenu(row, r.left, r.bottom + 4);
                },
              }, h(Icon, { name: 'more', size: 14 }))
            )
          );
        };

        const renderWorkspaceNode = function (w, section) {
          const id = w.workspaceId;
          const isOpen = expanded.has(id);
          const isEditing = editingWorkspaceId === id;
          const rowDrop = drop && drop.type === 'row' && drop.targetId === id ? drop.pos : null;
          const isDragged = drag && drag.kind === 'workspace' && drag.workspaceId === id;
          const label = workspaceLabel(w, t);
          const main = h('div', {
            className: 'wo-row-main', role: 'button', tabIndex: 0, 'aria-expanded': isOpen, title: w.path || undefined,
            onClick: function () { if (!isEditing) toggleWorkspace(id); },
            onKeyDown: function (e) {
              if (e.target !== e.currentTarget) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isEditing) toggleWorkspace(id);
              }
            },
          },
            h('span', { className: 'wo-row-icon' }, h(Icon, { name: 'folder', size: 16 })),
            section.kind === 'pinned' ? h('span', { className: 'wo-pin-ind', role: 'img', 'aria-label': t('pinnedSection'), title: t('pinnedSection') }, h(Icon, { name: 'pin', size: 12 })) : null,
            h('span', { className: 'wo-title' }, label)
          );
          const actions = h('span', { className: 'wo-row-actions' },
            h('button', {
              type: 'button', className: 'wo-icon-btn wo-sm', title: t('newSession'), 'aria-label': t('newSession'),
              onClick: function (e) { e.stopPropagation(); startSessionIn(id); },
            }, h(Icon, { name: 'newSession', size: 14 })),
            h('button', {
              type: 'button', className: 'wo-icon-btn wo-sm', title: t('more'), 'aria-label': t('more'),
              onClick: function (e) {
                e.stopPropagation();
                const r = e.currentTarget.getBoundingClientRect();
                openWorkspaceMenu(w, r.left, r.bottom + 4);
              },
            }, h(Icon, { name: 'more', size: 14 }))
          );
          const rowEl = h('div', {
            key: 'row',
            className: cls('wo-row', 'wo-workspace-row',
              isOpen && 'wo-row-open',
              rowDrop === 'before' && 'wo-drop-before',
              rowDrop === 'after' && 'wo-drop-after',
              isDragged && 'wo-dragging'
            ),
            'data-workspace-id': id,
            draggable: !isEditing,
            onDragStart: function (e) { if (isEditing) return; startWorkspaceDrag(e, id); },
            onDragEnd: endDrag,
            onDragOver: function (e) { onRowDragOver(e, section.key, id); },
            onDrop: function (e) { onRowDrop(e, section.key, id); },
            onContextMenu: function (e) {
              if (isEditing) return;
              e.preventDefault();
              e.stopPropagation();
              openWorkspaceMenu(w, e.clientX, e.clientY);
            },
          },
            isEditing
              ? h('input', {
                  className: 'wo-inline-input wo-ws-input', value: workspaceDraft, autoFocus: true, maxLength: 200,
                  'aria-label': t('renameWorkspace'),
                  onChange: function (e) { setWorkspaceDraft(e.target.value); },
                  onFocus: selectAllOnFirstFocus,
                  onBlur: function () { commitWorkspaceRename(id); },
                  onKeyDown: function (e) {
                    if (isImeComposing(e)) return;
                    if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
                    else if (e.key === 'Escape') { e.preventDefault(); renameWsCancelRef.current = true; e.currentTarget.blur(); }
                  },
                })
              : h(React.Fragment, null, main, actions)
          );
          const children = [rowEl];
          if (isOpen && !isEditing) {
            const rows = sessionRowsOf(w);
            if (rows.length === 0) {
              children.push(h('div', { key: 'ses-empty', className: 'wo-empty wo-empty-sessions' }, t('noSessions')));
            } else {
              for (const row of rows) children.push(renderSessionRow(row, { indent: true }));
            }
          }
          // sessions are returned as separate nodes so drag indicators on the workspace row stay exact
          return h(React.Fragment, { key: 'ws:' + id }, children);
        };

        const renderSectionHeader = function (section, collapsedNow) {
          const editing = editingCategoryId === section.id;
          const headerChildren = [];
          if (section.kind === 'category' && !editing) {
            headerChildren.push(h('span', {
              key: 'grip', className: 'wo-grip', draggable: true, title: t('dragCategory'), 'aria-hidden': true,
              onDragStart: function (e) { startCategoryDrag(e, section.id); },
              onDragEnd: endDrag,
              onClick: function (e) { e.stopPropagation(); },
            }, h(Icon, { name: 'grip', size: 13 })));
          }
          if (editing) {
            headerChildren.push(h('input', {
              key: 'edit', className: 'wo-inline-input wo-cat-input', value: categoryDraft, autoFocus: true, maxLength: MAX_NAME,
              'aria-label': t('renameCategory'),
              onChange: function (e) { setCategoryDraft(e.target.value); },
              onFocus: selectAllOnFirstFocus,
              onBlur: function () { commitCategoryRename(section.id); },
              onKeyDown: function (e) {
                if (isImeComposing(e)) return;
                if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
                else if (e.key === 'Escape') { e.preventDefault(); renameCancelRef.current = true; e.currentTarget.blur(); }
              },
            }));
          } else {
            headerChildren.push(h('button', {
              key: 'toggle', type: 'button', className: 'wo-section-toggle', 'aria-expanded': !collapsedNow,
              onClick: function () { toggleSection(section.key); },
            },
              h('span', { className: cls('wo-sec-chev', !collapsedNow && 'wo-open') }, h(Icon, { name: 'chevron', size: 12 })),
              h('span', { className: 'wo-section-name' }, section.title),
              h('span', { className: 'wo-count' }, String(section.ids.length))
            ));
          }
          if (section.kind === 'category' && !editing) {
            headerChildren.push(h('span', { key: 'actions', className: 'wo-section-actions' },
              h('button', {
                type: 'button', className: 'wo-icon-btn wo-xs', title: t('categoryOptions'), 'aria-label': t('categoryOptions'),
                onClick: function (e) {
                  e.stopPropagation();
                  const r = e.currentTarget.getBoundingClientRect();
                  openCategoryMenu(section, r.left, r.bottom + 4);
                },
              }, h(Icon, { name: 'more', size: 14 }))
            ));
          }
          return h('div', {
            key: 'h:' + section.key, className: 'wo-section-header',
            onDragOver: function (e) { onSectionHeaderDragOver(e, section); },
            onDrop: function (e) { onSectionHeaderDrop(e, section); },
          }, headerChildren);
        };

        const renderSection = function (section) {
          const collapsedNow = collapsed.has(section.key);
          const isDropInside = drop && drop.type === 'section' && drop.sectionKey === section.key;
          const catBefore = drop && drop.type === 'category' && drop.targetId === section.id && drop.pos === 'before';
          const catAfter = drop && drop.type === 'category' && drop.targetId === section.id && drop.pos === 'after';
          const children = [renderSectionHeader(section, collapsedNow)];
          if (!collapsedNow) {
            if (section.ids.length === 0) {
              children.push(h('div', { key: 'drop-empty', className: 'wo-empty' }, drag && drag.kind === 'workspace' ? t('dropHere') : t('emptyCategory')));
            } else {
              for (const id of section.ids) {
                const w = wsById.get(id);
                if (w) children.push(renderWorkspaceNode(w, section));
              }
            }
          }
          return h('div', {
            key: 'sec:' + section.key,
            className: cls('wo-section', 'wo-kind-' + section.kind, isDropInside && 'wo-drop-inside', catBefore && 'wo-drop-before', catAfter && 'wo-drop-after'),
            'data-wo-section': section.key,
            onDragOver: function (e) { onSectionDragOver(e, section.key); },
            onDrop: function (e) { onSectionDrop(e, section.key); },
          }, children);
        };

        const renderOtherSessions = function () {
          const collapsedNow = collapsed.has(OTHER);
          const header = h('div', { key: 'h:' + OTHER, className: 'wo-section-header' },
            h('button', {
              type: 'button', className: 'wo-section-toggle', 'aria-expanded': !collapsedNow,
              onClick: function () { toggleSection(OTHER); },
            },
              h('span', { className: cls('wo-sec-chev', !collapsedNow && 'wo-open') }, h(Icon, { name: 'chevron', size: 12 })),
              h('span', { className: 'wo-section-name' }, t('otherSessions')),
              h('span', { className: 'wo-count' }, String(otherRows.length))
            )
          );
          const children = [header];
          if (!collapsedNow) for (const row of otherRows) children.push(renderSessionRow(row, { indent: false }));
          return h('div', { key: 'sec:' + OTHER, className: 'wo-section wo-kind-other' }, children);
        };

        const renderAddCategory = function () {
          if (addingCategory) {
            return h('div', { key: 'add-cat', className: 'wo-add-row' },
              h('input', {
                className: 'wo-inline-input wo-cat-input', value: newCategoryName, autoFocus: true, maxLength: MAX_NAME,
                placeholder: t('newCategoryPlaceholder'), 'aria-label': t('categoryNameAria'),
                onChange: function (e) { setNewCategoryName(e.target.value); },
                onFocus: selectAllOnFirstFocus,
                onBlur: commitNewCategory,
                onKeyDown: function (e) {
                  if (isImeComposing(e)) return;
                  if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
                  else if (e.key === 'Escape') { e.preventDefault(); newCategoryCancelRef.current = true; e.currentTarget.blur(); }
                },
              })
            );
          }
          return h('button', {
            key: 'add-cat', type: 'button', className: 'wo-add-category',
            onClick: beginAddCategory,
          }, h(Icon, { name: 'plus', size: 13 }), h('span', null, t('newCategory')));
        };

        const renderList = function () {
          const nodes = [];
          const draggingWs = drag && drag.kind === 'workspace';
          const sections = [];
          const pinnedIds = orderedWorkspaceIds(wsItems, board, PINNED);
          if (pinnedIds.length > 0 || draggingWs) {
            sections.push({ key: PINNED, kind: 'pinned', title: t('pinnedSection'), ids: pinnedIds });
          }
          for (const c of board.categories) {
            sections.push({ key: c.id, kind: 'category', id: c.id, title: c.name, ids: orderedWorkspaceIds(wsItems, board, c.id) });
          }
          if (wsItems.length > 0 || draggingWs) {
            sections.push({ key: UNCATEGORIZED, kind: 'uncategorized', title: t('uncategorized'), ids: orderedWorkspaceIds(wsItems, board, UNCATEGORIZED) });
          }
          if (sections.length === 0) {
            nodes.push(h('div', { key: 'no-ws', className: 'wo-empty' }, t('noWorkspaces')));
          }
          for (const section of sections) nodes.push(renderSection(section));
          if (otherRows.length > 0) nodes.push(renderOtherSessions());
          nodes.push(renderAddCategory());
          return nodes;
        };

        const renderSearchResults = function () {
          const nodes = [];
          if (searchFallback) {
            nodes.push(h('div', { key: 'sr-local', className: 'wo-empty', role: 'status' }, t('searchLocalOnly')));
          }
          if (searchResults === null) {
            if (searching) nodes.push(h('div', { key: 'sr-status', className: 'wo-empty' }, t('searching')));
            return nodes;
          }
          if (searchResults.length === 0) {
            nodes.push(h('div', { key: 'sr-empty', className: 'wo-empty' }, searching ? t('searching') : t('noResults')));
            return nodes;
          }
          searchResults.forEach(function (item, i) {
            const sid = item && item.sessionId;
            if (!sid) return;
            const sum = sessionById[sid];
            const itemTitle = item && typeof item.title === 'string' ? item.title.trim() : '';
            const titleText = itemTitle || (sum ? (sum.blank ? t('untitledSession') : (sum.displayTitle || sum.title)) : '') || t('untitledSession');
            const ws = sessionWorkspaceMap.get(sid);
            const isArchived = archivedSet.has(sid);
            const snippet = item && typeof item.snippet === 'string' ? item.snippet : '';
            const hasHighlights = item && Array.isArray(item.highlights) && item.highlights.length > 0;
            const showSnippet = snippet && (snippet !== titleText || hasHighlights);
            nodes.push(h('div', {
              key: 'sr:' + sid + ':' + i,
              className: cls('wo-search-result', isArchived && 'wo-archived'),
              role: 'button', tabIndex: 0,
              onClick: function () { openSessionById(sid); },
              onKeyDown: function (e) {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSessionById(sid); }
              },
            },
              h('div', { className: 'wo-sr-title' }, titleText),
              ws ? h('div', { className: 'wo-sr-ws' }, workspaceLabel(ws, t)) : null,
              showSnippet ? h('div', { className: 'wo-sr-snippet' }, renderHighlighted(snippet, item && item.highlights)) : null
            ));
          });
          if (searching) nodes.push(h('div', { key: 'sr-more', className: 'wo-empty' }, t('searching')));
          else if (searchTruncated) nodes.push(h('div', { key: 'sr-trunc', className: 'wo-empty' }, t('moreResultsHint')));
          return nodes;
        };

        const renderHeader = function () {
          return h('div', { key: 'header', className: 'wo-header' },
            h('span', { className: 'wo-title' }, t('title')),
            h('button', {
              type: 'button', className: 'wo-icon-btn', title: t('search') + ' (Ctrl+K)', 'aria-label': t('search'), 'aria-keyshortcuts': 'Control+K Meta+K',
              onClick: openSearch,
            }, h(Icon, { name: 'search', size: 15 })),
            h('button', {
              type: 'button', className: 'wo-icon-btn', title: t('addWorkspace') + ' (Ctrl+O)', 'aria-label': t('addWorkspace'), 'aria-keyshortcuts': 'Control+O Meta+O',
              onClick: addWorkspace,
            }, h(Icon, { name: 'plus', size: 15 })),
            h('button', {
              type: 'button', className: 'wo-icon-btn', title: t('newCategory'), 'aria-label': t('newCategory'), disabled: !hydrated,
              onClick: beginAddCategory,
            }, h(Icon, { name: 'folderPlus', size: 15 })),
            h('button', {
              type: 'button', className: 'wo-icon-btn', title: t('more'), 'aria-label': t('more'), disabled: !hydrated,
              onClick: function (e) {
                const r = e.currentTarget.getBoundingClientRect();
                openHeaderMenu(r.left, r.bottom + 4);
              },
            }, h(Icon, { name: 'more', size: 15 }))
          );
        };

        const renderSearchBar = function () {
          return h('div', { key: 'searchbar', className: 'wo-header' },
            h('input', {
              className: 'wo-search', type: 'text', role: 'searchbox', value: query, autoFocus: true,
              placeholder: t('searchPlaceholder'), 'aria-label': t('searchPlaceholder'),
              onChange: function (e) { setQuery(e.target.value); },
              onKeyDown: function (e) {
                if (isImeComposing(e)) return;
                if (e.key === 'Escape') { e.preventDefault(); closeSearch(); }
              },
            }),
            h('button', {
              type: 'button', className: 'wo-link wo-search-archived',
              title: archivedMode === 'show' ? t('hideArchived') : t('showArchived'),
              'aria-label': archivedMode === 'show' ? t('hideArchived') : t('showArchived'),
              'aria-pressed': archivedMode === 'show',
              onClick: function () { setArchivedMode(function (m) { return m === 'show' ? 'default' : 'show'; }); },
            }, t('archivedBadge')),
            h('button', {
              type: 'button', className: 'wo-icon-btn', title: t('closeSearch'), 'aria-label': t('closeSearch'),
              onClick: closeSearch,
            }, h(Icon, { name: 'x', size: 15 }))
          );
        };

        const retrySave = function () {
          boardStore.retrySave();
        };

        const renderRoot = function () {
          const rootClass = cls('wo-root', !wide && 'wo-rail', searchOpen && 'wo-search-open');
          if (!wide) {
            return h('div', { className: rootClass, role: 'group', 'aria-label': t('workspacesAria') },
              h('div', { className: 'wo-header wo-rail' },
                expandSidebar
                  ? h('button', {
                      type: 'button', className: 'wo-icon-btn', title: t('expandSidebar'), 'aria-label': t('expandSidebar'),
                      onClick: function () { try { expandSidebar(); } catch (err) { /* ignore */ } },
                    }, h(Icon, { name: 'folder', size: 18 }))
                  : null,
                h('button', {
                  type: 'button', className: 'wo-icon-btn', title: t('search') + ' (Ctrl+K)', 'aria-label': t('search'), 'aria-keyshortcuts': 'Control+K Meta+K',
                  onClick: function () { try { if (expandSidebar) expandSidebar(); } catch (err) { /* ignore */ } openSearch(); },
                }, h(Icon, { name: 'search', size: 17 })),
                h('button', {
                  type: 'button', className: 'wo-icon-btn', title: t('addWorkspace') + ' (Ctrl+O)', 'aria-label': t('addWorkspace'), 'aria-keyshortcuts': 'Control+O Meta+O',
                  onClick: addWorkspace,
                }, h(Icon, { name: 'plus', size: 18 }))
              )
            );
          }
          const children = [];
          children.push(searchOpen ? renderSearchBar() : renderHeader());
          if (loadError) {
            children.push(h('div', { key: 'load-error', className: 'wo-banner', role: 'alert' },
              h('span', { className: 'wo-banner-text' }, t('loadError')),
              h('button', {
                type: 'button', className: 'wo-link',
                onClick: function () { boardStore.retryLoad(); },
              }, t('retry'))
            ));
          }
          if (saveError) {
            children.push(h('div', { key: 'save-error', className: 'wo-banner', role: 'alert' },
              h('span', { className: 'wo-banner-text' }, t('saveError')),
              h('button', { type: 'button', className: 'wo-link', onClick: retrySave }, t('retry'))
            ));
          }
          if (!hydrated) {
            if (!loadError) children.push(h('div', { key: 'loading', className: 'wo-loading' }, t('loading')));
          } else if (searchOpen && query.trim() !== '') {
            children.push(h('div', { key: 'search-results', className: 'wo-list wo-search-list', 'aria-label': t('searchResultsAria') }, renderSearchResults()));
          } else {
            children.push(h('div', { key: 'list', className: 'wo-list' }, renderList()));
          }
          return h('div', { className: rootClass, role: 'group', 'aria-label': t('workspacesAria') }, children);
        };

        const portals = [];
        if (menu) {
          portals.push(h(WoMenu, {
            key: 'menu:' + menu.seq, x: menu.x, y: menu.y, items: menu.items, onClose: closeMenu,
          }));
        }
        if (dialog) {
          const d = dialog;
          portals.push(h(WoDialog, {
            key: 'dialog', title: d.title, message: d.message, confirmLabel: d.confirmLabel, cancelLabel: d.cancelLabel,
            danger: d.danger === true,
            onCancel: cancelDialog,
            onConfirm: function () {
              cancelDialog();
              try { if (typeof d.onConfirm === 'function') d.onConfirm(); }
              catch (err) { /* ignore */ }
            },
          }));
        }
        if (toast) {
          portals.push(ReactDOM.createPortal(h('div', {
            key: 'toast:' + toast.id,
            className: cls('wo-toast', toast.kind === 'error' && 'wo-toast-error'),
            role: toast.kind === 'error' ? 'alert' : 'status',
          }, toast.message), document.body));
        }
        return h(React.Fragment, null, renderRoot(), portals);
      };
    }

    function SettingsIcon(props) {
      return h(Icon, { name: 'folder', size: typeof props.size === 'number' ? props.size : 18 });
    }

    function createSettingsSection(ctx, boardStore) {
      const services = { workspaces: ctx.workspaces, sessions: ctx.sessions };

      return function WorkspaceOrganizerSettings(props) {
        const t = typeof props.t === 'function' ? props.t : ctx.locale.bind(NS);

        const wsList = services.workspaces.list;
        const subscribeWs = useCallback(function (listener) { return wsList.subscribe(listener); }, [wsList]);
        const getWs = useCallback(function () { return wsList.getSnapshot(); }, [wsList]);
        const wsRaw = useSyncExternalStore(subscribeWs, getWs, getWs);
        const wsSnapshot = wsRaw || EMPTY_WS;
        const wsItems = wsSnapshot.items || [];
        const wsById = useMemo(function () {
          const m = {};
          for (const w of wsItems) m[w.workspaceId] = w;
          return m;
        }, [wsItems]);

        const slList = services.sessions.list;
        const subscribeSl = useCallback(function (listener) { return slList.subscribe(listener); }, [slList]);
        const getSl = useCallback(function () { return slList.getSnapshot(); }, [slList]);
        const slRaw = useSyncExternalStore(subscribeSl, getSl, getSl);
        const slSnapshot = slRaw || EMPTY_SESSIONS;
        const sessionIds = slSnapshot.ids || [];
        const archivedSet = useMemo(function () { return new Set(wsSnapshot.archivedSessionIds || []); }, [wsSnapshot]);

        const subscribeStore = useCallback(function (listener) { return boardStore.subscribe(listener); }, []);
        const getStore = useCallback(function () { return boardStore.getSnapshot(); }, []);
        const storeState = useSyncExternalStore(subscribeStore, getStore, getStore);
        const board = storeState.board;
        const hydrated = storeState.hydrated;
        const loadError = storeState.loadError;
        const saveError = storeState.saveError;
        const mutate = boardStore.mutate;
        const statusHook = props.useSessionStatus;
        const statusMap = typeof statusHook === 'function' ? statusHook(function (s) { return s; }) : null;

        const newNameState = useState('');
        const newName = newNameState[0];
        const setNewName = newNameState[1];
        const nameErrorState = useState('');
        const nameError = nameErrorState[0];
        const setNameError = nameErrorState[1];
        const editingIdState = useState(null);
        const editingId = editingIdState[0];
        const setEditingId = editingIdState[1];
        const editDraftState = useState('');
        const editDraft = editDraftState[0];
        const setEditDraft = editDraftState[1];
        const editErrorState = useState('');
        const editError = editErrorState[0];
        const setEditError = editErrorState[1];
        const dialogState = useState(null);
        const dialog = dialogState[0];
        const setDialog = dialogState[1];
        const feedbackState = useState(null);
        const feedback = feedbackState[0];
        const setFeedback = feedbackState[1];

        useEffect(function () {
          if (!feedback) return undefined;
          const id = setTimeout(function () { setFeedback(null); }, 4000);
          return function () { clearTimeout(id); };
        }, [feedback]);

        const validateCategoryName = function (input, excludeId) {
          const raw = Array.from(String(input || '').trim()).slice(0, MAX_NAME).join('').trim();
          if (!raw) return { ok: false, error: t('categoryNameRequired') };
          const lower = raw.toLowerCase();
          if (reservedSectionNameSet(t).has(lower)) return { ok: false, error: t('reservedCategoryName', { name: raw }) };
          const current = boardStore.boardRef.current;
          if (current.categories.some(function (c) { return c.id !== excludeId && c.name.toLowerCase() === lower; })) {
            return { ok: false, error: t('duplicateCategoryName') };
          }
          return { ok: true, name: raw };
        };

        const submitNewCategory = function (e) {
          if (e && typeof e.preventDefault === 'function') e.preventDefault();
          const checked = validateCategoryName(newName, null);
          if (!checked.ok) { setNameError(checked.error); return; }
          const cat = { id: newId('c'), name: checked.name };
          mutate(function (prev) {
            return Object.assign({}, prev, { categories: prev.categories.concat([cat]) });
          });
          setNewName('');
          setNameError('');
          setFeedback({ kind: 'ok', text: t('categoryCreated', { name: cat.name }) });
        };

        const beginCategoryRename = function (cat) {
          setEditingId(cat.id);
          setEditDraft(cat.name);
          setEditError('');
          setFeedback(null);
        };

        const cancelCategoryRename = function () {
          setEditingId(null);
          setEditDraft('');
          setEditError('');
        };

        const commitCategoryRename = function (cat) {
          const checked = validateCategoryName(editDraft, cat.id);
          if (!checked.ok) { setEditError(checked.error); return; }
          const current = boardStore.boardRef.current;
          if (!current.categories.some(function (c) { return c.id === cat.id; })) { cancelCategoryRename(); return; }
          if (checked.name !== cat.name) {
            mutate(function (prev) {
              return Object.assign({}, prev, {
                categories: prev.categories.map(function (c) { return c.id === cat.id ? { id: c.id, name: checked.name } : c; }),
              });
            });
            setFeedback({ kind: 'ok', text: t('categoryRenamed', { name: checked.name }) });
          }
          cancelCategoryRename();
        };

        const moveCategory = function (catId, delta) {
          let moved = false;
          mutate(function (prev) {
            const idx = prev.categories.findIndex(function (c) { return c.id === catId; });
            const ni = idx + delta;
            if (idx < 0 || ni < 0 || ni >= prev.categories.length) return prev;
            const categories = prev.categories.slice();
            const tmp = categories[idx];
            categories[idx] = categories[ni];
            categories[ni] = tmp;
            moved = true;
            return Object.assign({}, prev, { categories: categories });
          });
          if (moved) setFeedback({ kind: 'ok', text: t('categoryMoved') });
        };

        const askDeleteCategory = function (cat) {
          setDialog({ kind: 'delete-category', categoryId: cat.id, categoryName: cat.name });
        };

        const confirmDeleteCategory = function (categoryId, categoryName) {
          mutate(function (prev) {
            const cat = prev.categories.find(function (c) { return c.id === categoryId; });
            if (!cat) return prev;
            const idsInCat = orderedWorkspaceIds(wsItems, prev, categoryId);
            const assignments = {};
            for (const wid of Object.keys(prev.assignments)) {
              if (prev.assignments[wid] !== categoryId) assignments[wid] = prev.assignments[wid];
            }
            const order = {};
            for (const key of Object.keys(prev.order)) {
              if (key !== categoryId) order[key] = prev.order[key];
            }
            const existing = (order[UNCATEGORIZED] || []).filter(function (id) { return idsInCat.indexOf(id) < 0; });
            order[UNCATEGORIZED] = existing.concat(idsInCat);
            return Object.assign({}, prev, {
              categories: prev.categories.filter(function (c) { return c.id !== categoryId; }),
              assignments: assignments,
              order: order,
              collapsedSections: (prev.collapsedSections || []).filter(function (key) { return key !== categoryId; }),
            });
          });
          setFeedback({ kind: 'ok', text: t('categoryDeleted', { name: categoryName }) });
        };

        const assignCategory = function (workspaceId, value) {
          const w = wsById[workspaceId];
          if (!w) return;
          const name = workspaceLabel(w, t);
          const target = value || UNCATEGORIZED;
          if (value && !boardStore.boardRef.current.categories.some(function (c) { return c.id === value; })) return;
          let changed = false;
          let wasPinned = false;
          mutate(function (prev) {
            const next = computeMoved(prev, wsItems, workspaceId, target, null, null, true);
            if (next === prev) return prev;
            wasPinned = prev.pinnedWorkspaceIds.indexOf(workspaceId) >= 0;
            changed = true;
            return next;
          });
          if (changed) {
            const cat = value
              ? boardStore.boardRef.current.categories.find(function (c) { return c.id === value; })
              : null;
            const section = cat ? cat.name : t('uncategorized');
            setFeedback({
              kind: 'ok',
              text: wasPinned
                ? t('workspaceAssignedUnpinned', { name: name, section: section })
                : t('workspaceAssigned', { name: name, section: section }),
            });
          }
        };

        const togglePin = function (workspaceId) {
          const w = wsById[workspaceId];
          if (!w) return;
          const name = workspaceLabel(w, t);
          let nowPinned = false;
          let changed = false;
          mutate(function (prev) {
            const pinned = prev.pinnedWorkspaceIds.indexOf(workspaceId) >= 0;
            const pinnedWorkspaceIds = pinned
              ? prev.pinnedWorkspaceIds.filter(function (id) { return id !== workspaceId; })
              : [workspaceId].concat(prev.pinnedWorkspaceIds.filter(function (id) { return id !== workspaceId; }));
            nowPinned = !pinned;
            changed = true;
            return Object.assign({}, prev, { pinnedWorkspaceIds: pinnedWorkspaceIds });
          });
          if (changed) {
            setFeedback({ kind: 'ok', text: nowPinned ? t('workspacePinned', { name: name }) : t('workspaceUnpinned', { name: name }) });
          }
        };

        const pinnedIds = orderedWorkspaceIds(wsItems, board, PINNED);
        const uncategorizedIds = orderedWorkspaceIds(wsItems, board, UNCATEGORIZED);
        const buckets = [];
        if (pinnedIds.length > 0) buckets.push({ key: PINNED, name: t('pinnedSection'), ids: pinnedIds });
        for (const cat of board.categories) buckets.push({ key: cat.id, name: cat.name, ids: orderedWorkspaceIds(wsItems, board, cat.id) });
        buckets.push({ key: UNCATEGORIZED, name: t('uncategorized'), ids: uncategorizedIds });
        const total = wsItems.length;

        const statusCounts = { working: 0, approval: 0, done: 0, failed: 0 };
        let statusTotal = 0;
        if (statusMap && typeof statusMap.get === 'function') {
          for (const sid of sessionIds) {
            const sum = slSnapshot.byId && slSnapshot.byId[sid];
            if (!sum || sum.origin === 'subagent' || sum.origin === 'side') continue;
            if (archivedSet.has(sid)) continue;
            const info = describeSessionStatus(statusMap.get(sid), sum, runningChildCount(slSnapshot, sid, statusMap), t);
            if (!info) continue;
            statusCounts[info.kind] += 1;
            statusTotal += 1;
          }
        }
        const statusItems = [
          { kind: 'working', label: t('running'), count: statusCounts.working },
          { kind: 'approval', label: t('statusApproval'), count: statusCounts.approval },
          { kind: 'done', label: t('statusDone'), count: statusCounts.done },
          { kind: 'failed', label: t('statusFailed'), count: statusCounts.failed },
        ];

        const children = [];
        children.push(h('div', { key: 'head', className: 'wo-set-head' },
          h('h2', { className: 'wo-set-heading' }, t('settingsTitle')),
          h('p', { className: 'wo-set-desc' }, t('settingsDesc'))
        ));
        if (loadError) {
          children.push(h('div', { key: 'load-error', className: 'wo-set-banner', role: 'alert' },
            h('span', null, t('loadError')),
            h('button', { type: 'button', className: 'wo-set-link', onClick: function () { boardStore.retryLoad(); } }, t('retry'))
          ));
        }
        if (saveError) {
          children.push(h('div', { key: 'save-error', className: 'wo-set-banner', role: 'alert' },
            h('span', null, t('saveError')),
            h('button', { type: 'button', className: 'wo-set-link', onClick: function () { boardStore.retrySave(); } }, t('retry'))
          ));
        }

        if (!hydrated) {
          if (!loadError) children.push(h('div', { key: 'loading', className: 'wo-set-muted' }, t('loading')));
        } else {
          const statCard = function (label, value) {
            return h('div', { key: 'stat-' + label, className: 'wo-set-stat' },
              h('span', { className: 'wo-set-stat-value' }, String(value)),
              h('span', { className: 'wo-set-stat-label' }, label));
          };
          const overviewChildren = [
            h('h3', { key: 'title', className: 'wo-set-subtitle' }, t('overviewTitle')),
            h('p', { key: 'hint', className: 'wo-set-note' }, t('overviewHint')),
            h('div', { key: 'stats', className: 'wo-set-stats' },
              statCard(t('statWorkspaces'), total),
              statCard(t('statCategories'), board.categories.length),
              statCard(t('statPinned'), pinnedIds.length),
              statCard(t('statUncategorized'), uncategorizedIds.length)
            ),
            h('div', { key: 'dist', className: 'wo-set-card' },
              h('div', { className: 'wo-set-card-title' }, t('distributionTitle')),
              total === 0
                ? h('div', { className: 'wo-set-muted' }, t('noWorkspaces'))
                : h('div', { className: 'wo-set-bars' }, buckets.map(function (b) {
                    const pct = total > 0 ? Math.round((b.ids.length / total) * 100) : 0;
                    return h('div', { key: 'bar-' + b.key, className: 'wo-set-bar-row' },
                      h('span', { className: 'wo-set-bar-name' }, b.name),
                      h('span', {
                        className: 'wo-set-bar-track', role: 'progressbar', 'aria-label': b.name,
                        'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': b.ids.length,
                      }, h('span', { className: 'wo-set-bar-fill', style: { width: pct + '%' } })),
                      h('span', { className: 'wo-set-bar-count' }, String(b.ids.length)));
                  }))
            ),
          ];
          if (statusMap) {
            overviewChildren.push(h('div', { key: 'status', className: 'wo-set-card' },
              h('div', { className: 'wo-set-card-title' }, t('sessionStatusTitle')),
              statusTotal === 0
                ? h('div', { className: 'wo-set-muted' }, t('noStatusSessions'))
                : h('div', { className: 'wo-set-status' },
                    h('div', { className: 'wo-set-dot-row' }, statusItems.map(function (item) {
                      return h('span', { key: item.kind, className: 'wo-set-dot-item' },
                        h(StatusDot, { kind: item.kind, label: item.label }),
                        h('span', null, item.label + ' · ' + item.count));
                    })),
                    h('div', { className: 'wo-set-muted' }, t('statusLegend')))
            ));
          }
          const nonEmpty = buckets.filter(function (b) { return b.ids.length > 0; });
          overviewChildren.push(h('div', { key: 'list', className: 'wo-set-card' },
            h('div', { className: 'wo-set-card-title' }, t('workspacesTitle')),
            h('p', { className: 'wo-set-note' }, t('workspacesHint')),
            nonEmpty.length === 0
              ? h('div', { className: 'wo-set-muted' }, t('noWorkspaces'))
              : h('div', { className: 'wo-set-groups' }, nonEmpty.map(function (b) {
                  return h('div', { key: 'grp-' + b.key, className: 'wo-set-group' },
                    h('div', { className: 'wo-set-group-title' }, b.name + ' · ' + b.ids.length),
                    h('div', { className: 'wo-set-ws-list' }, b.ids.map(function (id) {
                      const w = wsById[id] || { workspaceId: id };
                      return h('div', { key: 'w-' + id, className: 'wo-set-ws' },
                        h('span', { className: 'wo-set-ws-icon' }, h(Icon, { name: 'folder', size: 15 })),
                        h('span', { className: 'wo-set-ws-copy' },
                          h('span', { className: 'wo-set-ws-name' }, workspaceLabel(w, t)),
                          w.path ? h('span', { className: 'wo-set-ws-path', title: w.path }, w.path) : null));
                    })));
                }))
          ));
          children.push(h('section', { key: 'overview', className: 'wo-set-block', 'aria-label': t('overviewTitle') }, overviewChildren));

          /* ---- category editor ---- */
          const categoryChildren = [
            h('div', { key: 'title', className: 'wo-set-card-title' }, t('categoriesTitle')),
            h('form', { key: 'form', className: 'wo-set-form', onSubmit: submitNewCategory },
              h('input', {
                type: 'text', className: 'wo-set-input', value: newName, maxLength: MAX_NAME,
                placeholder: t('newCategoryPlaceholder'), 'aria-label': t('newCategoryPlaceholder'),
                'aria-invalid': nameError ? 'true' : undefined,
                onChange: function (e) { setNewName(e.target.value); if (nameError) setNameError(''); },
              }),
              h('button', { type: 'submit', className: 'wo-set-btn wo-set-primary' }, t('newCategory'))
            ),
          ];
          if (nameError) categoryChildren.push(h('div', { key: 'name-error', className: 'wo-set-error', role: 'alert' }, nameError));
          if (board.categories.length === 0) {
            categoryChildren.push(h('div', { key: 'empty', className: 'wo-set-muted' }, t('noCategories')));
          } else {
            categoryChildren.push(h('div', { key: 'list' }, board.categories.map(function (cat, idx) {
              const isEditing = editingId === cat.id;
              const count = orderedWorkspaceIds(wsItems, board, cat.id).length;
              const rowChildren = [];
              rowChildren.push(h('span', { key: 'idx', className: 'wo-set-index' }, String(idx + 1)));
              if (isEditing) {
                rowChildren.push(h('input', {
                  key: 'input', type: 'text', className: 'wo-set-input', value: editDraft, maxLength: MAX_NAME, autoFocus: true,
                  'aria-label': t('categoryNameAria'), 'aria-invalid': editError ? 'true' : undefined,
                  onChange: function (e) { setEditDraft(e.target.value); if (editError) setEditError(''); },
                  onKeyDown: function (e) {
                    if (isImeComposing(e)) return;
                    if (e.key === 'Enter') { e.preventDefault(); commitCategoryRename(cat); }
                    else if (e.key === 'Escape') { e.preventDefault(); cancelCategoryRename(); }
                  },
                }));
                rowChildren.push(h('button', { key: 'save', type: 'button', className: 'wo-set-btn wo-set-primary', onClick: function () { commitCategoryRename(cat); } }, t('save')));
                rowChildren.push(h('button', { key: 'cancel', type: 'button', className: 'wo-set-btn', onClick: cancelCategoryRename }, t('cancel')));
              } else {
                rowChildren.push(h('span', { key: 'name', className: 'wo-set-row-name' }, cat.name));
                rowChildren.push(h('span', { key: 'count', className: 'wo-set-count' }, String(count)));
                rowChildren.push(h('span', { key: 'actions', className: 'wo-set-row-actions' },
                  h('button', { type: 'button', className: 'wo-set-icon-btn', disabled: idx === 0, 'aria-label': t('moveUp'), title: t('moveUp'), onClick: function () { moveCategory(cat.id, -1); } }, h(Icon, { name: 'arrowUp', size: 15 })),
                  h('button', { type: 'button', className: 'wo-set-icon-btn', disabled: idx === board.categories.length - 1, 'aria-label': t('moveDown'), title: t('moveDown'), onClick: function () { moveCategory(cat.id, 1); } }, h(Icon, { name: 'arrowDown', size: 15 })),
                  h('button', { type: 'button', className: 'wo-set-icon-btn', 'aria-label': t('renameCategory'), title: t('renameCategory'), onClick: function () { beginCategoryRename(cat); } }, h(Icon, { name: 'edit', size: 15 })),
                  h('button', { type: 'button', className: 'wo-set-icon-btn wo-set-danger', 'aria-label': t('deleteCategory'), title: t('deleteCategory'), onClick: function () { askDeleteCategory(cat); } }, h(Icon, { name: 'trash', size: 15 }))
                ));
              }
              return h('div', { key: cat.id, className: 'wo-set-row-wrap' },
                h('div', { className: 'wo-set-row' }, rowChildren),
                isEditing && editError ? h('div', { className: 'wo-set-error', role: 'alert' }, editError) : null);
            })));
          }

          /* ---- assignment + pinning ---- */
          const assignChildren = [
            h('div', { key: 'title', className: 'wo-set-card-title' }, t('assignTitle')),
            h('p', { key: 'hint', className: 'wo-set-note' }, t('assignHint')),
          ];
          if (wsItems.length === 0) {
            assignChildren.push(h('div', { key: 'empty', className: 'wo-set-muted' }, t('noWorkspaces')));
          } else {
            assignChildren.push(h('div', { key: 'rows', className: 'wo-set-ws-list' }, wsItems.map(function (w) {
              const wid = w.workspaceId;
              const name = workspaceLabel(w, t);
              const a = board.assignments[wid];
              const current = a && board.categories.some(function (c) { return c.id === a; }) ? a : '';
              const pinned = board.pinnedWorkspaceIds.indexOf(wid) >= 0;
              return h('div', { key: wid, className: 'wo-set-ws-row' },
                h('span', { className: 'wo-set-ws-copy' },
                  h('span', { className: 'wo-set-ws' },
                    h('span', { className: 'wo-set-ws-icon' }, h(Icon, { name: 'folder', size: 15 })),
                    h('span', { className: 'wo-set-ws-name' }, name),
                    pinned ? h('span', { className: 'wo-set-pill' }, h(Icon, { name: 'pin', size: 11 }), t('pinnedSection')) : null),
                  w.path ? h('span', { className: 'wo-set-ws-path', title: w.path }, w.path) : null),
                h('select', {
                  className: 'wo-set-select', value: current,
                  'aria-label': t('assignSelectAria', { name: name }),
                  onChange: function (e) { assignCategory(wid, e.target.value); },
                },
                  h('option', { value: '' }, t('uncategorized')),
                  board.categories.map(function (c) { return h('option', { key: c.id, value: c.id }, c.name); })
                ),
                h('button', {
                  type: 'button', className: 'wo-set-btn',
                  'aria-pressed': pinned ? 'true' : 'false',
                  title: pinned ? t('unpinWorkspace') : t('pinWorkspace'),
                  onClick: function () { togglePin(wid); },
                }, h(Icon, { name: 'pin', size: 14 }), pinned ? t('unpinWorkspace') : t('pinWorkspace'))
              );
            })));
          }
          children.push(h('section', { key: 'edit', className: 'wo-set-block', 'aria-label': t('editTitle') }, [
            h('h3', { key: 'title', className: 'wo-set-subtitle' }, t('editTitle')),
            h('p', { key: 'hint', className: 'wo-set-note' }, t('editHint')),
            h('div', { key: 'cats', className: 'wo-set-card' }, categoryChildren),
            h('div', { key: 'assign', className: 'wo-set-card' }, assignChildren),
          ]));
          if (feedback) {
            children.push(h('div', {
              key: 'feedback',
              className: feedback.kind === 'error' ? 'wo-set-error' : 'wo-set-ok',
              role: feedback.kind === 'error' ? 'alert' : 'status',
            }, feedback.text));
          }
        }

        if (dialog) {
          children.push(h(WoDialog, {
            key: 'dialog',
            title: t('deleteCategoryTitle', { name: dialog.categoryName }),
            message: t('deleteCategoryMessage'),
            confirmLabel: t('delete'),
            cancelLabel: t('cancel'),
            danger: true,
            onCancel: function () { setDialog(null); },
            onConfirm: function () {
              const d = dialog;
              setDialog(null);
              confirmDeleteCategory(d.categoryId, d.categoryName);
            },
          }));
        }
        return h('section', { className: 'wo-settings', 'aria-label': t('settingsNav') }, children);
      };
    }

    function apply(ctx) {
      ctx.effect(function () { return ctx.locale.register(NS, { zh: zh, en: en }); });
      ctx.effect(function () {
        if (typeof document === 'undefined') return undefined;
        // A fresh node per apply() run: an old instance's disposer only ever
        // removes the node it created, so a reloaded plugin can never strip the
        // styles of the new instance.
        const stale = document.querySelectorAll('style#' + STYLE_ID);
        for (const node of stale) { if (node && node.parentNode) node.parentNode.removeChild(node); }
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = CSS;
        document.head.appendChild(style);
        return function () {
          if (style && style.parentNode) style.parentNode.removeChild(style);
        };
      });
      const boardStore = createBoardStore({ workspaces: ctx.workspaces, sessions: ctx.sessions });
      ctx.effect(function () { return boardStore.start(); });
      const Organizer = createOrganizer(ctx, boardStore);
      const SettingsSection = createSettingsSection(ctx, boardStore);
      ctx.slots.inject('sidebar.workspaces', function () {
        return ctx.slots.register({ name: 'sidebar.workspaces', priority: -1, locale: NS }, Organizer);
      });
      ctx.slots.inject('settings.section', function () {
        return ctx.slots.register({
          name: 'settings.section', id: 'workspace-organizer', order: 30,
          label: function () { return ctx.locale.bind(NS)('settingsNav'); },
          locale: NS,
        }, SettingsSection);
      });
      ctx.slots.inject('settings.section.icon', function () {
        return ctx.slots.register({ name: 'settings.section.icon', id: 'workspace-organizer' }, SettingsIcon);
      });
    }

    return { inject: ['slots', 'locale', 'sessions', 'workspaces', 'uiWorkspace'], apply: apply };
  },
});
