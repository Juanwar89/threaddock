# Changelog

## [1.0.1] - 2026-12-03

### Fixed
- **Active Chat DOM Isolation (ChatGPT React `<Activity>` cache):** Ignored hidden off-screen conversation containers (`display: none`, `[hidden]`, `inert`, `aria-hidden="true"`, `content-visibility: hidden`) so switching between chats never mixes headings or turns from previously opened threads.
- **SPA Route-Switch Race Protection:** Added per-conversation `WeakMap` DOM ownership tracking and geometric pruning so `history.pushState` transitions and message edits/branches never leave stale or disconnected turns in the live Table of Contents.
- **Deterministic Multi-Click TOC Scrolling:** Replaced stall-prone long smooth scrolls with a 2-stage scroll engine (`lead-in + smooth landing` with `76px` sticky-header clearance), `190ms` / `460ms` arrival verification guards, `display: contents` box unwrapping, and live heading re-resolution after React markdown re-renders.
- **Side Panel Click & Tab Sync Reliability:** Prevented `TD_OUTLINE_UPDATED` re-renders during `pointerdown` so rapid TOC clicks are never dropped, filtered out inactive background tab updates in the MV3 service worker, and added automatic content-script reconnection on jump.

### Added
- **Headless Chromium E2E & Stress Test Suite (`tests/test_threaddock_e2e_dom.py`):** Automated real-browser tests covering hidden cached chats, SPA `pushState` races, rapid consecutive TOC jumps across 12-turn threads, full React DOM node replacement, and Side Panel `pointerdown` race handling.

## [1.0.0] - 2026-11-23

- Initial Chrome Web Store release of **ThreadDock** (Live Table of Contents, Local Folders & Search, 1-Click Markdown / Obsidian / Print-PDF Export for ChatGPT, Google Gemini, and Claude; EN/ES UI; 100% local MV3 architecture).
