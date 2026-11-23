(function (global) {
  "use strict";

  if (global.__THREADDOCK_CONTENT_LOADED__) {
    return;
  }
  global.__THREADDOCK_CONTENT_LOADED__ = true;

  const Adapters = global.ThreadDockAdapters;
  const Md = global.ThreadDockMarkdown;

  let cachedResult = null;
  let cachedUrl = "";
  let virtualTurns = [];
  let nextOrderSeq = 1;
  let lastFingerprint = "";
  let lastDiagUrl = "";
  let lastUrl = global.location ? global.location.href : "";
  let mutationTimer = null;
  let settleTimer = null;
  let scrollThrottleTimer = null;
  let scrollScanTimer = null;
  let activeHighlightEl = null;
  let highlightResetTimer = null;

  function safeSendRuntimeMessage(payload) {
    if (!global.chrome || !global.chrome.runtime || !global.chrome.runtime.sendMessage) {
      return;
    }
    try {
      const p = global.chrome.runtime.sendMessage(payload);
      if (p && typeof p.catch === "function") {
        p.catch(() => {});
      }
    } catch (_err) {
      // Side panel might be closed
    }
  }

  function findScrollContainer(sampleEl) {
    let cur = sampleEl;
    while (
      cur &&
      cur !== global.document &&
      cur !== global.document.documentElement
    ) {
      if (cur.nodeType === 1) {
        const style = global.getComputedStyle
          ? global.getComputedStyle(cur)
          : null;
        const oy = style ? style.overflowY : "";
        if (
          (oy === "auto" || oy === "scroll" || oy === "overlay") &&
          cur.scrollHeight > cur.clientHeight + 40
        ) {
          return cur;
        }
      }
      cur = cur.parentNode || cur.host || null;
    }

    if (global.document && global.document.querySelectorAll) {
      const candidates = global.document.querySelectorAll("main, main div");
      for (let i = 0; i < candidates.length; i += 1) {
        const node = candidates[i];
        const style = global.getComputedStyle
          ? global.getComputedStyle(node)
          : null;
        const oy = style ? style.overflowY : "";
        if (
          (oy === "auto" || oy === "scroll" || oy === "overlay") &&
          node.scrollHeight > node.clientHeight + 40
        ) {
          return node;
        }
      }
    }

    return (
      (global.document &&
        (global.document.scrollingElement || global.document.documentElement)) ||
      null
    );
  }

  function getContainerMetrics(sc) {
    const rootEl =
      global.document &&
      (global.document.scrollingElement || global.document.documentElement);
    if (!sc || sc === rootEl) {
      return {
        scrollTop: global.scrollY || (sc ? sc.scrollTop : 0) || 0,
        topOffset: 0
      };
    }
    return {
      scrollTop: sc.scrollTop || 0,
      topOffset: sc.getBoundingClientRect ? sc.getBoundingClientRect().top : 0
    };
  }

  function measureDocY(el, metrics) {
    if (!el || typeof el.getBoundingClientRect !== "function") return null;
    return Math.round(
      metrics.scrollTop + el.getBoundingClientRect().top - metrics.topOffset
    );
  }

  function getAnyLiveTurnEl() {
    if (!cachedResult || !cachedResult.domRefs) return null;
    const refsList = Array.from(cachedResult.domRefs.values());
    for (let i = 0; i < refsList.length; i += 1) {
      const ref = refsList[i];
      const candidate = ref.turnEl || ref.userEl || ref.assistantEl;
      if (candidate && candidate.isConnected) {
        return candidate;
      }
    }
    return null;
  }

  function matchVirtualTurnIndex(lt, liveDocY, usedIndices) {
    if (lt.stableId) {
      for (let i = 0; i < virtualTurns.length; i += 1) {
        if (!usedIndices.has(i) && virtualTurns[i].stableId === lt.stableId) {
          return i;
        }
      }
    }

    if (lt.promptSig) {
      for (let i = 0; i < virtualTurns.length; i += 1) {
        if (usedIndices.has(i)) continue;
        const entry = virtualTurns[i];
        if (entry.promptSig !== lt.promptSig) continue;
        if (lt.assistantSig && entry.assistantSig) {
          if (entry.assistantSig === lt.assistantSig) return i;
          continue;
        }
        if (
          typeof liveDocY === "number" &&
          typeof entry.docY === "number" &&
          Math.abs(liveDocY - entry.docY) >= 400
        ) {
          continue;
        }
        return i;
      }
    }

    if (lt.assistantSig) {
      for (let i = 0; i < virtualTurns.length; i += 1) {
        if (usedIndices.has(i)) continue;
        const entry = virtualTurns[i];
        if (entry.assistantSig !== lt.assistantSig) continue;
        if (
          !entry.promptSig ||
          !lt.promptSig ||
          entry.promptSig === lt.promptSig
        ) {
          return i;
        }
      }
    }

    return -1;
  }

  function mergeWithVirtualCache(liveResult) {
    const liveSer = liveResult.serializable;
    const liveUrl = liveSer.url || "";
    if (liveUrl !== cachedUrl) {
      cachedUrl = liveUrl;
      virtualTurns = [];
      nextOrderSeq = 1;
    }

    let anyLiveEl = null;
    liveSer.turns.forEach((lt) => {
      if (anyLiveEl) return;
      const r = liveResult.domRefs.get(lt.key);
      if (r) anyLiveEl = r.turnEl || r.userEl || r.assistantEl;
    });
    const sc = findScrollContainer(anyLiveEl);
    const metrics = getContainerMetrics(sc);

    const usedIndices = new Set();

    liveSer.turns.forEach((lt) => {
      const liveRef = liveResult.domRefs.get(lt.key) || {
        turnEl: null,
        userEl: null,
        assistantEl: null,
        headingEls: []
      };
      const primaryEl = liveRef.turnEl || liveRef.userEl || liveRef.assistantEl;
      const liveDocY = measureDocY(primaryEl, metrics);

      const matchIdx = matchVirtualTurnIndex(lt, liveDocY, usedIndices);
      if (matchIdx >= 0) {
        usedIndices.add(matchIdx);
        const entry = virtualTurns[matchIdx];
        if (lt.stableId && (!entry.stableId || entry.stableId.startsWith("sig:"))) {
          entry.stableId = lt.stableId;
        }
        if (
          lt.promptText &&
          (!entry.promptText || lt.promptText.length >= entry.promptText.length)
        ) {
          entry.promptText = lt.promptText;
          entry.promptPreview = lt.promptPreview;
          entry.promptSig = lt.promptSig;
        } else if (!entry.promptText && lt.promptPreview) {
          entry.promptPreview = lt.promptPreview;
        }
        if (lt.assistantMarkdown) {
          entry.assistantMarkdown = lt.assistantMarkdown;
          entry.assistantSig = lt.assistantSig;
          entry.assistantHeadings = lt.assistantHeadings;
          entry.codeBlockCount = lt.codeBlockCount;
        }
        if (lt.wordCount > entry.wordCount || lt.assistantMarkdown) {
          entry.wordCount = lt.wordCount;
        }
        if (typeof liveDocY === "number") {
          entry.docY = liveDocY;
        }
        entry.domRef = liveRef;
      } else {
        const newIdx = virtualTurns.length;
        usedIndices.add(newIdx);
        virtualTurns.push({
          orderSeq: nextOrderSeq++,
          stableId: lt.stableId || "",
          promptSig: lt.promptSig || "",
          assistantSig: lt.assistantSig || "",
          promptText: lt.promptText || "",
          promptPreview: lt.promptPreview || "",
          assistantMarkdown: lt.assistantMarkdown || "",
          assistantHeadings: lt.assistantHeadings || [],
          codeBlockCount: lt.codeBlockCount || 0,
          wordCount: lt.wordCount || 0,
          docY: liveDocY,
          domRef: liveRef
        });
      }
    });

    virtualTurns.sort((a, b) => {
      if (
        typeof a.docY === "number" &&
        typeof b.docY === "number" &&
        a.docY !== b.docY
      ) {
        return a.docY - b.docY;
      }
      return a.orderSeq - b.orderSeq;
    });

    let totalHeadings = 0;
    let totalCodeBlocks = 0;
    let totalWords = 0;
    const mergedTurns = [];
    const mergedDomRefs = new Map();

    virtualTurns.forEach((entry, idx) => {
      const turnNum = idx + 1;
      const key = "turn-" + turnNum;
      totalHeadings += (entry.assistantHeadings || []).length;
      totalCodeBlocks += entry.codeBlockCount || 0;
      totalWords += entry.wordCount || 0;

      const ref = entry.domRef || {
        turnEl: null,
        userEl: null,
        assistantEl: null,
        headingEls: []
      };
      mergedDomRefs.set(
        key,
        Object.assign({}, ref, { docY: entry.docY })
      );

      mergedTurns.push({
        index: turnNum,
        key: key,
        stableId: entry.stableId,
        promptSig: entry.promptSig,
        assistantSig: entry.assistantSig,
        promptText: entry.promptText,
        promptPreview: entry.promptPreview || "Turn #" + turnNum,
        assistantMarkdown: entry.assistantMarkdown,
        assistantHeadings: entry.assistantHeadings,
        codeBlockCount: entry.codeBlockCount,
        wordCount: entry.wordCount
      });
    });

    let finalTitle = liveSer.title;
    if (
      (!finalTitle || finalTitle === "Untitled Conversation") &&
      mergedTurns.length > 0 &&
      mergedTurns[0].promptText
    ) {
      finalTitle = mergedTurns[0].promptPreview.slice(0, 80);
    }

    const mergedSer = {
      platform: liveSer.platform,
      platformLabel: liveSer.platformLabel,
      url: liveSer.url,
      title: finalTitle,
      stats: {
        turns: mergedTurns.length,
        headings: totalHeadings,
        codeBlocks: totalCodeBlocks,
        words: totalWords
      },
      turns: mergedTurns
    };
    mergedSer.fingerprint = Adapters.computeFingerprint
      ? Adapters.computeFingerprint(mergedSer)
      : liveSer.fingerprint;

    return {
      serializable: mergedSer,
      domRefs: mergedDomRefs
    };
  }

  function scanNow(forceEmit) {
    let liveResult = null;
    try {
      liveResult = Adapters.extractOutline(global.document);
    } catch (err) {
      console.warn("[ThreadDock] scan error:", err);
      return null;
    }
    if (!liveResult) return null;

    const result = mergeWithVirtualCache(liveResult);
    cachedResult = result;

    if (
      liveResult.serializable.turns.length === 0 &&
      virtualTurns.length === 0 &&
      result.serializable.url &&
      result.serializable.url !== lastDiagUrl
    ) {
      lastDiagUrl = result.serializable.url;
      try {
        console.info("[ThreadDock] 0 turns detected on", result.serializable.url, {
          dil: global.document.querySelectorAll(
            "[data-dil-response], [class*='DilResponseRoot']"
          ).length,
          bubbles: global.document.querySelectorAll(
            "[data-user-message-bubble]"
          ).length,
          agentStarts: global.document.querySelectorAll(
            "[data-chatgpt-agent-turn-start]"
          ).length,
          turns: global.document.querySelectorAll(
            "[data-turn], [data-testid*='conversation-turn']"
          ).length,
          roles: global.document.querySelectorAll("[data-message-author-role]").length,
          msgIds: global.document.querySelectorAll(
            "[data-message-id], [data-dil-message-id]"
          ).length,
          articles: global.document.querySelectorAll("main article, main section").length,
          iframes: global.document.querySelectorAll("iframe").length
        });
      } catch (_diagErr) {
        // Ignore logging issues safely
      }
    }

    if (forceEmit || result.serializable.fingerprint !== lastFingerprint) {
      lastFingerprint = result.serializable.fingerprint;
      safeSendRuntimeMessage({
        type: "TD_OUTLINE_UPDATED",
        payload: result.serializable
      });
    }
    return result;
  }

  function scheduleScan() {
    if (mutationTimer) clearTimeout(mutationTimer);
    if (settleTimer) clearTimeout(settleTimer);

    mutationTimer = setTimeout(() => {
      mutationTimer = null;
      scanNow(false);
    }, 450);

    // Trailing check to catch settled prose/streaming ends
    settleTimer = setTimeout(() => {
      settleTimer = null;
      scanNow(false);
    }, 1200);
  }

  function highlightElement(targetEl) {
    if (!targetEl) return;
    if (activeHighlightEl) {
      activeHighlightEl.classList.remove("td-jump-highlight");
    }
    if (highlightResetTimer) {
      clearTimeout(highlightResetTimer);
    }
    activeHighlightEl = targetEl;
    // Force clean reflow so repeat jumps replay the highlight
    void targetEl.offsetWidth;
    targetEl.classList.add("td-jump-highlight");
    highlightResetTimer = setTimeout(() => {
      if (activeHighlightEl) {
        activeHighlightEl.classList.remove("td-jump-highlight");
        activeHighlightEl = null;
      }
    }, 1800);
  }

  function resolveTargetEl(turnKey, headingIndex) {
    if (!cachedResult || !cachedResult.domRefs) return null;
    const refs = cachedResult.domRefs.get(turnKey);
    if (!refs) return null;
    if (
      typeof headingIndex === "number" &&
      headingIndex >= 0 &&
      refs.headingEls &&
      refs.headingEls[headingIndex]
    ) {
      return refs.headingEls[headingIndex];
    }
    return refs.userEl || refs.turnEl || refs.assistantEl || null;
  }

  function scrollToTarget(turnKey, headingIndex) {
    let targetEl = resolveTargetEl(turnKey, headingIndex);
    if (!cachedResult || !targetEl || !targetEl.isConnected) {
      scanNow(false);
      targetEl = resolveTargetEl(turnKey, headingIndex);
    }

    const isHeadingJump =
      typeof headingIndex === "number" && headingIndex >= 0;

    if (
      targetEl &&
      targetEl.isConnected &&
      typeof targetEl.scrollIntoView === "function"
    ) {
      targetEl.scrollIntoView({
        behavior: "smooth",
        block: isHeadingJump ? "center" : "start"
      });
      highlightElement(targetEl);
      return true;
    }

    // Virtualized off-screen fallback: jump scrollContainer near remembered docY and re-attach
    const refs =
      cachedResult && cachedResult.domRefs
        ? cachedResult.domRefs.get(turnKey)
        : null;
    const cachedDocY = refs && typeof refs.docY === "number" ? refs.docY : null;
    if (cachedDocY === null) {
      return false;
    }

    const sc = findScrollContainer(getAnyLiveTurnEl());
    if (!sc || typeof sc.scrollTo !== "function") {
      return false;
    }

    sc.scrollTo({
      top: Math.max(0, cachedDocY - 80),
      behavior: "smooth"
    });
    setTimeout(() => {
      scanNow(false);
      const remounted = resolveTargetEl(turnKey, headingIndex);
      if (
        remounted &&
        remounted.isConnected &&
        typeof remounted.scrollIntoView === "function"
      ) {
        remounted.scrollIntoView({
          behavior: "smooth",
          block: isHeadingJump ? "center" : "start"
        });
        highlightElement(remounted);
      }
    }, 450);
    return true;
  }

  function resolveEdgeEl(edge) {
    if (
      !cachedResult ||
      !cachedResult.serializable ||
      !cachedResult.serializable.turns.length
    ) {
      return null;
    }
    const turns = cachedResult.serializable.turns;
    const pickedTurn = edge === "bottom" ? turns[turns.length - 1] : turns[0];
    const refs = cachedResult.domRefs.get(pickedTurn.key);
    if (!refs) return null;
    return edge === "bottom"
      ? refs.assistantEl || refs.turnEl || refs.userEl || null
      : refs.turnEl || refs.userEl || null;
  }

  function scrollToEdge(edge) {
    const sc = findScrollContainer(getAnyLiveTurnEl());
    if (
      sc &&
      typeof sc.scrollTo === "function" &&
      sc.scrollHeight > sc.clientHeight + 40
    ) {
      sc.scrollTo({
        top: edge === "bottom" ? sc.scrollHeight : 0,
        behavior: "smooth"
      });
      setTimeout(() => scanNow(false), 500);
      return true;
    }

    let targetEl = resolveEdgeEl(edge);
    if (!cachedResult || !targetEl || !targetEl.isConnected) {
      scanNow(false);
      targetEl = resolveEdgeEl(edge);
    }
    if (!targetEl || typeof targetEl.scrollIntoView !== "function") {
      return false;
    }

    targetEl.scrollIntoView({
      behavior: "smooth",
      block: edge === "bottom" ? "end" : "start"
    });
    return true;
  }

  function detectVisibleTurnKey() {
    if (!cachedResult || !cachedResult.serializable.turns.length) return null;
    const threshold = (global.innerHeight || 800) * 0.42;
    let candidate = null;

    cachedResult.serializable.turns.forEach((turn) => {
      const refs = cachedResult.domRefs.get(turn.key);
      const el = refs && (refs.turnEl || refs.userEl || refs.assistantEl);
      if (!el || !el.isConnected || typeof el.getBoundingClientRect !== "function") {
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.top <= threshold && rect.bottom > 32) {
        candidate = turn.key;
      }
    });

    return candidate;
  }

  function initObservers() {
    if (global.document && global.document.body && typeof MutationObserver === "function") {
      const observer = new MutationObserver(() => {
        scheduleScan();
      });
      observer.observe(global.document.body, {
        childList: true,
        subtree: true
      });
    }

    setInterval(() => {
      const currentHref = global.location ? global.location.href : "";
      if (currentHref !== lastUrl) {
        lastUrl = currentHref;
        lastFingerprint = "";
        setTimeout(() => scanNow(true), 350);
        setTimeout(() => scanNow(false), 1400);
      }
    }, 1200);

    if (global.document && global.document.addEventListener) {
      global.document.addEventListener(
        "scroll",
        () => {
          if (!scrollThrottleTimer) {
            scrollThrottleTimer = setTimeout(() => {
              scrollThrottleTimer = null;
              const activeKey = detectVisibleTurnKey();
              if (activeKey) {
                safeSendRuntimeMessage({
                  type: "TD_ACTIVE_TURN",
                  turnKey: activeKey
                });
              }
            }, 180);
          }

          if (scrollScanTimer) clearTimeout(scrollScanTimer);
          scrollScanTimer = setTimeout(() => {
            scrollScanTimer = null;
            scanNow(false);
          }, 500);
        },
        { capture: true, passive: true }
      );
    }

    setTimeout(() => scanNow(true), 300);
  }

  if (global.chrome && global.chrome.runtime && global.chrome.runtime.onMessage) {
    global.chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message || !message.type) return false;

      if (message.type === "TD_PING") {
        sendResponse({
          ok: true,
          platform: Adapters.detectPlatform(global.document)
        });
        return false;
      }

      if (message.type === "TD_GET_OUTLINE") {
        const res = scanNow(false);
        sendResponse({
          ok: Boolean(res),
          data: res ? res.serializable : null
        });
        return false;
      }

      if (message.type === "TD_SCROLL_TO") {
        const ok = scrollToTarget(message.turnKey, message.headingIndex);
        sendResponse({ ok: ok });
        return false;
      }

      if (message.type === "TD_SCROLL_EDGE") {
        const ok = scrollToEdge(message.edge);
        sendResponse({ ok: ok });
        return false;
      }

      if (message.type === "TD_COPY_TURN") {
        const res = scanNow(false);
        if (!res) {
          sendResponse({ ok: false });
          return false;
        }
        const turn = res.serializable.turns.find(
          (t) => t.key === message.turnKey
        );
        if (!turn) {
          sendResponse({ ok: false });
          return false;
        }
        const md = Md.buildTurnMarkdown(turn, {
          includeUser: message.includeUser !== false,
          includeAssistant: message.includeAssistant !== false,
          labels: message.labels
        });
        sendResponse({ ok: true, markdown: md });
        return false;
      }

      if (message.type === "TD_BUILD_EXPORT") {
        const res = scanNow(false);
        if (!res) {
          sendResponse({ ok: false, markdown: "", data: null });
          return false;
        }
        const markdown = Md.buildExportMarkdown(res.serializable, {
          includeFrontmatter:
            !message.options || message.options.includeFrontmatter !== false,
          includeUser:
            !message.options || message.options.includeUser !== false,
          includeAssistant:
            !message.options || message.options.includeAssistant !== false,
          onlyStarred: Boolean(message.options && message.options.onlyStarred),
          starredKeys: message.starredKeys || [],
          labels: message.labels
        });
        sendResponse({
          ok: true,
          markdown: markdown,
          data: res.serializable
        });
        return false;
      }

      return false;
    });
  }

  initObservers();
})(globalThis);
