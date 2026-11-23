# ThreadDock — Guía Lista para Publicar en Chrome Web Store

Esta carpeta (`threaddock/`) es un producto **100% gratuito y local** (compatible con cuenta **No comerciante** en Chrome Web Store) sin servidores externos, sin telemetría y con permisos mínimos limitados exclusivamente a **ChatGPT**, **Gemini** y **Claude**.

---

## 1. Archivos listos para subir

- **Paquete `.zip` de la extensión:** `threaddock/dist/threaddock-v1.0.0.zip`  
  *(Generado con `python threaddock/scripts/package_extension.py`)*
- **Capturas y mosaicos promocionales (PNG 24-bit RGB sin canal alfa, verificados):**

| Archivo | Uso en Chrome Web Store | Medidas |
| :--- | :--- | :--- |
| `threaddock/store_assets/01_live_toc_outline.png` | Captura 1 (Índice vivo en Side Panel) | `1280 × 800` |
| `threaddock/store_assets/02_local_folders_multi_ai.png` | Captura 2 (Carpetas locales multi-IA) | `1280 × 800` |
| `threaddock/store_assets/03_markdown_pdf_export.png` | Captura 3 (Exportación Markdown / PDF) | `1280 × 800` |
| `threaddock/store_assets/04_three_platforms_privacy.png` | Captura 4 (3 plataformas + Privacidad) | `1280 × 800` |
| `threaddock/store_assets/promo_small_440x280.png` | Mosaico promocional pequeño *(Recomendado)* | `440 × 280` |
| `threaddock/store_assets/promo_marquee_1400x560.png` | Banner promocional grande *(Opcional / Featured)* | `1400 × 560` |

---

## 2. Ficha de Store Listing (Copiar y pegar)

- **Título:**
  ```text
  ThreadDock — AI Chat Folders, TOC & Export
  ```
- **Resumen / Summary (122 caracteres, máximo 132):**
  ```text
  Navigate long ChatGPT, Gemini & Claude threads with a live Table of Contents, local folders & 1-click Markdown/PDF export.
  ```
- **Categoría:** `Productivity`
- **Idiomas:** Inglés (`English`) + Español (`Spanish`) — la extensión detecta el idioma automáticamente y permite cambiar EN/ES en 1 clic.
- **Descripción detallada *(en inglés para mayor alcance global)*:**

```text
Stop endlessly scrolling through long AI conversations. ThreadDock gives you a live Table of Contents, local color-coded folders, and clean 1-click Markdown / PDF exports for ChatGPT, Google Gemini, and Claude — inside Chrome's native Side Panel.

WHY CHROME'S NATIVE SIDE PANEL?
Unlike extensions that inject cluttered overlays or hack native sidebars (and break every time OpenAI, Google, or Anthropic push a UI update), ThreadDock docks cleanly inside Chrome's official Side Panel API (Alt + Shift + D).

KEY FEATURES
1. Live Table of Contents (Outline)
- Automatically indexes every numbered prompt turn (#1, #2...) and nested headings (H1–H4) in real time
- Click any turn or heading to jump smoothly and highlight the exact target
- Scroll-spy tracks your active reading position on long or virtualized threads
- Filter by keyword, starred turns (★), or code-containing turns, and copy single Q&A turns in 1 click

2. Unified Local Folders & Notes (Works on Any Tab)
- Organize ChatGPT, Gemini & Claude threads together into custom color-coded folders
- Attach quick notes and search saved conversations across all 3 platforms from any browser tab
- Full portable JSON Backup & Restore anytime — no cloud lock-in

3. Clean Markdown & Print-Ready PDF Export
- Export entire conversations or starred turns only
- Preserves fenced code block languages, GFM tables, lists, blockquotes & LaTeX math
- Strips UI clutter (copy buttons, feedback bars & hidden thinking blocks)
- Optional YAML frontmatter ready for Obsidian & Notion, .md download, or clean Print / Save as PDF

PRIVACY FIRST — 100% LOCAL
- Zero backend servers, zero analytics, zero ads, and zero API keys required
- Everything stays in your browser via chrome.storage.local
- Strictly limited permissions (no access to non-AI websites or browsing history)
```

### Ficha en Español *(pestaña `Spanish` en Chrome Web Store tras subir el nuevo `.zip`)*

- **Título:**
  ```text
  ThreadDock — Carpetas, Índice y Exportar IA
  ```
- **Resumen / Summary (124 caracteres, máximo 132):**
  ```text
  Navega chats largos de ChatGPT, Gemini y Claude con índice en vivo, carpetas locales y exportación a Markdown/PDF en 1 clic.
  ```
- **Descripción detallada *(Español)*:**

```text
Deja de hacer scroll infinito en conversaciones largas de IA. ThreadDock te da un índice en vivo (Tabla de Contenidos), carpetas locales por color y exportación limpia a Markdown o PDF en 1 clic para ChatGPT, Google Gemini y Claude — todo dentro del Panel Lateral nativo de Chrome.

¿POR QUÉ EN EL PANEL LATERAL NATIVO DE CHROME?
A diferencia de las extensiones que inyectan paneles sobre la interfaz y se rompen cada vez que OpenAI, Google o Anthropic actualizan su diseño, ThreadDock vive de forma nativa en la API sidePanel de Chrome (Alt + Shift + D).

FUNCIONES PRINCIPALES
1. Índice en vivo (Table of Contents)
- Mapea automáticamente cada turno (#1, #2...) y los subtítulos de las respuestas (H1–H4) en tiempo real
- Salta directo a cualquier pregunta o sección con un clic y resaltado visual
- Scroll-spy que sigue tu lectura incluso en chats largos virtualizados de ChatGPT
- Busca por palabra clave, filtra por turnos destacados (★) o con código y copia turnos sueltos

2. Carpetas locales unificadas y notas rápidas (desde cualquier pestaña)
- Organiza chats de ChatGPT, Gemini y Claude juntos en carpetas por color
- Agrega notas rápidas y busca por título o nota desde cualquier pestaña del navegador
- Respaldo portátil en JSON (Exportar / Importar) sin depender de ninguna nube

3. Exportación limpia a Markdown y PDF
- Exporta toda la conversación o solo los turnos destacados
- Conserva bloques de código con lenguaje, tablas GFM, listas, citas y fórmulas LaTeX
- Limpia ruido visual de la interfaz (botones de copiar, barras de acciones y pensamientos ocultos)
- Frontmatter YAML opcional listo para Obsidian y Notion, descarga .md o vista Imprimir / Guardar PDF

PRIVACIDAD PRIMERO — 100% LOCAL
- Cero servidores externos, cero analíticas, cero anuncios y cero API keys
- Todo se guarda localmente en tu navegador usando chrome.storage.local
- Permisos estrictamente limitados a los dominios de ChatGPT, Gemini y Claude
```

---

## 3. Prácticas de Privacidad (Privacy Practices — Copiar y pegar)

### Propósito único *(Single Purpose)*
```text
Provide a native Chrome Side Panel that indexes active ChatGPT, Gemini, and Claude conversations into a Table of Contents, organizes links in local folders, and exports threads cleanly to Markdown or PDF on your device.
```

### Justificación de permisos exactos
- **`sidePanel`**:
  ```text
  Required to open and render the ThreadDock navigation, folders, and export interface cleanly inside Chrome's native side panel without modifying host page layouts.
  ```
- **`storage`**:
  ```text
  Stores user-created folders, saved conversation links, quick notes, starred turn keys, language preference (EN/ES), and export settings strictly locally in chrome.storage.local.
  ```
- **`scripting`**:
  ```text
  Allows re-attaching the content script to an already-open ChatGPT, Gemini, or Claude tab immediately after installation or update so the user does not have to lose unsaved page state by reloading.
  ```
- **Acceso a hosts (`chatgpt.com`, `chat.openai.com`, `gemini.google.com`, `claude.ai`)**:
  ```text
  Strictly restricted to the three supported AI chat platforms so ThreadDock can read the active conversation's headings, prompts, and responses locally to build the Table of Contents and Markdown/PDF exports. No other websites are accessed, and ThreadDock does not request broad <all_urls> or tabs permissions.
  ```

### Código remoto y recopilación de datos
- **¿Usa código remoto (*Remote Code*)?** → **`No, I am not using Remote code`**
- **Recopilación de datos (*Data usage*):** → Deja todas las casillas desmarcadas (**no recopila datos**) y marca las 3 certificaciones finales indicando que no vendes ni transfieres datos de usuario ni usas datos para créditos/fines ajenos al propósito único.
- **URL de Política de Privacidad (*Privacy Policy URL*):**
  ```text
  https://github.com/Juanwar89/threaddock/blob/main/PRIVACY.md
  ```
  *(Asegúrate de haber publicado la carpeta `threaddock/` como repo público `Juanwar89/threaddock` en GitHub antes de enviar a revisión para que ese enlace abra con estado HTTP 200).*

---

## 4. Notas para revisión y cuenta No comerciante

1. Verifica en **Configuración / Cuenta** que tengas seleccionado **No comerciante** (*Non-trader*), ya que ThreadDock v1.0.0 es 100% gratuito sin pagos obligatorios dentro de la extensión (solo incluye el enlace voluntario a `https://ko-fi.com/juanwar89` en el footer).
2. **Instrucciones breves para el revisor de Google *(Testing instructions)*:**
   ```text
   1. Open any conversation on https://chatgpt.com/, https://gemini.google.com/, or https://claude.ai/ (or load an active thread with multiple turns).
   2. Click the ThreadDock toolbar icon (or press Alt+Shift+D) to open Chrome's Side Panel.
   3. Click any turn or heading in Outline to jump smoothly, test Folder creation/saving in Folders (which works across any tab), and test Markdown preview / Download .md / Print PDF in Export.
   No account or API key from ThreadDock is required; everything runs 100% locally.
   ```
