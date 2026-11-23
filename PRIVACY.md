# Privacy Policy — ThreadDock

**Last updated:** November 22, 2026  
**Developer:** Juan Camilo Arias Perdomo  
**Contact:** `ariasjuancamilo02@gmail.com`

## 1. Zero Data Collection & Zero External Servers
ThreadDock runs **100% locally inside your Chrome browser**. We do **not** operate backend servers, analytics, telemetry, crash trackers, or third-party scripts. We never sell, share, transmit, or inspect your conversations or prompts.

## 2. What Data Is Stored Locally
When you choose to save a conversation, create a folder, star a turn, or adjust language/export preferences, ThreadDock saves that data exclusively inside your own Chrome browser profile using Chrome's `chrome.storage.local` API:
- Saved conversation URLs, titles, notes, and turn counts
- User-created folder names and colors
- Starred turn keys per conversation URL
- Language (`EN`/`ES`) and Markdown export preferences

You can export a full JSON backup or delete individual folders/threads at any time, or wipe all local extension storage by removing the extension from Chrome.

## 3. Permissions Justification
- **`sidePanel`**: Renders ThreadDock's native Chrome Side Panel without injecting overlays or breaking AI web interfaces.
- **`storage`**: Persists your local folders, starred turns, notes, and export settings on your device.
- **`scripting`**: Ensures content script attachment on open ChatGPT, Gemini, or Claude tabs without forcing a manual reload right after installation.
- **Host access (`chatgpt.com`, `chat.openai.com`, `gemini.google.com`, `claude.ai`)**: Strictly limited to reading the active conversation's DOM structure when generating your live Table of Contents and clean Markdown/PDF exports. ThreadDock never reads or runs on any other website.

## 4. Exported Files & Clipboard
Copy, Markdown `.md` download, JSON backup export, and PDF print actions are processed strictly on your device and triggered only when you click the corresponding button.
