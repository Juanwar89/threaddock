(function (global) {
  "use strict";

  const NON_LANG_HEADER_WORDS = new Set([
    "copy",
    "copy code",
    "copied",
    "copied!",
    "edit",
    "run",
    "download",
    "collapse",
    "expand",
    "wrap"
  ]);

  function cleanCodeLanguageHint(raw) {
    const text = String(raw || "")
      .trim()
      .toLowerCase();
    if (!text || text.length > 24 || NON_LANG_HEADER_WORDS.has(text)) {
      return "";
    }
    const clean = text.replace(/[^a-z0-9_+#.-]/g, "");
    if (!clean || NON_LANG_HEADER_WORDS.has(clean)) {
      return "";
    }
    return clean;
  }

  function detectLanguageFromCodeNode(containerEl, codeEl) {
    const classStr =
      ((codeEl && codeEl.className) || "") +
      " " +
      ((containerEl && containerEl.className) || "");
    const classMatch = String(classStr).match(
      /(?:^|\s)(?:language|lang)-([a-zA-Z0-9_+#.-]+)/i
    );
    if (classMatch) {
      return cleanCodeLanguageHint(classMatch[1]);
    }

    if (containerEl && typeof containerEl.getAttribute === "function") {
      const attrLang =
        containerEl.getAttribute("data-language") ||
        containerEl.getAttribute("data-lang");
      if (attrLang) {
        return cleanCodeLanguageHint(attrLang);
      }
    }

    if (containerEl && typeof containerEl.querySelector === "function") {
      const deco = containerEl.querySelector(
        ".code-block-decoration, .code-header, [data-testid='code-header']"
      );
      if (deco) {
        const hint = cleanCodeLanguageHint(deco.textContent);
        if (hint) return hint;
      }

      // ChatGPT/Claude pre header: check first child div if separate from code container
      const children = Array.from(containerEl.children || []);
      for (let i = 0; i < children.length; i += 1) {
        const child = children[i];
        if (child === codeEl || child.contains(codeEl)) break;
        const firstText = (child.textContent || "").trim().split(/\s+/)[0] || "";
        const hint = cleanCodeLanguageHint(firstText);
        if (hint) return hint;
      }
    }

    return "";
  }

  function renderCodeFence(lang, rawCode) {
    const code = String(rawCode || "").replace(/\r\n/g, "\n").replace(/\n+$/, "");
    const fence = code.includes("```") ? "````" : "```";
    return "\n\n" + fence + (lang || "") + "\n" + code + "\n" + fence + "\n\n";
  }

  function wrapInlineCode(raw) {
    const text = String(raw || "");
    if (!text.includes("`")) {
      return "`" + text + "`";
    }
    return "`` " + text + " ``";
  }

  function escapeTableCell(raw) {
    return String(raw || "")
      .replace(/\s*\r?\n\s*/g, " ")
      .replace(/\|/g, "\\|")
      .trim();
  }

  function convertTable(tableEl) {
    const rows = Array.from(tableEl.querySelectorAll("tr"));
    if (rows.length === 0) return "";

    const matrix = rows
      .map((tr) =>
        Array.from(tr.children)
          .filter(
            (cell) =>
              cell.tagName &&
              (cell.tagName.toLowerCase() === "th" ||
                cell.tagName.toLowerCase() === "td")
          )
          .map((cell) => escapeTableCell(convertChildren(cell, { listDepth: 0 })))
      )
      .filter((row) => row.length > 0);

    if (matrix.length === 0) return "";

    const colCount = Math.max(...matrix.map((r) => r.length));
    const padRow = (r) => {
      const out = r.slice();
      while (out.length < colCount) out.push("");
      return "| " + out.join(" | ") + " |";
    };

    const header = padRow(matrix[0]);
    const sep = "| " + new Array(colCount).fill("---").join(" | ") + " |";
    const body = matrix.slice(1).map(padRow);

    return "\n\n" + [header, sep].concat(body).join("\n") + "\n\n";
  }

  function convertList(listEl, ordered, ctx) {
    const depth = (ctx && ctx.listDepth) || 0;
    const indent = "  ".repeat(depth);
    const items = Array.from(listEl.children || []).filter(
      (ch) => ch.tagName && ch.tagName.toLowerCase() === "li"
    );
    if (items.length === 0) return "";

    const startAttr = ordered ? parseInt(listEl.getAttribute("start") || "1", 10) : 1;
    const startNum = Number.isFinite(startAttr) ? startAttr : 1;

    const lines = items.map((li, idx) => {
      const marker = ordered ? startNum + idx + ". " : "- ";
      const nestedBlocks = [];
      const inlineParts = [];

      Array.from(li.childNodes).forEach((child) => {
        const tag = child.nodeType === 1 ? child.tagName.toLowerCase() : "";
        if (tag === "ul" || tag === "ol") {
          nestedBlocks.push(
            convertList(child, tag === "ol", { listDepth: depth + 1 })
          );
        } else {
          inlineParts.push(convertNode(child, { listDepth: depth + 1 }));
        }
      });

      const body = inlineParts
        .join("")
        .replace(/\n{2,}/g, "\n" + indent + "  ")
        .trim();
      const nested = nestedBlocks.filter(Boolean).join("\n");
      return indent + marker + body + (nested ? "\n" + nested : "");
    });

    const output = lines.join("\n");
    return depth === 0 ? "\n\n" + output + "\n\n" : output;
  }

  function convertChildren(node, ctx) {
    let out = "";
    const children = node.childNodes || [];
    for (let i = 0; i < children.length; i += 1) {
      out += convertNode(children[i], ctx);
    }
    return out;
  }

  function convertNode(node, ctx) {
    if (!node) return "";

    if (node.nodeType === 3) {
      return String(node.nodeValue || "").replace(/\s+/g, " ");
    }

    if (node.nodeType !== 1) {
      return "";
    }

    const tag = node.tagName.toLowerCase();

    if (
      tag === "script" ||
      tag === "style" ||
      tag === "noscript" ||
      tag === "svg" ||
      tag === "button" ||
      tag === "mat-icon"
    ) {
      return "";
    }

    if (
      node.classList &&
      (node.classList.contains("code-block-decoration") ||
        node.classList.contains("sr-only"))
    ) {
      return "";
    }

    // LaTeX / Math elements
    if (typeof node.getAttribute === "function" && node.hasAttribute("data-math")) {
      const tex = (node.getAttribute("data-math") || "").trim();
      if (tex) {
        const isBlock =
          node.classList &&
          (node.classList.contains("math-block") ||
            node.classList.contains("display-math"));
        return isBlock ? "\n\n$$\n" + tex + "\n$$\n\n" : "$" + tex + "$";
      }
    }

    if (
      node.classList &&
      (node.classList.contains("katex-display") ||
        node.classList.contains("katex"))
    ) {
      const ann = node.querySelector('annotation[encoding="application/x-tex"]');
      if (ann && ann.textContent) {
        const tex = ann.textContent.trim();
        if (node.classList.contains("katex-display")) {
          return "\n\n$$\n" + tex + "\n$$\n\n";
        }
        return "$" + tex + "$";
      }
    }

    // Gemini <code-block> custom container
    if (tag === "code-block") {
      const preEl = node.querySelector("pre") || node;
      const codeEl = preEl.querySelector("code") || preEl;
      const lang = detectLanguageFromCodeNode(node, codeEl);
      return renderCodeFence(lang, codeEl.textContent || "");
    }

    if (tag === "pre") {
      const codeEl = node.querySelector("code") || node;
      const lang = detectLanguageFromCodeNode(node, codeEl);
      return renderCodeFence(lang, codeEl.textContent || "");
    }

    if (tag === "code") {
      return wrapInlineCode((node.textContent || "").trim());
    }

    if (
      !/^h[1-6]$/.test(tag) &&
      typeof node.getAttribute === "function" &&
      node.getAttribute("data-d-component") === "heading"
    ) {
      const inner = convertChildren(node, ctx).trim();
      return inner ? "\n\n## " + inner + "\n\n" : "";
    }

    if (/^h[1-6]$/.test(tag)) {
      const level = parseInt(tag.slice(1), 10);
      const inner = convertChildren(node, ctx).trim();
      if (!inner) return "";
      return "\n\n" + "#".repeat(level) + " " + inner + "\n\n";
    }

    if (tag === "p") {
      const inner = convertChildren(node, ctx).trim();
      return inner ? "\n\n" + inner + "\n\n" : "";
    }

    if (tag === "br") {
      return "  \n";
    }

    if (tag === "hr") {
      return "\n\n---\n\n";
    }

    if (tag === "strong" || tag === "b") {
      const inner = convertChildren(node, ctx).trim();
      return inner ? "**" + inner + "**" : "";
    }

    if (tag === "em" || tag === "i") {
      const inner = convertChildren(node, ctx).trim();
      return inner ? "*" + inner + "*" : "";
    }

    if (tag === "del" || tag === "s") {
      const inner = convertChildren(node, ctx).trim();
      return inner ? "~~" + inner + "~~" : "";
    }

    if (tag === "a") {
      const href = String(node.getAttribute("href") || "").trim();
      const label = convertChildren(node, ctx).trim() || href;
      if (!href || /^javascript:/i.test(href)) {
        return label;
      }
      return "[" + label + "](" + href + ")";
    }

    if (tag === "blockquote") {
      const inner = convertChildren(node, ctx)
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      if (!inner) return "";
      const quoted = inner
        .split("\n")
        .map((line) => (line.trim() ? "> " + line : ">"))
        .join("\n");
      return "\n\n" + quoted + "\n\n";
    }

    if (tag === "ul") {
      return convertList(node, false, ctx);
    }

    if (tag === "ol") {
      return convertList(node, true, ctx);
    }

    if (tag === "table") {
      return convertTable(node);
    }

    if (tag === "img") {
      const alt = (node.getAttribute("alt") || "image").trim();
      const src = (node.getAttribute("src") || "").trim();
      return src && !/^javascript:/i.test(src) ? "![" + alt + "](" + src + ")" : "";
    }

    const inner = convertChildren(node, ctx);
    if (tag === "div" || tag === "section" || tag === "article") {
      return inner.trim() ? "\n" + inner.trim() + "\n" : "";
    }
    return inner;
  }

  function nodeToMarkdown(rootNode) {
    if (!rootNode) return "";
    const raw = convertNode(rootNode, { listDepth: 0 });
    return raw
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function countCodeBlocks(rootNode) {
    if (!rootNode || typeof rootNode.querySelectorAll !== "function") {
      return 0;
    }
    return rootNode.querySelectorAll("pre").length;
  }

  function countWords(text) {
    const clean = String(text || "").trim();
    if (!clean) return 0;
    return clean.split(/\s+/).length;
  }

  function escapeYaml(value) {
    return String(value || "")
      .replace(/\\/g, "\\\\")
      .replace(/"/g, '\\"')
      .replace(/\r?\n/g, " ");
  }

  function buildTurnMarkdown(turn, options) {
    const opts = options || {};
    const labels = opts.labels || { prompt: "Prompt", response: "Response" };
    const includeUser = opts.includeUser !== false;
    const includeAssistant = opts.includeAssistant !== false;

    const shortTitle =
      (turn.promptPreview || ("Turn " + turn.index)).slice(0, 72);
    const parts = ["## " + turn.index + ". " + shortTitle];

    if (includeUser && turn.promptText) {
      parts.push("### " + labels.prompt + "\n\n" + turn.promptText.trim());
    }
    if (includeAssistant && turn.assistantMarkdown) {
      parts.push("### " + labels.response + "\n\n" + turn.assistantMarkdown.trim());
    }

    return parts.join("\n\n");
  }

  function buildExportMarkdown(threadData, options) {
    const opts = options || {};
    const labels = opts.labels || {
      prompt: "Prompt",
      response: "Response",
      platform: "Platform",
      exportedAt: "Exported"
    };
    const includeFrontmatter = opts.includeFrontmatter !== false;
    const includeUser = opts.includeUser !== false;
    const includeAssistant = opts.includeAssistant !== false;
    const includeAttribution = opts.includeAttribution !== false;
    const onlyStarred = Boolean(opts.onlyStarred);
    const starredSet = new Set(Array.isArray(opts.starredKeys) ? opts.starredKeys : []);

    const turns = Array.isArray(threadData.turns) ? threadData.turns : [];
    const selectedTurns = onlyStarred
      ? turns.filter((turn) => starredSet.has(turn.key))
      : turns;

    if (selectedTurns.length === 0) {
      return "";
    }

    const sections = [];

    if (includeFrontmatter) {
      const exportedIso = new Date().toISOString();
      const platformLabel = threadData.platformLabel || threadData.platform || "AI";
      const fmLines = [
        "---",
        'title: "' + escapeYaml(threadData.title) + '"',
        'platform: "' + escapeYaml(platformLabel) + '"',
        'source: "' + escapeYaml(threadData.url) + '"',
        'exported: "' + exportedIso + '"',
        "turns: " + selectedTurns.length
      ];
      if (includeAttribution) {
        fmLines.push('exported_by: "ThreadDock (https://juanwar89.github.io/threaddock/)"');
      }
      fmLines.push("---");
      sections.push(fmLines.join("\n"));
    }

    sections.push("# " + (threadData.title || "AI Conversation"));

    const turnBlocks = selectedTurns.map((turn) =>
      buildTurnMarkdown(turn, {
        includeUser: includeUser,
        includeAssistant: includeAssistant,
        labels: labels
      })
    );

    const body = sections.join("\n\n") + "\n\n" + turnBlocks.join("\n\n---\n\n");
    if (includeAttribution) {
      return (
        body +
        "\n\n---\n\n*Exported locally with [ThreadDock](https://juanwar89.github.io/threaddock/) — 100% offline AI chat organizer & Obsidian exporter.*\n"
      );
    }
    return body + "\n";
  }

  global.ThreadDockMarkdown = {
    nodeToMarkdown,
    countCodeBlocks,
    countWords,
    buildTurnMarkdown,
    buildExportMarkdown
  };
})(globalThis);
