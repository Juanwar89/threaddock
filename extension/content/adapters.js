(function (global) {
  "use strict";

  const Md = global.ThreadDockMarkdown;

  const PLATFORM_LABELS = {
    chatgpt: "ChatGPT",
    gemini: "Gemini",
    claude: "Claude"
  };

  function containsDeep(ancestor, descendant) {
    let cur = descendant;
    while (cur) {
      cur = cur.parentNode || cur.host || null;
      if (cur === ancestor) return true;
    }
    return false;
  }

  function filterOutNested(elements) {
    const arr = Array.from(elements || []);
    return arr.filter(
      (el, idx) =>
        !arr.some((other, j) => j !== idx && containsDeep(other, el))
    );
  }

  function queryAllDeep(root, selector) {
    const results = [];
    const seenEls = new Set();
    const visitedRoots = new Set();

    function walk(scope) {
      if (
        !scope ||
        visitedRoots.has(scope) ||
        typeof scope.querySelectorAll !== "function"
      ) {
        return;
      }
      visitedRoots.add(scope);

      try {
        const matches = scope.querySelectorAll(selector);
        for (let i = 0; i < matches.length; i += 1) {
          if (!seenEls.has(matches[i])) {
            seenEls.add(matches[i]);
            results.push(matches[i]);
          }
        }
      } catch (_err) {
        // Ignore invalid selector in host engine
      }

      const allNodes = scope.querySelectorAll("*");
      for (let i = 0; i < allNodes.length; i += 1) {
        const node = allNodes[i];
        if (node.shadowRoot) {
          walk(node.shadowRoot);
        }
        if (node.tagName === "IFRAME") {
          try {
            if (node.contentDocument) {
              walk(node.contentDocument);
            }
          } catch (_crossOrigin) {
            // Skip cross-origin iframe safely
          }
        }
      }
    }

    walk(root);
    return results;
  }

  function cloneAndStripJunk(el, junkSelectors) {
    const clone = el.cloneNode(true);
    if (!junkSelectors || !junkSelectors.length) return clone;
    junkSelectors.forEach((selector) => {
      try {
        clone.querySelectorAll(selector).forEach((junk) => junk.remove());
      } catch (_err) {
        // Skip unsupported selector safely
      }
    });
    return clone;
  }

  function detectPlatform(doc, overridePlatform) {
    if (overridePlatform && PLATFORM_LABELS[overridePlatform]) {
      return overridePlatform;
    }
    const sandboxAttr =
      doc &&
      doc.documentElement &&
      doc.documentElement.dataset &&
      doc.documentElement.dataset.threaddockSandbox;
    if (sandboxAttr && PLATFORM_LABELS[sandboxAttr]) {
      return sandboxAttr;
    }

    const host =
      (doc && doc.location && doc.location.hostname
        ? doc.location.hostname
        : global.location && global.location.hostname) || "";
    const cleanHost = host.toLowerCase();
    if (cleanHost === "chatgpt.com" || cleanHost === "chat.openai.com") {
      return "chatgpt";
    }
    if (cleanHost === "gemini.google.com") {
      return "gemini";
    }
    if (cleanHost === "claude.ai") {
      return "claude";
    }
    return null;
  }

  function normalizeTextPreserveNewlines(el) {
    if (!el) return "";
    const text =
      typeof el.innerText === "string" && el.innerText.trim()
        ? el.innerText
        : el.textContent || "";
    return text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  function buildPromptPreview(text, fallback) {
    const singleLine = String(text || "")
      .replace(/\s+/g, " ")
      .trim();
    if (!singleLine) return fallback || "Turn";
    if (singleLine.length <= 108) return singleLine;
    return singleLine.slice(0, 105).trimEnd() + "...";
  }

  function isNodeSelfHidden(cur, win) {
    if (!cur || cur.nodeType !== 1) return false;
    const tag = cur.tagName;
    if (tag === "NAV" || tag === "ASIDE" || tag === "TEMPLATE") {
      return true;
    }
    if (cur.hidden === true) return true;
    if (cur.hasAttribute) {
      if (cur.hasAttribute("hidden") || cur.hasAttribute("inert")) {
        return true;
      }
      if (cur.getAttribute("aria-hidden") === "true") {
        return true;
      }
    }
    if (cur.style) {
      if (
        cur.style.display === "none" ||
        cur.style.visibility === "hidden" ||
        cur.style.visibility === "collapse" ||
        cur.style.contentVisibility === "hidden"
      ) {
        return true;
      }
    }
    const view =
      win ||
      (cur.ownerDocument && cur.ownerDocument.defaultView) ||
      global;
    if (view && typeof view.getComputedStyle === "function") {
      try {
        const cs = view.getComputedStyle(cur);
        if (
          cs &&
          (cs.display === "none" ||
            cs.visibility === "hidden" ||
            cs.visibility === "collapse" ||
            cs.contentVisibility === "hidden")
        ) {
          return true;
        }
      } catch (_err) {
        // Ignore detached or synthetic test nodes safely
      }
    }
    return false;
  }

  function isElementVisibleInActiveView(el, win, visCache) {
    if (!el || el.nodeType !== 1) return false;
    const chain = [];
    let cur = el;
    let visible = true;

    while (cur && cur.nodeType === 1) {
      if (visCache && visCache.has(cur)) {
        visible = visCache.get(cur);
        break;
      }
      chain.push(cur);
      if (isNodeSelfHidden(cur, win)) {
        visible = false;
        break;
      }
      const next = cur.parentNode || cur.host || null;
      if (next && next.nodeType === 11 && next.host) {
        cur = next.host;
      } else if (next && next.nodeType === 1) {
        cur = next;
      } else {
        break;
      }
    }

    if (visCache) {
      if (visible) {
        for (let i = 0; i < chain.length; i += 1) {
          visCache.set(chain[i], true);
        }
      } else if (chain.length > 0) {
        visCache.set(chain[chain.length - 1], false);
        visCache.set(el, false);
      }
    }
    return visible;
  }

  function isOutsideChrome(el, win, visCache) {
    return isElementVisibleInActiveView(el, win, visCache);
  }

  function getRootHostChain(node) {
    const chain = [];
    let cur = node;
    while (cur) {
      chain.unshift(cur);
      const root = cur.getRootNode ? cur.getRootNode() : null;
      if (root && root.host) {
        cur = root.host;
      } else {
        break;
      }
    }
    return chain;
  }

  function compareDomOrder(a, b) {
    if (a === b) return 0;
    if (!a || !b) return 0;
    if (typeof a.compareDocumentPosition === "function") {
      const pos = a.compareDocumentPosition(b);
      if ((pos & 1) === 0) {
        if (pos & 4) return -1;
        if (pos & 2) return 1;
        return 0;
      }
    }
    const chainA = getRootHostChain(a);
    const chainB = getRootHostChain(b);
    const len = Math.min(chainA.length, chainB.length);
    for (let i = 0; i < len; i += 1) {
      if (chainA[i] !== chainB[i]) {
        return compareDomOrder(chainA[i], chainB[i]);
      }
    }
    return chainA.length - chainB.length;
  }

  function isDilAssistantNode(el) {
    if (!el || el.nodeType !== 1) return false;
    return Boolean(
      (el.hasAttribute && el.hasAttribute("data-dil-response")) ||
        /DilResponseRoot/i.test(String(el.className || ""))
    );
  }

  function isDilNode(el) {
    if (!el || el.nodeType !== 1) return false;
    return Boolean(
      isDilAssistantNode(el) ||
        (el.hasAttribute && el.hasAttribute("data-dil-message-id")) ||
        /DilRenderer/i.test(String(el.className || ""))
    );
  }

  function isUserBubbleNode(el) {
    if (!el || el.nodeType !== 1 || !el.hasAttribute) return false;
    return (
      el.hasAttribute("data-user-message-bubble") ||
      el.hasAttribute("data-user-message-has-prompt")
    );
  }

  function isAgentTurnContainer(el) {
    if (!el || el.nodeType !== 1 || !el.querySelector) return false;
    try {
      return Boolean(
        el.querySelector(
          ":scope > [data-chatgpt-agent-turn-start], [data-chatgpt-agent-turn-start]"
        )
      );
    } catch (_err) {
      return Boolean(el.querySelector("[data-chatgpt-agent-turn-start]"));
    }
  }

  function normalizeTextSig(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/[^a-z0-9\u00c0-\u024f]+/g, " ")
      .trim()
      .slice(0, 64);
  }

  function extractStableIdFromEl(el) {
    if (!el || el.nodeType !== 1) return "";
    const directAttrs = [
      "data-dil-message-id",
      "data-message-id",
      "data-turn-id"
    ];
    for (let i = 0; i < directAttrs.length; i += 1) {
      const val = el.getAttribute && el.getAttribute(directAttrs[i]);
      if (val) return "id:" + val;
    }
    if (el.getAttribute) {
      const unitKey = el.getAttribute("data-content-search-unit-key");
      if (unitKey) {
        return "csk:" + unitKey.split(":")[0];
      }
      const testId = el.getAttribute("data-testid") || "";
      if (testId.startsWith("conversation-turn-")) {
        return "tid:" + testId;
      }
    }
    const childMatch =
      el.querySelector &&
      el.querySelector(
        "[data-dil-message-id], [data-message-id], [data-turn-id], [data-content-search-unit-key]"
      );
    if (childMatch) {
      for (let i = 0; i < directAttrs.length; i += 1) {
        const val = childMatch.getAttribute(directAttrs[i]);
        if (val) return "id:" + val;
      }
      const uk = childMatch.getAttribute("data-content-search-unit-key");
      if (uk) return "csk:" + uk.split(":")[0];
    }
    return "";
  }

  function collectHeadings(rootEl, excludedSelector, win, visCache) {
    if (!rootEl || typeof rootEl.querySelectorAll !== "function") {
      return [];
    }
    const raw = queryAllDeep(
      rootEl,
      'h1, h2, h3, h4, [data-d-component="heading"], [role="heading"]'
    );
    const items = [];
    raw.forEach((hEl) => {
      if (
        (hEl.classList && hEl.classList.contains("sr-only")) ||
        hEl.closest(".sr-only, [aria-hidden='true'], pre, code-block")
      ) {
        return;
      }
      if (!isElementVisibleInActiveView(hEl, win, visCache)) {
        return;
      }
      if (excludedSelector && hEl.closest(excludedSelector)) {
        return;
      }
      const text = (hEl.textContent || "").replace(/\s+/g, " ").trim();
      if (!text) return;
      const tagLevel = /^h([1-6])$/i.test(hEl.tagName)
        ? parseInt(hEl.tagName.slice(1), 10)
        : 2;
      items.push({
        level: tagLevel,
        text: text.slice(0, 96),
        el: hEl
      });
    });

    // Fallback for DIL responses that render standalone bold-only <p> section headers
    if (items.length === 0) {
      const paragraphs = queryAllDeep(rootEl, "p");
      paragraphs.forEach((pEl) => {
        if (
          pEl.closest(
            ".sr-only, [aria-hidden='true'], pre, code-block, table, blockquote, li"
          )
        ) {
          return;
        }
        if (!isElementVisibleInActiveView(pEl, win, visCache)) {
          return;
        }
        if (excludedSelector && pEl.closest(excludedSelector)) {
          return;
        }
        const pText = (pEl.textContent || "").replace(/\s+/g, " ").trim();
        if (pText.length < 3 || pText.length > 68) return;
        const strongs = pEl.querySelectorAll("strong, b");
        const singleStrongText =
          strongs.length === 1
            ? (strongs[0].textContent || "").replace(/\s+/g, " ").trim()
            : "";
        const isBoldOnly = Boolean(singleStrongText && singleStrongText === pText);
        if (isBoldOnly || pText.endsWith(":")) {
          items.push({
            level: 2,
            text: pText,
            el: pEl
          });
        }
      });
    }

    return items;
  }

  function pushChatGptRoleMessage(messages, role, containerEl, rootNode, junk, win, visCache) {
    const stableId =
      extractStableIdFromEl(containerEl) || extractStableIdFromEl(rootNode);
    if (role === "user") {
      const userMatches = queryAllDeep(
        rootNode,
        '.whitespace-pre-wrap, .user-message-bubble-color, [data-multiline], [data-message-author-role="user"]'
      );
      const contentEl = userMatches[0] || rootNode;
      const cleanClone = cloneAndStripJunk(contentEl, junk);
      const text = normalizeTextPreserveNewlines(cleanClone);
      if (text) {
        messages.push({
          role: "user",
          el: containerEl,
          contentEl: contentEl,
          stableId: stableId,
          text: text
        });
      }
    } else if (role === "assistant") {
      let contentEl = rootNode;
      if (isAgentTurnContainer(rootNode)) {
        const innerDil = queryAllDeep(
          rootNode,
          '[data-dil-response], [class*="DilResponseRoot"]'
        );
        contentEl = innerDil[0] || rootNode;
      } else if (!isDilNode(rootNode)) {
        const assistantMatches = queryAllDeep(
          rootNode,
          '[data-dil-response], [class*="DilResponseRoot"], .markdown, .prose, [data-message-author-role="assistant"]'
        );
        contentEl = assistantMatches[0] || rootNode;
      }
      const cleanClone = cloneAndStripJunk(contentEl, junk);
      const markdown = Md.nodeToMarkdown(cleanClone);
      const headings = collectHeadings(contentEl, null, win, visCache);
      const codeBlockCount = Md.countCodeBlocks(cleanClone);
      const plainText = cleanClone.textContent || markdown;
      if (markdown || headings.length > 0) {
        messages.push({
          role: "assistant",
          el: containerEl,
          contentEl: contentEl,
          stableId: stableId,
          markdown: markdown,
          headings: headings,
          codeBlockCount: codeBlockCount,
          wordCount: Md.countWords(plainText)
        });
      }
    }
  }

  function inferChatGptRole(container, indexSoFar) {
    if (isUserBubbleNode(container)) {
      return "user";
    }
    if (isAgentTurnContainer(container)) {
      return "assistant";
    }

    const ownTurn = (container.getAttribute("data-turn") || "").toLowerCase();
    if (ownTurn === "user" || ownTurn === "assistant") {
      return ownTurn;
    }
    const turnChild = container.querySelector("[data-turn]");
    if (turnChild) {
      const childTurn = (turnChild.getAttribute("data-turn") || "").toLowerCase();
      if (childTurn === "user" || childTurn === "assistant") {
        return childTurn;
      }
    }

    const ukEl =
      container.hasAttribute &&
      container.hasAttribute("data-content-search-unit-key")
        ? container
        : container.querySelector &&
          container.querySelector("[data-content-search-unit-key]");
    if (ukEl) {
      const uk = (
        ukEl.getAttribute("data-content-search-unit-key") || ""
      ).toLowerCase();
      if (/:user\b/.test(uk)) return "user";
      if (/:assistant\b|:model\b/.test(uk)) return "assistant";
    }

    if (
      isDilAssistantNode(container) ||
      queryAllDeep(
        container,
        '[data-dil-response], [class*="DilResponseRoot"]'
      ).length > 0
    ) {
      return "assistant";
    }

    const srNodes = queryAllDeep(container, "h5.sr-only, h6.sr-only, .sr-only");
    if (srNodes.length > 0) {
      const srText = srNodes.map((n) => n.textContent || "").join(" ");
      if (/you said|dijiste|user/i.test(srText)) return "user";
      if (/chatgpt|assistant/i.test(srText)) return "assistant";
    }

    if (
      queryAllDeep(
        container,
        '.markdown, .prose, [data-testid*="assistant"]'
      ).length > 0
    ) {
      return "assistant";
    }
    if (
      queryAllDeep(
        container,
        '.whitespace-pre-wrap, .user-message-bubble-color, [data-testid="user-message"]'
      ).length > 0
    ) {
      return "user";
    }

    return indexSoFar % 2 === 0 ? "user" : "assistant";
  }

  function extractChatGptMessages(doc, win, visCache) {
    const junk = [
      "button",
      "svg",
      '[data-testid*="action-button"]',
      '[data-testid*="turn-action"]',
      "[data-testid='copy-turn-action-button']",
      "[hidden]",
      "[data-chatgpt-agent-turn-start]",
      ".sr-only",
      "nav",
      "form"
    ];

    const primarySelector = [
      '[data-user-message-bubble="true"]',
      '[data-user-message-has-prompt="true"]',
      "section[data-turn]",
      "article[data-turn]",
      'article[data-testid^="conversation-turn-"]',
      'section[data-testid^="conversation-turn-"]',
      '[data-testid*="conversation-turn"]',
      "[data-message-author-role]",
      "[data-dil-response]",
      '[class*="DilResponseRoot"]',
      "[data-dil-message-id]",
      "[data-message-id]"
    ].join(", ");

    const merged = [];
    const seen = new Set();

    queryAllDeep(doc, primarySelector)
      .filter((node) => isOutsideChrome(node, win, visCache))
      .forEach((node) => {
        if (!seen.has(node)) {
          seen.add(node);
          merged.push(node);
        }
      });

    queryAllDeep(doc, "[data-chatgpt-agent-turn-start]").forEach((marker) => {
      const parent = marker.parentElement;
      if (parent && isOutsideChrome(parent, win, visCache) && !seen.has(parent)) {
        seen.add(parent);
        merged.push(parent);
      }
    });

    if (merged.length === 0) {
      queryAllDeep(
        doc,
        "[data-content-search-unit-key], main article, main section[data-turn-id], [data-turn-id]"
      )
        .filter((node) => isOutsideChrome(node, win, visCache))
        .forEach((node) => {
          if (!seen.has(node)) {
            seen.add(node);
            merged.push(node);
          }
        });
    }

    merged.sort(compareDomOrder);
    const containers = filterOutNested(merged);

    const messages = [];

    containers.forEach((container) => {
      if (isUserBubbleNode(container)) {
        pushChatGptRoleMessage(messages, "user", container, container, junk, win, visCache);
        return;
      }
      if (isAgentTurnContainer(container)) {
        pushChatGptRoleMessage(
          messages,
          "assistant",
          container,
          container,
          junk,
          win,
          visCache
        );
        return;
      }

      const explicitSelector =
        '[data-user-message-bubble="true"], [data-message-author-role], [data-dil-response], [class*="DilResponseRoot"]';
      let msgNodes = [];
      if (
        (container.hasAttribute &&
          container.hasAttribute("data-message-author-role")) ||
        isDilAssistantNode(container)
      ) {
        msgNodes = [container];
      } else {
        msgNodes = filterOutNested(
          queryAllDeep(container, explicitSelector).filter((n) =>
            isOutsideChrome(n, win, visCache)
          )
        );
      }

      if (msgNodes.length > 0) {
        msgNodes.forEach((msgNode) => {
          if (isUserBubbleNode(msgNode)) {
            pushChatGptRoleMessage(messages, "user", container, msgNode, junk, win, visCache);
            return;
          }
          const explicitRole = msgNode.getAttribute
            ? msgNode.getAttribute("data-message-author-role")
            : null;
          const role =
            explicitRole || (isDilAssistantNode(msgNode) ? "assistant" : "user");
          pushChatGptRoleMessage(messages, role, container, msgNode, junk, win, visCache);
        });
      } else {
        const inferredRole = inferChatGptRole(container, messages.length);
        pushChatGptRoleMessage(
          messages,
          inferredRole,
          container,
          container,
          junk,
          win,
          visCache
        );
      }
    });

    return messages;
  }

  function extractGeminiMessages(doc, win, visCache) {
    const junk = [
      "model-thoughts",
      ".thoughts-container",
      ".response-footer",
      ".action-buttons",
      "message-actions",
      ".sources-list",
      "button",
      "mat-icon",
      "svg",
      ".sr-only"
    ];

    let nodes = filterOutNested(
      queryAllDeep(doc, "user-query, model-response").filter((n) =>
        isOutsideChrome(n, win, visCache)
      )
    );
    if (nodes.length === 0) {
      nodes = filterOutNested(
        queryAllDeep(
          doc,
          '[data-test-id="user-query"], [data-test-id="model-response"]'
        ).filter((n) => isOutsideChrome(n, win, visCache))
      );
    }
    if (nodes.length === 0) {
      nodes = filterOutNested(
        queryAllDeep(doc, ".query-content, .response-content").filter((n) =>
          isOutsideChrome(n, win, visCache)
        )
      );
    }

    const messages = [];

    nodes.forEach((node) => {
      const tag = node.tagName.toLowerCase();
      const testId = node.getAttribute("data-test-id") || "";
      const isUser =
        tag === "user-query" ||
        testId === "user-query" ||
        node.classList.contains("query-content");

      if (isUser) {
        const contentEl =
          node.querySelector(
            '.query-text, .query-text-line, .user-query-container, user-query-content, [data-test-id="user-query-text"]'
          ) || node;
        const cleanClone = cloneAndStripJunk(contentEl, junk);
        const text = normalizeTextPreserveNewlines(cleanClone);
        if (text) {
          messages.push({
            role: "user",
            el: node,
            contentEl: contentEl,
            text: text
          });
        }
      } else {
        const contentEl =
          node.querySelector(
            "message-content .markdown, message-content, .markdown-main-panel, .model-response-text, .response-container-content, .markdown"
          ) || node;
        const cleanClone = cloneAndStripJunk(contentEl, junk);
        const markdown = Md.nodeToMarkdown(cleanClone);
        const headings = collectHeadings(
          contentEl,
          "model-thoughts, .thoughts-container",
          win,
          visCache
        );
        const codeBlockCount = Md.countCodeBlocks(cleanClone);
        const plainText = cleanClone.textContent || markdown;
        if (markdown || headings.length > 0) {
          messages.push({
            role: "assistant",
            el: node,
            contentEl: contentEl,
            markdown: markdown,
            headings: headings,
            codeBlockCount: codeBlockCount,
            wordCount: Md.countWords(plainText)
          });
        }
      }
    });

    return messages;
  }

  function extractClaudeMessages(doc, win, visCache) {
    const junk = [
      "button",
      "svg",
      '[data-testid="action-bar"]',
      '[data-testid="message-actions"]',
      ".sr-only",
      "nav"
    ];

    const selector = [
      '[data-testid="user-message"]',
      ".font-user-message",
      '[data-testid="assistant-message"]',
      '[data-testid="chat-message-content"]',
      ".font-claude-response",
      ".font-claude-message",
      "[data-is-streaming] .standard-markdown",
      "[data-is-streaming] .progressive-markdown",
      "[data-is-streaming]"
    ].join(", ");

    const nodes = filterOutNested(
      queryAllDeep(doc, selector).filter((n) => isOutsideChrome(n, win, visCache))
    );
    const messages = [];

    nodes.forEach((node) => {
      const isUser =
        node.matches('[data-testid="user-message"], .font-user-message') ||
        Boolean(node.querySelector('[data-testid="user-message"], .font-user-message'));

      if (isUser) {
        const cleanClone = cloneAndStripJunk(node, junk);
        const text = normalizeTextPreserveNewlines(cleanClone);
        if (text) {
          messages.push({
            role: "user",
            el: node,
            contentEl: node,
            text: text
          });
        }
      } else {
        const contentEl =
          node.querySelector(
            ".standard-markdown, .progressive-markdown, .prose"
          ) || node;
        const cleanClone = cloneAndStripJunk(contentEl, junk);
        const markdown = Md.nodeToMarkdown(cleanClone);
        const headings = collectHeadings(contentEl, null, win, visCache);
        const codeBlockCount = Md.countCodeBlocks(cleanClone);
        const plainText = cleanClone.textContent || markdown;
        if (markdown || headings.length > 0) {
          messages.push({
            role: "assistant",
            el: node,
            contentEl: contentEl,
            markdown: markdown,
            headings: headings,
            codeBlockCount: codeBlockCount,
            wordCount: Md.countWords(plainText)
          });
        }
      }
    });

    return messages;
  }

  function firstCleanMarkdownLine(mdText) {
    const lines = String(mdText || "").split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const stripped = lines[i]
        .replace(/^#{1,6}\s+/, "")
        .replace(/^[-*+>\d.\s]+/, "")
        .replace(/[*_`~]/g, "")
        .trim();
      if (stripped.length >= 3) {
        return stripped.length <= 96
          ? stripped
          : stripped.slice(0, 93).trimEnd() + "...";
      }
    }
    return "";
  }

  function groupMessagesIntoTurns(messages) {
    const turns = [];
    let current = null;

    function pushTurn(promptText, turnEl, stableId) {
      const idx = turns.length + 1;
      current = {
        index: idx,
        key: "turn-" + idx,
        stableId: stableId || "",
        promptText: promptText || "",
        promptPreview: buildPromptPreview(
          promptText,
          "Assistant Message #" + idx
        ),
        assistantMarkdown: "",
        assistantHeadings: [],
        codeBlockCount: 0,
        wordCount: Md.countWords(promptText || ""),
        turnEl: turnEl,
        userEl: promptText ? turnEl : null,
        assistantEl: null,
        assistantContainerEl: null,
        headingEls: []
      };
      turns.push(current);
      return current;
    }

    messages.forEach((msg) => {
      if (msg.role === "user") {
        const uTurn = pushTurn(
          msg.text,
          msg.el,
          msg.stableId || extractStableIdFromEl(msg.el)
        );
        uTurn.userEl = msg.contentEl || msg.el;
      } else if (msg.role === "assistant") {
        if (!current) {
          pushTurn("", msg.el, msg.stableId || extractStableIdFromEl(msg.el));
        }
        if (!current.stableId && msg.stableId) {
          current.stableId = msg.stableId;
        }
        current.assistantContainerEl = current.assistantContainerEl || msg.el;
        current.assistantEl = current.assistantEl || msg.contentEl || msg.el;
        current.assistantMarkdown = current.assistantMarkdown
          ? current.assistantMarkdown + "\n\n" + msg.markdown
          : msg.markdown;
        current.codeBlockCount += msg.codeBlockCount || 0;
        current.wordCount += msg.wordCount || 0;

        (msg.headings || []).forEach((h) => {
          const headingIdx = current.headingEls.length;
          current.headingEls.push(h.el);
          current.assistantHeadings.push({
            level: h.level,
            text: h.text,
            headingIndex: headingIdx
          });
        });

        if (!current.promptText) {
          const derived =
            (current.assistantHeadings[0] && current.assistantHeadings[0].text) ||
            firstCleanMarkdownLine(current.assistantMarkdown);
          if (derived) {
            current.promptPreview = derived;
          }
        }
      }
    });

    const seenStableCounts = new Map();
    turns.forEach((turn) => {
      turn.promptSig = normalizeTextSig(turn.promptText);
      turn.assistantSig = normalizeTextSig(turn.assistantMarkdown);
      let baseId = turn.stableId;
      if (!baseId) {
        const sigBase = turn.promptSig || turn.assistantSig;
        if (sigBase) {
          baseId = "sig:" + sigBase;
        }
      }
      if (baseId) {
        const prevCount = seenStableCounts.get(baseId) || 0;
        const nextCount = prevCount + 1;
        seenStableCounts.set(baseId, nextCount);
        turn.stableId = nextCount > 1 ? baseId + "#" + nextCount : baseId;
      }
    });

    return turns;
  }

  function cleanDocumentTitle(doc, turns) {
    let raw = String((doc && doc.title) || "").trim();
    raw = raw
      .replace(/\s*[-|]\s*(ChatGPT|Claude|Google Gemini|Gemini)$/i, "")
      .trim();

    const genericTitles = new Set([
      "",
      "chatgpt",
      "new chat",
      "claude",
      "gemini",
      "google gemini"
    ]);
    if (!genericTitles.has(raw.toLowerCase())) {
      return raw.slice(0, 120);
    }

    if (turns.length > 0 && turns[0].promptText) {
      return buildPromptPreview(turns[0].promptText, "AI Conversation").slice(
        0,
        80
      );
    }

    return "Untitled Conversation";
  }

  function computeFingerprint(serializable) {
    const parts = [
      serializable.platform || "",
      serializable.url || "",
      serializable.title || "",
      String(serializable.turns.length)
    ];
    serializable.turns.forEach((t) => {
      const hSig = (t.assistantHeadings || [])
        .map((h) => h.text.slice(0, 16))
        .join(",");
      parts.push(
        t.key +
          ":" +
          (t.stableId || "") +
          ":" +
          (t.promptSig || "").slice(0, 24) +
          ":" +
          (t.assistantSig || "").slice(0, 24) +
          ":" +
          t.promptPreview.length +
          ":" +
          t.assistantHeadings.length +
          ":" +
          hSig +
          ":" +
          t.codeBlockCount +
          ":" +
          t.wordCount
      );
    });
    return parts.join("|");
  }

  function extractOutline(doc, options) {
    const opts = options || {};
    const targetDoc = doc || global.document;
    const platform = detectPlatform(targetDoc, opts.overridePlatform);
    if (!platform) {
      return null;
    }

    const win =
      (targetDoc && targetDoc.defaultView) || global;
    const visCache = new Map();

    let messages = [];
    if (platform === "chatgpt") {
      messages = extractChatGptMessages(targetDoc, win, visCache);
    } else if (platform === "gemini") {
      messages = extractGeminiMessages(targetDoc, win, visCache);
    } else if (platform === "claude") {
      messages = extractClaudeMessages(targetDoc, win, visCache);
    }

    const rawTurns = groupMessagesIntoTurns(messages);
    const title = cleanDocumentTitle(targetDoc, rawTurns);
    const rawUrl =
      (targetDoc.location && targetDoc.location.href) ||
      (global.location && global.location.href) ||
      "";
    const cleanUrl = rawUrl.split("#")[0].split("?")[0];

    let totalHeadings = 0;
    let totalCodeBlocks = 0;
    let totalWords = 0;

    const serializableTurns = [];
    const domRefs = new Map();

    rawTurns.forEach((turn) => {
      totalHeadings += turn.assistantHeadings.length;
      totalCodeBlocks += turn.codeBlockCount;
      totalWords += turn.wordCount;

      domRefs.set(turn.key, {
        turnEl: turn.turnEl,
        userEl: turn.userEl,
        assistantEl: turn.assistantEl,
        assistantContainerEl: turn.assistantContainerEl,
        headingEls: turn.headingEls
      });

      serializableTurns.push({
        index: turn.index,
        key: turn.key,
        stableId: turn.stableId,
        promptSig: turn.promptSig,
        assistantSig: turn.assistantSig,
        promptText: turn.promptText,
        promptPreview: turn.promptPreview,
        assistantMarkdown: turn.assistantMarkdown,
        assistantHeadings: turn.assistantHeadings,
        codeBlockCount: turn.codeBlockCount,
        wordCount: turn.wordCount
      });
    });

    const serializable = {
      platform: platform,
      platformLabel: PLATFORM_LABELS[platform],
      url: cleanUrl,
      title: title,
      stats: {
        turns: serializableTurns.length,
        headings: totalHeadings,
        codeBlocks: totalCodeBlocks,
        words: totalWords
      },
      turns: serializableTurns
    };
    serializable.fingerprint = computeFingerprint(serializable);

    return {
      serializable: serializable,
      domRefs: domRefs
    };
  }

  global.ThreadDockAdapters = {
    detectPlatform,
    extractOutline,
    computeFingerprint,
    filterOutNested,
    isElementVisibleInActiveView,
    collectHeadings
  };
})(globalThis);
