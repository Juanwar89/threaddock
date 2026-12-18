# ThreadDock — Live TOC, Unified Folders & Obsidian Export for ChatGPT, Claude & Gemini

[![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Install%20Free-0b57d0?logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/ijadecjdcmebdbnaibehngkkmonmhfag)
[![Cloud QA](https://github.com/Juanwar89/threaddock/actions/workflows/cloud_workers.yml/badge.svg)](https://github.com/Juanwar89/threaddock/actions/workflows/cloud_workers.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Website](https://img.shields.io/badge/Website-Live%20Overview-15803d)](https://juanwar89.github.io/threaddock/)

**Stop losing verified answers inside 60-turn AI threads — and stop syncing your private ChatGPT, Claude, and Gemini history to third-party cloud databases.**

**ThreadDock** lives inside Chrome's native **Side Panel** (`Alt + Shift + D`): jump to any prompt turn (`#1`–`#50+`) or assistant heading (`H1`–`H4`) in 1 click, group **ChatGPT + Claude + Google Gemini** threads together into color-coded local folders, bookmark (`★`) only the answers that worked, and export straight to **Obsidian / Notion Markdown** (YAML frontmatter + fenced code + GFM tables + LaTeX) or clean PDF.

- **1-Click Install (Approved on Chrome Web Store):** https://chromewebstore.google.com/detail/ijadecjdcmebdbnaibehngkkmonmhfag
- **Website & Obsidian Export Guide:** https://juanwar89.github.io/threaddock/

![ThreadDock 4-Stage Side Panel Demo](store_assets/demo_threaddock_live.gif)

---

## Why ThreadDock Instead of Typical "AI Folder" Extensions?

| Feature | Default AI Sidebars | Typical Cloud Extensions | **ThreadDock (MV3 Side Panel)** |
| :--- | :--- | :--- | :--- |
| **Data storage** | Locked per vendor | Synced to external 3rd-party DBs | **100% local (`chrome.storage.local`)** |
| **Cross-AI folders** | Separate silos | Usually ChatGPT-only | **ChatGPT + Claude + Gemini in one folder** |
| **Long-thread navigation** | Endless manual scroll | Fragile injected DOM buttons | **Live TOC + code filter + smooth jump** |
| **Obsidian / PKM export** | Raw copy-paste | Often behind monthly paywalls | **Free YAML + LaTeX + ★ Starred-only `.md` & PDF** |

---

## Core Capabilities
- **Live Table of Contents (Outline):** Maps every prompt turn and nested assistant heading (`h1`–`h4`) with 1-click smooth jump, active scroll tracking, live search, star bookmarking, and code-turn filtering.
- **Unified Local Folders & Notes:** Organize conversations across `chatgpt.com`, `claude.ai`, and `gemini.google.com` into color-coded project folders with quick notes and 1-click JSON Backup & Restore.
- **Obsidian-Ready Markdown & Clean PDF Export:** Export full conversations or **★ Starred turns only** with clean YAML frontmatter, GFM tables, language-tagged code blocks, and LaTeX math preserved.
- **Bilingual EN / ES Interface:** Instant toggle between English and Spanish.

---

## Sample Obsidian Markdown Output (`.md`)

Drop exported `.md` files directly into any folder inside your Obsidian vault (`Vault/AI-Notes/`):

````markdown
---
title: "PostgreSQL Multi-Tenant Row-Level Security"
source: "https://claude.ai/chat/..."
platform: "claude"
exported_at: "2026-12-18"
tags:
  - ai-thread
  - claude
---

## Turn #6 — PgBouncer Transaction Pooling

Expected latency bound:

$$\Delta t \le \frac{Q}{R}$$

```sql
BEGIN;
SET LOCAL app.current_tenant = 'tenant_42';
SELECT id, total FROM invoices WHERE status = 'overdue';
COMMIT;
```
````

---

## Privacy Architecture
- **Zero servers, zero accounts, zero telemetry.** All folders, starred turns, and exports run strictly inside your browser. Read [PRIVACY.md](PRIVACY.md).

## Developer Installation & Verification
```bash
python -m unittest discover -s tests -v
```
To load from source: open `chrome://extensions` → enable **Developer mode** → **Load unpacked** → select `extension/`.

---

## Companion Local-First AI Tools by @Juanwar89
- **[PromptMask](https://juanwar89.github.io/promptmask/):** Scrub client names, contracts, Tax IDs, and `.env` secrets locally before pasting into ChatGPT/Claude — restore in 1 click ([Pro License Key $9](https://ko-fi.com/s/d44c0c0ca7)).
- **[TabLens MCP](https://juanwar89.github.io/tablens-mcp/):** Share already-logged-in Chrome tabs with Claude Code, Cursor, or Antigravity (-96.7% tokens + 287 MB/s C++20 secret redaction · [Team Policy Pack $19](https://ko-fi.com/s/5e84bf0a22)).
- **[Custom Chrome MV3 & MCP Engineering](https://juanwar89.github.io/#contact):** Fixed-scope builds for teams in 72h.
