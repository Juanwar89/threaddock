(function (global) {
  "use strict";

  const SUPPORT_URL = "https://ko-fi.com/juanwar89";

  const PLATFORMS = {
    chatgpt: {
      id: "chatgpt",
      label: "ChatGPT",
      short: "GPT",
      color: "#10B981",
      homeUrl: "https://chatgpt.com/"
    },
    gemini: {
      id: "gemini",
      label: "Gemini",
      short: "GEM",
      color: "#38BDF8",
      homeUrl: "https://gemini.google.com/"
    },
    claude: {
      id: "claude",
      label: "Claude",
      short: "CLD",
      color: "#F59E0B",
      homeUrl: "https://claude.ai/"
    }
  };

  const FOLDER_COLORS = [
    "#38BDF8",
    "#818CF8",
    "#A855F7",
    "#10B981",
    "#F59E0B",
    "#FB7185",
    "#2DD4BF",
    "#94A3B8"
  ];

  const I18N = {
    en: {
      appTitle: "ThreadDock",
      tabOutline: "Outline",
      tabFolders: "Folders",
      tabExport: "Export",
      refreshTitle: "Refresh thread scan",
      langToggleTitle: "Switch language (EN/ES)",
      platformStandby: "Standby",
      noActiveAiTab: "Open ChatGPT, Gemini or Claude",
      untitledChat: "Untitled Conversation",
      turnsCount: "{count} turns",
      saveBtn: "Save",
      savedBtn: "Saved",
      searchOutlinePlaceholder: "Filter turns or headings...",
      filterAll: "All",
      filterStarred: "Starred",
      filterCode: "With Code",
      scrollTop: "Top",
      scrollBottom: "Bottom",
      collapseAll: "Collapse",
      expandAll: "Expand",
      noTurnsFound: "No messages detected yet. Start chatting or click Refresh.",
      noMatchingTurns: "No turns match the current filter.",
      jumpPrompt: "Jump to turn #{num}",
      starTurn: "Star turn",
      unstarTurn: "Remove star",
      copyTurn: "Copy Q&A Markdown",
      copiedToast: "Copied to clipboard",
      copyFailedToast: "Clipboard access failed",
      codeBadge: "{count} code",
      standbyTitle: "Ready when you open an AI chat",
      standbyDesc:
        "ThreadDock builds a live Table of Contents and 1-click export for ChatGPT, Gemini and Claude without modifying their page layout.",
      standbyOpenFolders: "Open Saved Folders",
      cannotInspectPage:
        "Reload the AI tab once or click Reconnect Tab to attach ThreadDock.",
      retryAttach: "Reconnect Tab",
      saveFormTitle: "Save Current Chat",
      saveFormEditTitle: "Edit Saved Chat",
      fieldTitleLabel: "Title",
      fieldFolderLabel: "Folder",
      fieldNoteLabel: "Quick note (optional)",
      fieldNotePlaceholder: "Key decision, stack, or reminder...",
      noFolderOption: "Unfiled",
      saveThreadAction: "Save to Library",
      cancelAction: "Cancel",
      foldersHeading: "Folders",
      newFolderBtn: "+ Folder",
      newFolderPlaceholder: "Folder name...",
      createFolderAction: "Create",
      renameFolderAction: "Rename",
      renameFolderPrompt: "New folder name:",
      deleteFolderConfirm:
        "Delete folder \"{name}\"? Threads inside become Unfiled.",
      allThreadsChip: "All ({count})",
      unfiledChip: "Unfiled ({count})",
      searchSavedPlaceholder: "Search saved titles or notes...",
      platformAll: "All",
      openThread: "Open",
      editThread: "Edit",
      deleteThread: "Delete",
      noSavedThreads:
        "No saved chats here yet. Save any conversation from the top bar or organize links across tabs.",
      threadSavedToast: "Chat saved locally",
      threadDeletedToast: "Chat removed from library",
      folderCreatedToast: "Folder created",
      folderRenamedToast: "Folder renamed",
      folderDeletedToast: "Folder deleted",
      backupHeading: "Local Backup",
      exportBackupBtn: "Export JSON",
      importBackupBtn: "Import JSON",
      backupImportedToast:
        "Backup imported ({folders} folders, {threads} chats)",
      backupInvalidToast: "Invalid backup JSON file",
      exportStatsTurns: "Turns",
      exportStatsHeadings: "Headings",
      exportStatsCode: "Code",
      exportStatsWords: "Words",
      exportScopeLabel: "Scope",
      scopeAll: "All turns",
      scopeStarred: "Starred only",
      optFrontmatter: "Include YAML frontmatter (Obsidian)",
      optUser: "Include user prompts",
      optAssistant: "Include assistant replies",
      optAttribution: "Include subtle ThreadDock attribution link",
      previewLabel: "Markdown Preview",
      copyMarkdownBtn: "Copy Markdown",
      downloadMdBtn: "Download .md",
      printPdfBtn: "Print / PDF",
      noStarredForExport: "No starred turns in this thread yet.",
      pdfReadyEmpty:
        "No print payload found. Open ThreadDock's Export tab and click Print / PDF.",
      printAction: "Print / Save PDF",
      closeAction: "Close",
      promptLabel: "Prompt",
      responseLabel: "Response",
      platformLabel: "Platform",
      exportedAtLabel: "Exported",
      footerPrivacy: "100% local · Zero servers",
      printFooterCredit: "Exported locally with ThreadDock",
      kofiSupport: "Support"
    },
    es: {
      appTitle: "ThreadDock",
      tabOutline: "Índice",
      tabFolders: "Carpetas",
      tabExport: "Exportar",
      refreshTitle: "Actualizar lectura",
      langToggleTitle: "Cambiar idioma (EN/ES)",
      platformStandby: "En espera",
      noActiveAiTab: "Abre ChatGPT, Gemini o Claude",
      untitledChat: "Conversación sin título",
      turnsCount: "{count} turnos",
      saveBtn: "Guardar",
      savedBtn: "Guardado",
      searchOutlinePlaceholder: "Filtrar turnos o subtítulos...",
      filterAll: "Todos",
      filterStarred: "Destacados",
      filterCode: "Con código",
      scrollTop: "Inicio",
      scrollBottom: "Final",
      collapseAll: "Contraer",
      expandAll: "Expandir",
      noTurnsFound:
        "Aún no hay mensajes detectados. Escribe un prompt o pulsa Actualizar.",
      noMatchingTurns: "Ningún turno coincide con el filtro actual.",
      jumpPrompt: "Ir al turno #{num}",
      starTurn: "Destacar turno",
      unstarTurn: "Quitar destacado",
      copyTurn: "Copiar turno Markdown",
      copiedToast: "Copiado al portapapeles",
      copyFailedToast: "No se pudo copiar al portapapeles",
      codeBadge: "{count} código",
      standbyTitle: "Listo cuando abras un chat de IA",
      standbyDesc:
        "ThreadDock crea un índice en vivo y exportación en 1 clic para ChatGPT, Gemini y Claude sin modificar el diseño de la página.",
      standbyOpenFolders: "Abrir Carpetas Guardadas",
      cannotInspectPage:
        "Recarga la pestaña una vez o pulsa Reconectar para vincular ThreadDock.",
      retryAttach: "Reconectar pestaña",
      saveFormTitle: "Guardar chat actual",
      saveFormEditTitle: "Editar chat guardado",
      fieldTitleLabel: "Título",
      fieldFolderLabel: "Carpeta",
      fieldNoteLabel: "Nota rápida (opcional)",
      fieldNotePlaceholder: "Decisión clave, stack o recordatorio...",
      noFolderOption: "Sin carpeta",
      saveThreadAction: "Guardar en biblioteca",
      cancelAction: "Cancelar",
      foldersHeading: "Carpetas",
      newFolderBtn: "+ Carpeta",
      newFolderPlaceholder: "Nombre de carpeta...",
      createFolderAction: "Crear",
      renameFolderAction: "Renombrar",
      renameFolderPrompt: "Nuevo nombre de carpeta:",
      deleteFolderConfirm:
        "¿Eliminar la carpeta \"{name}\"? Los chats pasarán a Sin carpeta.",
      allThreadsChip: "Todos ({count})",
      unfiledChip: "Sin carpeta ({count})",
      searchSavedPlaceholder: "Buscar títulos o notas guardadas...",
      platformAll: "Todas",
      openThread: "Abrir",
      editThread: "Editar",
      deleteThread: "Eliminar",
      noSavedThreads:
        "Aún no hay chats guardados aquí. Guarda una conversación desde arriba o administra tus carpetas desde cualquier pestaña.",
      threadSavedToast: "Chat guardado localmente",
      threadDeletedToast: "Chat eliminado de la biblioteca",
      folderCreatedToast: "Carpeta creada",
      folderRenamedToast: "Carpeta renombrada",
      folderDeletedToast: "Carpeta eliminada",
      backupHeading: "Respaldo local",
      exportBackupBtn: "Exportar JSON",
      importBackupBtn: "Importar JSON",
      backupImportedToast:
        "Respaldo importado ({folders} carpetas, {threads} chats)",
      backupInvalidToast: "Archivo JSON de respaldo inválido",
      exportStatsTurns: "Turnos",
      exportStatsHeadings: "Títulos",
      exportStatsCode: "Código",
      exportStatsWords: "Palabras",
      exportScopeLabel: "Alcance",
      scopeAll: "Todos",
      scopeStarred: "Solo destacados",
      optFrontmatter: "Incluir frontmatter YAML (Obsidian)",
      optUser: "Incluir prompts del usuario",
      optAssistant: "Incluir respuestas de la IA",
      optAttribution: "Incluir firma discreta de ThreadDock",
      previewLabel: "Vista previa Markdown",
      copyMarkdownBtn: "Copiar Markdown",
      downloadMdBtn: "Descargar .md",
      printPdfBtn: "Imprimir / PDF",
      noStarredForExport: "Aún no hay turnos destacados en este chat.",
      pdfReadyEmpty:
        "No hay datos para imprimir. Abre la pestaña Exportar de ThreadDock y pulsa Imprimir / PDF.",
      printAction: "Imprimir / Guardar PDF",
      closeAction: "Cerrar",
      promptLabel: "Prompt",
      responseLabel: "Respuesta",
      platformLabel: "Plataforma",
      exportedAtLabel: "Exportado",
      footerPrivacy: "100% local · Cero servidores",
      printFooterCredit: "Exportado localmente con ThreadDock",
      kofiSupport: "Apoyar"
    }
  };

  function detectDefaultLang() {
    try {
      const uiLang =
        (global.chrome &&
          global.chrome.i18n &&
          typeof global.chrome.i18n.getUILanguage === "function" &&
          global.chrome.i18n.getUILanguage()) ||
        (global.navigator && global.navigator.language) ||
        "en";
      return String(uiLang).toLowerCase().startsWith("es") ? "es" : "en";
    } catch (_err) {
      return "en";
    }
  }

  function t(lang, key, vars) {
    const dict = I18N[lang] || I18N.en;
    let text = dict[key] || I18N.en[key] || key;
    if (vars && typeof vars === "object") {
      Object.keys(vars).forEach((k) => {
        text = text.replace(new RegExp("\\{" + k + "\\}", "g"), String(vars[k]));
      });
    }
    return text;
  }

  function detectPlatformFromUrl(url) {
    if (!url || typeof url !== "string") return null;
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return null;
      }
      const host = parsed.hostname.toLowerCase();
      if (host === "chatgpt.com" || host === "chat.openai.com") {
        return "chatgpt";
      }
      if (host === "gemini.google.com") {
        return "gemini";
      }
      if (host === "claude.ai") {
        return "claude";
      }
      return null;
    } catch (_err) {
      return null;
    }
  }

  function normalizeThreadUrl(url) {
    if (!url || typeof url !== "string") return "";
    try {
      const parsed = new URL(url);
      let host = parsed.hostname.toLowerCase();
      if (host === "chat.openai.com") {
        host = "chatgpt.com";
      }
      let pathname = parsed.pathname || "/";
      if (pathname.length > 1 && pathname.endsWith("/")) {
        pathname = pathname.slice(0, -1);
      }
      return parsed.protocol + "//" + host + pathname;
    } catch (_err) {
      return url.split("#")[0].split("?")[0];
    }
  }

  function slugifyFilename(title) {
    const clean = String(title || "threaddock-chat")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64);
    return clean || "threaddock-chat";
  }

  function formatShortDate(timestamp, lang) {
    if (!timestamp) return "";
    try {
      const date = new Date(timestamp);
      return new Intl.DateTimeFormat(lang === "es" ? "es-CO" : "en-US", {
        month: "short",
        day: "numeric"
      }).format(date);
    } catch (_err) {
      return "";
    }
  }

  function escapeYamlString(value) {
    return String(value || "")
      .replace(/\\/g, "\\\\")
      .replace(/"/g, '\\"')
      .replace(/\r?\n/g, " ");
  }

  function isSafeHref(url) {
    return /^https?:\/\/[^\s]+$/i.test(String(url || "").trim());
  }

  function appendInlineMarkdown(doc, parent, rawText) {
    const text = String(rawText || "");
    const tokenRe =
      /(`[^`]+`|\[[^\]]+\]\((https?:\/\/[^\s)]+)\)|\*\*[^*]+\*\*|~~[^~]+~~|\*[^*]+\*|_[^_]+_)/g;
    let lastIndex = 0;
    let match;

    while ((match = tokenRe.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parent.appendChild(
          doc.createTextNode(text.slice(lastIndex, match.index))
        );
      }
      const token = match[0];
      if (token.startsWith("`") && token.endsWith("`")) {
        const codeEl = doc.createElement("code");
        codeEl.textContent = token.slice(1, -1);
        parent.appendChild(codeEl);
      } else if (token.startsWith("[")) {
        const closeBracket = token.indexOf("](");
        const label = token.slice(1, closeBracket);
        const href = token.slice(closeBracket + 2, -1);
        if (isSafeHref(href)) {
          const anchor = doc.createElement("a");
          anchor.href = href;
          anchor.target = "_blank";
          anchor.rel = "noopener noreferrer";
          anchor.textContent = label;
          parent.appendChild(anchor);
        } else {
          parent.appendChild(doc.createTextNode(token));
        }
      } else if (token.startsWith("**") && token.endsWith("**")) {
        const strong = doc.createElement("strong");
        appendInlineMarkdown(doc, strong, token.slice(2, -2));
        parent.appendChild(strong);
      } else if (token.startsWith("~~") && token.endsWith("~~")) {
        const del = doc.createElement("del");
        appendInlineMarkdown(doc, del, token.slice(2, -2));
        parent.appendChild(del);
      } else if (
        (token.startsWith("*") && token.endsWith("*")) ||
        (token.startsWith("_") && token.endsWith("_"))
      ) {
        const em = doc.createElement("em");
        appendInlineMarkdown(doc, em, token.slice(1, -1));
        parent.appendChild(em);
      } else {
        parent.appendChild(doc.createTextNode(token));
      }
      lastIndex = tokenRe.lastIndex;
    }

    if (lastIndex < text.length) {
      parent.appendChild(doc.createTextNode(text.slice(lastIndex)));
    }
  }

  function splitTableCells(line) {
    let trimmed = line.trim();
    if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
    if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
    return trimmed.split("|").map((cell) => cell.trim());
  }

  function renderMarkdownToFragment(doc, mdText) {
    const fragment = doc.createDocumentFragment();
    const lines = String(mdText || "").replace(/\r\n/g, "\n").split("\n");
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i += 1;
        continue;
      }

      // Fenced code block
      const fenceMatch = line.match(/^```([^\s`]*)\s*$/);
      if (fenceMatch) {
        const lang = fenceMatch[1] || "";
        const codeLines = [];
        i += 1;
        while (i < lines.length && !/^```\s*$/.test(lines[i])) {
          codeLines.push(lines[i]);
          i += 1;
        }
        if (i < lines.length) i += 1;

        const wrap = doc.createElement("div");
        wrap.className = "md-code-wrap";
        if (lang) {
          const badge = doc.createElement("div");
          badge.className = "md-code-lang";
          badge.textContent = lang;
          wrap.appendChild(badge);
        }
        const pre = doc.createElement("pre");
        const code = doc.createElement("code");
        code.textContent = codeLines.join("\n");
        pre.appendChild(code);
        wrap.appendChild(pre);
        fragment.appendChild(wrap);
        continue;
      }

      // Horizontal rule
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        fragment.appendChild(doc.createElement("hr"));
        i += 1;
        continue;
      }

      // ATX Heading
      const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const h = doc.createElement("h" + level);
        appendInlineMarkdown(doc, h, headingMatch[2].trim());
        fragment.appendChild(h);
        i += 1;
        continue;
      }

      // GFM Table
      if (
        line.includes("|") &&
        i + 1 < lines.length &&
        /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(
          lines[i + 1].trim()
        )
      ) {
        const headers = splitTableCells(line);
        i += 2;
        const table = doc.createElement("table");
        const thead = doc.createElement("thead");
        const headRow = doc.createElement("tr");
        headers.forEach((cell) => {
          const th = doc.createElement("th");
          appendInlineMarkdown(doc, th, cell);
          headRow.appendChild(th);
        });
        thead.appendChild(headRow);
        table.appendChild(thead);

        const tbody = doc.createElement("tbody");
        while (
          i < lines.length &&
          lines[i].trim() &&
          lines[i].includes("|")
        ) {
          const rowCells = splitTableCells(lines[i]);
          const tr = doc.createElement("tr");
          headers.forEach((_, idx) => {
            const td = doc.createElement("td");
            appendInlineMarkdown(doc, td, rowCells[idx] || "");
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
          i += 1;
        }
        table.appendChild(tbody);
        fragment.appendChild(table);
        continue;
      }

      // Blockquote
      if (/^>\s?/.test(line)) {
        const quoteLines = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          quoteLines.push(lines[i].replace(/^>\s?/, ""));
          i += 1;
        }
        const bq = doc.createElement("blockquote");
        bq.appendChild(renderMarkdownToFragment(doc, quoteLines.join("\n")));
        fragment.appendChild(bq);
        continue;
      }

      // Unordered list
      if (/^\s*[-*+]\s+/.test(line)) {
        const ul = doc.createElement("ul");
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
          const li = doc.createElement("li");
          appendInlineMarkdown(
            doc,
            li,
            lines[i].replace(/^\s*[-*+]\s+/, "")
          );
          ul.appendChild(li);
          i += 1;
        }
        fragment.appendChild(ul);
        continue;
      }

      // Ordered list
      if (/^\s*\d+\.\s+/.test(line)) {
        const ol = doc.createElement("ol");
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          const li = doc.createElement("li");
          appendInlineMarkdown(
            doc,
            li,
            lines[i].replace(/^\s*\d+\.\s+/, "")
          );
          ol.appendChild(li);
          i += 1;
        }
        fragment.appendChild(ol);
        continue;
      }

      // Paragraph
      const paraLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^```/.test(lines[i]) &&
        !/^#{1,6}\s+/.test(lines[i]) &&
        !/^>\s?/.test(lines[i]) &&
        !/^\s*[-*+]\s+/.test(lines[i]) &&
        !/^\s*\d+\.\s+/.test(lines[i]) &&
        !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
      ) {
        paraLines.push(lines[i]);
        i += 1;
      }
      const p = doc.createElement("p");
      appendInlineMarkdown(doc, p, paraLines.join(" "));
      fragment.appendChild(p);
    }

    return fragment;
  }

  global.ThreadDockCommon = {
    SUPPORT_URL,
    PLATFORMS,
    FOLDER_COLORS,
    I18N,
    detectDefaultLang,
    t,
    detectPlatformFromUrl,
    normalizeThreadUrl,
    slugifyFilename,
    formatShortDate,
    escapeYamlString,
    renderMarkdownToFragment
  };
})(globalThis);
