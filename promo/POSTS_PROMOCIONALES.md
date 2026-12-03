# ThreadDock — Pack de Publicación Promocional

## 1. Videos listos para publicar
- **Vertical 9:16 (Español — TikTok / Instagram Reels / YouTube Shorts):**
  `threaddock/promo/ThreadDock_Promo_TikTok_Reels_ES_9x16.mp4` (`1080x1920`, 28 s, 30 fps, H.264/AAC)
- **Horizontal 16:9 (Inglés — Chrome Web Store / YouTube / Reddit / X / LinkedIn):**
  `threaddock/promo/ThreadDock_Promo_Store_YouTube_EN_16x9.mp4` (`1920x1080`, 28 s, 30 fps, H.264/AAC)

*(Enlaces listos con tu ID real de Chrome Web Store `ijadecjdcmebdbnaibehngkkmonmhfag` + etiquetas UTM para que el gráfico "Vistas por campaña" del panel te mida cada red automáticamente.)*

---

## 2. TikTok / Instagram Reels / YouTube Shorts (Español)

**Hook sugerido en descripción:**
> Deja de hacer scroll infinito buscando esa respuesta de ChatGPT, Gemini o Claude.
>
> Acabo de lanzar **ThreadDock** gratis para Chrome:
> - Índice en vivo en el Panel Lateral (`Alt + Shift + D`)
> - Carpetas por color unificando ChatGPT, Gemini y Claude
> - Exportación limpia en 1 clic a Markdown (Obsidian/Notion) y PDF
> - 100% local en tu navegador: cero servidores, cero rastreo, cero suscripciones
>
> Búscala gratis en Chrome Web Store como **ThreadDock** (o enlace en bio):
> https://chromewebstore.google.com/detail/ijadecjdcmebdbnaibehngkkmonmhfag?utm_source=short_video&utm_medium=social&utm_campaign=launch_v101
>
> #ChatGPT #Gemini #Claude #Productividad #Programacion #IA #Obsidian #ChromeExtensions #DevTools

---

## 3. X (Twitter) & LinkedIn (Inglés / Global — con video 16:9)

**Post X / LinkedIn:**
> I built **ThreadDock** — a 100% local, zero-server Chrome extension for anyone who gets lost in long ChatGPT, Gemini, or Claude threads.
>
> What it does inside Chrome's native Side Panel (`Alt + Shift + D`):
> - Live Table of Contents across every prompt turn, heading & code block
> - Color-coded local folders uniting ChatGPT, Gemini & Claude links + JSON backup
> - 1-click clean Obsidian Markdown (YAML + GFM tables) & print-ready PDF export
> - Free forever, EN/ES bilingual, zero telemetry
>
> Install free on Chrome Web Store: https://chromewebstore.google.com/detail/ijadecjdcmebdbnaibehngkkmonmhfag?utm_source=x_linkedin&utm_medium=social&utm_campaign=launch_v101
> Open source on GitHub: https://github.com/Juanwar89/threaddock

---

## 4. Reddit (`r/ChatGPT`, `r/ClaudeAI`, `r/GeminiAI`, `r/SideProject`) — con video 16:9

**Título:**
> I got tired of scrolling 40 turns back up in ChatGPT, Gemini & Claude, so I built a 100% local Side Panel extension (Live TOC + Folders + Clean Markdown/PDF Export) — free, no servers

**Texto del post:**
> Long technical threads in ChatGPT, Gemini, and Claude are great until you need that one SQL query or architecture note from 25 turns ago — and extensions that hack the webpage DOM keep breaking on every UI update.
>
> So I built **ThreadDock**, running cleanly inside Chrome's official Side Panel API (`Alt + Shift + D`):
>
> - **Live Outline / Table of Contents:** Indexes turns and nested headings in real time, filters by starred or code-containing turns, and jumps smoothly to the exact block.
> - **Unified Local Folders:** Group ChatGPT, Gemini, and Claude threads together in color-coded folders with quick notes and portable JSON backup.
> - **Clean Obsidian Markdown & PDF Export:** Strips UI copy buttons/thinking drawers while preserving code languages, GFM tables, and math.
> - **Privacy-first:** Zero backend servers, zero analytics, zero `<all_urls>` permission — everything lives in `chrome.storage.local`.
>
> Free on the Chrome Web Store: https://chromewebstore.google.com/detail/ijadecjdcmebdbnaibehngkkmonmhfag?utm_source=reddit&utm_medium=post&utm_campaign=launch_v101  
> Source code (MIT): https://github.com/Juanwar89/threaddock  
> Would love honest feedback from heavy AI users!

---

## 5. Subida a Chrome Web Store (`Store Listing -> YouTube URL`)
Chrome Web Store no permite subir `.mp4` directo como galería: sube `ThreadDock_Promo_Store_YouTube_EN_16x9.mp4` a YouTube (puede ser Público u Oculto/No listado) y pega la URL en **Developer Dashboard -> Store Listing -> Promo video**.

---

## 6. Anuncio de Actualización `v1.0.1` (Publicar apenas Google la marque como "Publicado")

### A) Bloque para el final de la descripción en Chrome Web Store ("What's New / Novedades")
**EN:**
> **What's New in v1.0.1:**
> - **Instant, rock-solid TOC jumps:** Upgraded 2-stage scroll engine lands cleanly below sticky headers even on 10,000+ px conversations and rapid consecutive clicks.
> - **ChatGPT SPA Chat-Switch Isolation:** Ignores hidden cached threads (`display: none` / React Activity) so switching chats never mixes headings from previous conversations.
> - **Auto-reconnect & React re-render recovery:** Seamlessly tracks live headings after streaming or markdown re-renders.

**ES:**
> **Novedades en v1.0.1:**
> - **Saltos instantáneos en el Índice (TOC):** Nuevo motor de desplazamiento en 2 etapas que nunca se congela en chats largos ni al hacer varios clics seguidos.
> - **Aislamiento limpio al cambiar de chat en ChatGPT:** Filtra conversaciones anteriores ocultas en caché para mostrar únicamente el índice del chat activo.
> - **Auto-reconexión inteligente:** Recupera referencias automáticamente tras el streaming o re-renderizado de bloques Markdown.

### B) Post corto "Build in Public" — Español (LinkedIn / X / Threads)
> Acabo de enviar **ThreadDock v1.0.1** para Chrome.
>
> Detectamos un caso real en la nueva interfaz de ChatGPT: al cambiar de conversación, React mantiene el chat anterior oculto en el DOM (`display: none`) y en hilos muy largos el `smooth scroll` de Chrome podía trabarse al saltar rápido entre varios subtítulos.
>
> Qué trae la `v1.0.1`:
> - Aislamiento estricto del chat activo al cambiar de hilo sin recargar
> - Nuevo motor de salto en 2 etapas para conversaciones de +10.000 px
> - Batería de pruebas automatizadas E2E sobre Chrome Headless
> - 100% gratis, local y sin servidores (ChatGPT, Gemini y Claude)
>
> Chrome Web Store: https://chromewebstore.google.com/detail/ijadecjdcmebdbnaibehngkkmonmhfag?utm_source=social_es&utm_medium=update_post&utm_campaign=v101_update
> Release y código: https://github.com/Juanwar89/threaddock/releases/tag/v1.0.1

### C) Post corto "Build in Public" — Inglés (X / Reddit / LinkedIn)
> Just shipped **ThreadDock v1.0.1** (free Chrome Side Panel TOC, Folders & Markdown/PDF export for ChatGPT, Gemini & Claude).
>
> Caught a subtle production bug in ChatGPT's React `<Activity>` router: switching chats keeps previous threads mounted in the DOM under `display: none`, and rapid back-to-back TOC clicks over 10,000+ px could stall Chromium's smooth scroll.
>
> Fixed in `v1.0.1`:
> - Strict active-thread visibility & SPA `WeakMap` isolation on chat switches
> - Deterministic 2-stage TOC scroll engine + React re-render heading recovery
> - Full Headless Chromium E2E stress test suite
>
> Chrome Web Store: https://chromewebstore.google.com/detail/ijadecjdcmebdbnaibehngkkmonmhfag?utm_source=social_en&utm_medium=update_post&utm_campaign=v101_update
> Release notes: https://github.com/Juanwar89/threaddock/releases/tag/v1.0.1
