# ThreadDock — AI Chat Folders, TOC & Export

Navigate long **ChatGPT**, **Gemini**, and **Claude** conversations effortlessly from Chrome's native **Side Panel** — without injecting clutter into native AI sidebars.

## Features
- **Live Table of Contents (Outline):** Automatically maps every prompt turn (`#1`, `#2`, ...) and nested assistant headings (`h1`–`h4`) with 1-click smooth jump, scroll highlight, live search, star bookmarking, and code-turn filtering.
- **100% Local Folders & Notes:** Organize conversations across ChatGPT, Gemini, and Claude into custom color-coded folders with quick notes and instant search — accessible from any browser tab, with JSON Backup & Restore.
- **Clean Markdown & PDF Export:** Convert full threads or starred turns only into Obsidian/Notion-ready Markdown (with YAML frontmatter, GFM tables, fenced code blocks, and LaTeX preservation), download `.md`, or open a clean print-to-PDF layout.
- **Bilingual UI:** Switch cleanly between English (`EN`) and Spanish (`ES`) in 1 click.
- **Keyboard Shortcut:** Press `Alt + Shift + D` to toggle the Side Panel instantly.

## Supported Platforms
- `https://chatgpt.com/*` & `https://chat.openai.com/*`
- `https://gemini.google.com/*`
- `https://claude.ai/*`

## Privacy First
- **Zero servers, zero API keys, zero tracking.** All folders, starred turns, and exports run locally inside Chrome via `chrome.storage.local`. Read [PRIVACY.md](PRIVACY.md).

## Load Unpacked Locally
1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select the `threaddock/extension` folder.

## Offline Sandbox Verification
Open `threaddock/sandbox/index.html` in Chrome to verify the production DOM adapters and Markdown exporter against simulated ChatGPT, Gemini, and Claude threads.

## Support
If ThreadDock saves you time, you can support future updates on [Ko-fi](https://ko-fi.com/juanwar89).
