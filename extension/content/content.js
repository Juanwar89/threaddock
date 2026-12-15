(function (global) {
  "use strict";

  if (global.__THREADDOCK_CONTENT_LOADED__) {
    return;
  }
  global.__THREADDOCK_CONTENT_LOADED__ = true;

  const Adapters = global.ThreadDockAdapters;
  const Md = global.ThreadDockMarkdown;

  const elementOwnerConv = new WeakMap();

  let cachedResult = null;
  let cachedUrl = "";
  let virtualTurns = [];
  let nextOrderSeq = 1;
  let scanSeq = 0;
  let lastFingerprint = "";
  let lastDiagUrl = "";
  let lastUrl = global.location ? global.location.href : "";
  let mutationTimer = null;
  let settleTimer = null;
  let transitionTimers = [];
  let scrollThrottleTimer = null;
  let scrollScanTimer = null;
  let activeHighlightEl = null;
  let highlightResetTimer = null;
  let activeScrollSeq = 0;
  let scrollVerifyTimer = null;
  let scrollSettleTimer = null;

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

  function normalizeConvKey(rawUrl) {
    const str = String(rawUrl || "").trim();
    if (!str) return "";
    try {
      const u = new URL(str);
      let host = u.hostname.toLowerCase();
      if (host === "chat.openai.com") host = "chatgpt.com";
      let path = u.pathname || "/";
      if (path.length > 1 && path.endsWith("/")) {
        path = path.slice(0, -1);
      }
      return u.protocol + "//" + host + path;
    } catch (_err) {
      return str.split("#")[0].split("?")[0];
    }
  }

  function isRootNewChatUrl(convKey) {
    if (!convKey) return true;
    try {
      const u = new URL(convKey);
      const p = (u.pathname || "/").toLowerCase();
      return (
        p === "/" ||
        p === "/new" ||
        p === "/app" ||
        p === "/chat"
      );
    } catch (_err) {
      return false;
    }
  }

  function cancelTransitionTimers() {
    while (transitionTimers.length > 0) {
      clearTimeout(transitionTimers.pop());
    }
  }

  function scheduleTransitionScans() {
    cancelTransitionTimers();
    [140, 380, 850, 1600, 2600].forEach((delayMs) => {
      const tid = setTimeout(() => {
        scanNow(false);
      }, delayMs);
      transitionTimers.push(tid);
    });
  }

  function cancelActiveScrollTimers() {
    activeScrollSeq += 1;
    if (scrollVerifyTimer) {
      clearTimeout(scrollVerifyTimer);
      scrollVerifyTimer = null;
    }
    if (scrollSettleTimer) {
      clearTimeout(scrollSettleTimer);
      scrollSettleTimer = null;
    }
  }

  function isElementLiveAndVisible(el) {
    if (!el || !el.isConnected) return false;
    if (Adapters && typeof Adapters.isElementVisibleInActiveView === "function") {
      return Adapters.isElementVisibleInActiveView(el, global);
    }
    return true;
  }

  function resolveBoxElement(el) {
    if (!isElementLiveAndVisible(el)) return null;
    if (typeof el.getClientRects === "function") {
      const rects = el.getClientRects();
      if (rects && rects.length > 0) {
        return el;
      }
      if (el.querySelectorAll) {
        const descendants = el.querySelectorAll("*");
        for (let i = 0; i < descendants.length; i += 1) {
          const child = descendants[i];
          if (!isElementLiveAndVisible(child)) continue;
          const cRects =
            typeof child.getClientRects === "function"
              ? child.getClientRects()
              : null;
          if (cRects && cRects.length > 0) {
            return child;
          }
        }
      }
      return null;
    }
    return el;
  }

  function isScrollableNode(node, minDelta) {
    if (!node || node.nodeType !== 1 || !isElementLiveAndVisible(node)) {
      return false;
    }
    const delta = typeof minDelta === "number" ? minDelta : 12;
    if (node.scrollHeight <= node.clientHeight + delta) {
      return false;
    }
    const style = global.getComputedStyle
      ? global.getComputedStyle(node)
      : null;
    const oy = style ? style.overflowY : "";
    if (oy === "auto" || oy === "scroll" || oy === "overlay") {
      return true;
    }
    return node.scrollTop > 0 && oy !== "hidden" && oy !== "clip";
  }

  function findScrollContainer(sampleEl) {
    let cur = sampleEl;
    while (
      cur &&
      cur !== global.document &&
      cur !== global.document.documentElement &&
      cur !== global.document.body
    ) {
      if (isScrollableNode(cur, 8)) {
        return cur;
      }
      const next = cur.parentNode || cur.host || null;
      cur = next && next.nodeType === 11 && next.host ? next.host : next;
    }

    if (global.document && global.document.querySelectorAll) {
      const candidates = global.document.querySelectorAll(
        '[data-scroll-root], [class*="overflow-y-auto"], main, [role="main"], main div'
      );
      let bestNode = null;
      let bestHeight = 0;
      for (let i = 0; i < candidates.length; i += 1) {
        const node = candidates[i];
        if (!isScrollableNode(node, 16)) continue;
        if (node.clientHeight < 100) continue;
        if (node.clientHeight >= bestHeight) {
          bestHeight = node.clientHeight;
          bestNode = node;
        }
      }
      if (bestNode) {
        return bestNode;
      }
    }

    return (
      (global.document &&
        (global.document.scrollingElement || global.document.documentElement)) ||
      null
    );
  }

  function isRootScrollContainer(sc) {
    if (!sc || !global.document) return true;
    return (
      sc === global.document.scrollingElement ||
      sc === global.document.documentElement ||
      sc === global.document.body
    );
  }

  function getScrollTopOf(sc) {
    if (isRootScrollContainer(sc)) {
      return (
        (typeof global.scrollY === "number" ? global.scrollY : 0) ||
        (sc ? sc.scrollTop : 0) ||
        0
      );
    }
    return sc.scrollTop || 0;
  }

  function getViewportHeightOf(sc) {
    if (isRootScrollContainer(sc)) {
      return global.innerHeight || (sc ? sc.clientHeight : 800) || 800;
    }
    return sc.clientHeight || global.innerHeight || 800;
  }

  function getMaxScrollTopOf(sc) {
    if (!sc) return 0;
    const vh = getViewportHeightOf(sc);
    return Math.max(0, (sc.scrollHeight || 0) - vh);
  }

  function performContainerScroll(sc, targetTop, behavior) {
    const clampedTop = Math.max(0, Math.round(targetTop));
    const mode = behavior || "smooth";
    if (isRootScrollContainer(sc)) {
      if (typeof global.scrollTo === "function") {
        try {
          global.scrollTo({ top: clampedTop, behavior: mode });
          return;
        } catch (_err) {
          global.scrollTo(0, clampedTop);
          return;
        }
      }
      if (sc) sc.scrollTop = clampedTop;
      return;
    }

    if (typeof sc.scrollTo === "function") {
      try {
        sc.scrollTo({ top: clampedTop, behavior: mode });
      } catch (_err) {
        sc.scrollTop = clampedTop;
      }
    } else {
      sc.scrollTop = clampedTop;
    }
    if (mode === "auto") {
      sc.scrollTop = clampedTop;
    }
  }

  function getContainerMetrics(sc) {
    if (isRootScrollContainer(sc)) {
      return {
        scrollTop: getScrollTopOf(sc),
        topOffset: 0
      };
    }
    return {
      scrollTop: sc.scrollTop || 0,
      topOffset: sc.getBoundingClientRect ? sc.getBoundingClientRect().top : 0
    };
  }

  function measureDocY(el, metrics) {
    const box = resolveBoxElement(el);
    if (!box || typeof box.getBoundingClientRect !== "function") return null;
    return Math.round(
      metrics.scrollTop + box.getBoundingClientRect().top - metrics.topOffset
    );
  }

  function measureDocBottomY(el, metrics) {
    const box = resolveBoxElement(el);
    if (!box || typeof box.getBoundingClientRect !== "function") return null;
    return Math.round(
      metrics.scrollTop + box.getBoundingClientRect().bottom - metrics.topOffset
    );
  }

  function getAnyLiveTurnEl() {
    if (!cachedResult || !cachedResult.domRefs) return null;
    const refsList = Array.from(cachedResult.domRefs.values());
    for (let i = 0; i < refsList.length; i += 1) {
      const ref = refsList[i];
      const candidate =
        resolveBoxElement(ref.turnEl) ||
        resolveBoxElement(ref.userEl) ||
        resolveBoxElement(ref.assistantEl);
      if (candidate) {
        return candidate;
      }
    }
    return null;
  }

  function isStaleCrossChatRef(liveRef, liveConvKey) {
    if (!liveRef || !liveConvKey) return false;
    const nodes = [liveRef.turnEl, liveRef.userEl, liveRef.assistantEl];
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      if (!node || typeof node !== "object") continue;
      const owner = elementOwnerConv.get(node);
      if (owner && !isRootNewChatUrl(owner) && owner !== liveConvKey) {
        return true;
      }
    }
    return false;
  }

  function stampRefOwner(liveRef, liveConvKey) {
    if (!liveRef || !liveConvKey || isRootNewChatUrl(liveConvKey)) return;
    [liveRef.turnEl, liveRef.userEl, liveRef.assistantEl].forEach((node) => {
      if (node && typeof node === "object" && !elementOwnerConv.has(node)) {
        elementOwnerConv.set(node, liveConvKey);
      }
    });
  }

  function matchVirtualTurnIndex(lt, liveRef, liveDocY, usedIndices) {
    if (liveRef) {
      for (let i = 0; i < virtualTurns.length; i += 1) {
        if (usedIndices.has(i)) continue;
        const prevRef = virtualTurns[i].domRef;
        if (!prevRef) continue;
        if (
          (liveRef.userEl && prevRef.userEl === liveRef.userEl) ||
          (liveRef.turnEl && prevRef.turnEl === liveRef.turnEl) ||
          (liveRef.assistantContainerEl &&
            prevRef.assistantContainerEl === liveRef.assistantContainerEl)
        ) {
          return i;
        }
      }
    }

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
          Math.abs(liveDocY - entry.docY) >= 450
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
    scanSeq += 1;
    const currentScanId = scanSeq;
    const liveSer = liveResult.serializable;
    const liveConvKey = normalizeConvKey(liveSer.url || "");

    if (liveConvKey !== cachedUrl) {
      const upgradingNewChat =
        isRootNewChatUrl(cachedUrl) &&
        !isRootNewChatUrl(liveConvKey) &&
        cachedUrl.split("/").slice(0, 3).join("/") ===
          liveConvKey.split("/").slice(0, 3).join("/");
      cachedUrl = liveConvKey;
      if (!upgradingNewChat) {
        virtualTurns = [];
        nextOrderSeq = 1;
        cancelActiveScrollTimers();
      }
    }

    // Filter out any leftover DOM nodes belonging to a previous SPA conversation
    const validLiveTurns = [];
    let filteredStaleCount = 0;
    liveSer.turns.forEach((lt) => {
      const liveRef = liveResult.domRefs.get(lt.key);
      if (isStaleCrossChatRef(liveRef, liveConvKey)) {
        filteredStaleCount += 1;
        return;
      }
      stampRefOwner(liveRef, liveConvKey);
      validLiveTurns.push(lt);
    });

    if (filteredStaleCount > 0 && validLiveTurns.length === 0) {
      scheduleTransitionScans();
    }

    let anyLiveEl = null;
    for (let i = 0; i < validLiveTurns.length; i += 1) {
      const r = liveResult.domRefs.get(validLiveTurns[i].key);
      if (r) {
        anyLiveEl =
          resolveBoxElement(r.turnEl) ||
          resolveBoxElement(r.userEl) ||
          resolveBoxElement(r.assistantEl);
        if (anyLiveEl) break;
      }
    }

    const sc = findScrollContainer(anyLiveEl);
    const metrics = getContainerMetrics(sc);

    const usedIndices = new Set();
    let minLiveDocY = Infinity;
    let maxLiveBottomY = -Infinity;

    validLiveTurns.forEach((lt, liveOrderIdx) => {
      const liveRef = liveResult.domRefs.get(lt.key) || {
        turnEl: null,
        userEl: null,
        assistantEl: null,
        headingEls: []
      };
      const primaryEl =
        liveRef.userEl || liveRef.turnEl || liveRef.assistantContainerEl || liveRef.assistantEl;
      const liveDocY = measureDocY(primaryEl, metrics);
      const bottomCandidates = [
        measureDocBottomY(liveRef.assistantContainerEl, metrics),
        measureDocBottomY(liveRef.assistantEl, metrics),
        measureDocBottomY(liveRef.turnEl, metrics),
        measureDocBottomY(liveRef.userEl, metrics)
      ].filter((v) => typeof v === "number");
      const liveBottomY =
        bottomCandidates.length > 0 ? Math.max.apply(null, bottomCandidates) : null;

      if (typeof liveDocY === "number" && liveDocY < minLiveDocY) {
        minLiveDocY = liveDocY;
      }
      if (typeof liveBottomY === "number" && liveBottomY > maxLiveBottomY) {
        maxLiveBottomY = liveBottomY;
      } else if (typeof liveDocY === "number" && liveDocY > maxLiveBottomY) {
        maxLiveBottomY = liveDocY;
      }

      const matchIdx = matchVirtualTurnIndex(lt, liveRef, liveDocY, usedIndices);
      if (matchIdx >= 0) {
        usedIndices.add(matchIdx);
        const entry = virtualTurns[matchIdx];
        if (lt.stableId) {
          entry.stableId = lt.stableId;
        }
        if (lt.promptText) {
          entry.promptText = lt.promptText;
          entry.promptPreview = lt.promptPreview;
          entry.promptSig = lt.promptSig;
        } else if (lt.promptPreview && !entry.promptText) {
          entry.promptPreview = lt.promptPreview;
        }
        if (lt.assistantMarkdown || (lt.assistantHeadings && lt.assistantHeadings.length > 0)) {
          entry.assistantMarkdown = lt.assistantMarkdown;
          entry.assistantSig = lt.assistantSig;
          entry.assistantHeadings = lt.assistantHeadings;
          entry.codeBlockCount = lt.codeBlockCount;
        }
        if (lt.wordCount > 0) {
          entry.wordCount = lt.wordCount;
        }
        if (typeof liveDocY === "number") {
          entry.docY = liveDocY;
        }
        entry.domRef = liveRef;
        entry.lastSeenScanId = currentScanId;
        entry.liveDomOrder = liveOrderIdx;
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
          domRef: liveRef,
          lastSeenScanId: currentScanId,
          liveDomOrder: liveOrderIdx
        });
      }
    });

    // Prune disconnected/hidden zombie turns unless genuinely virtualized outside the mounted scroll window
    const scrollHeight = sc ? sc.scrollHeight || 0 : 0;
    const viewportHeight = getViewportHeightOf(sc);
    const canBeVirtualized =
      validLiveTurns.length > 0 && scrollHeight > viewportHeight + 280;

    virtualTurns = virtualTurns.filter((entry) => {
      if (entry.lastSeenScanId === currentScanId) {
        return true;
      }
      if (!canBeVirtualized) {
        return false;
      }
      const ref = entry.domRef;
      const rawNode = ref && (ref.turnEl || ref.userEl || ref.assistantEl);
      if (rawNode && rawNode.isConnected && !isElementLiveAndVisible(rawNode)) {
        // Still in DOM but hidden (e.g. React <Activity mode="hidden"> or inactive branch)
        return false;
      }
      if (typeof entry.docY !== "number" || entry.docY < 0) {
        return false;
      }
      const hasUnmountedTopGap =
        Number.isFinite(minLiveDocY) && minLiveDocY > 320;
      const hasUnmountedBottomGap =
        Number.isFinite(maxLiveBottomY) && scrollHeight - maxLiveBottomY > 320;
      const isVirtualizedAbove =
        hasUnmountedTopGap && entry.docY < minLiveDocY - 220;
      const isVirtualizedBelow =
        hasUnmountedBottomGap &&
        entry.docY > maxLiveBottomY + 220 &&
        entry.docY <= scrollHeight;
      return isVirtualizedAbove || isVirtualizedBelow;
    });

    virtualTurns.sort((a, b) => {
      const aLive = a.lastSeenScanId === currentScanId;
      const bLive = b.lastSeenScanId === currentScanId;
      if (aLive && bLive) {
        return a.liveDomOrder - b.liveDomOrder;
      }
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
    if (filteredStaleCount > 0 && mergedTurns.length === 0) {
      finalTitle = "Untitled Conversation";
    } else if (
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
    }, 360);

    settleTimer = setTimeout(() => {
      settleTimer = null;
      scanNow(false);
    }, 1050);
  }

  function highlightElement(targetEl) {
    const box = resolveBoxElement(targetEl) || targetEl;
    if (!box || !box.classList) return;
    if (activeHighlightEl && activeHighlightEl.classList) {
      activeHighlightEl.classList.remove("td-jump-highlight");
    }
    if (highlightResetTimer) {
      clearTimeout(highlightResetTimer);
    }
    activeHighlightEl = box;
    void box.offsetWidth;
    box.classList.add("td-jump-highlight");
    highlightResetTimer = setTimeout(() => {
      if (activeHighlightEl && activeHighlightEl.classList) {
        activeHighlightEl.classList.remove("td-jump-highlight");
        activeHighlightEl = null;
      }
    }, 1800);
  }

  function normalizeHeadingLookup(text) {
    return String(text || "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function findMatchedTurn(req) {
    if (!cachedResult || !cachedResult.serializable) return null;
    const turns = cachedResult.serializable.turns || [];
    if (turns.length === 0) return null;

    if (req.turnKey) {
      const byKey = turns.find((t) => t.key === req.turnKey);
      if (byKey) {
        const idMatches =
          !req.stableId || !byKey.stableId || byKey.stableId === req.stableId;
        const sigMatches =
          !req.promptSig || !byKey.promptSig || byKey.promptSig === req.promptSig;
        if (idMatches && sigMatches) {
          return byKey;
        }
      }
    }

    if (req.stableId) {
      const byId = turns.find((t) => t.stableId === req.stableId);
      if (byId) return byId;
    }

    if (req.promptSig) {
      const bySig = turns.find((t) => t.promptSig === req.promptSig);
      if (bySig) return bySig;
    }

    if (req.promptPreview) {
      const cleanPrev = String(req.promptPreview).trim().toLowerCase();
      const byPrev = turns.find(
        (t) => String(t.promptPreview || "").trim().toLowerCase() === cleanPrev
      );
      if (byPrev) return byPrev;
    }

    if (req.turnKey) {
      return turns.find((t) => t.key === req.turnKey) || null;
    }
    return null;
  }

  function resolveTargetFromCache(req, allowTurnFallbackForHeading) {
    if (!cachedResult || !cachedResult.domRefs) return null;
    const matchedTurn = findMatchedTurn(req);
    if (!matchedTurn) return null;

    const refs = cachedResult.domRefs.get(matchedTurn.key);
    if (!refs) return null;

    const isHeadingJump =
      typeof req.headingIndex === "number" && req.headingIndex >= 0;

    if (isHeadingJump) {
      const wantedText = normalizeHeadingLookup(req.headingText);
      const cachedHeading =
        refs.headingEls && refs.headingEls[req.headingIndex]
          ? resolveBoxElement(refs.headingEls[req.headingIndex])
          : null;

      if (cachedHeading) {
        if (
          !wantedText ||
          normalizeHeadingLookup(cachedHeading.textContent).includes(
            wantedText.slice(0, 32)
          )
        ) {
          return {
            el: cachedHeading,
            turnKey: matchedTurn.key,
            refs: refs
          };
        }
      }

      // Live re-query inside outer assistant container if React re-rendered inner markdown nodes
      const searchRoots = [
        refs.assistantContainerEl,
        refs.assistantEl,
        refs.turnEl
      ];
      for (let rIdx = 0; rIdx < searchRoots.length; rIdx += 1) {
        const searchRoot = searchRoots[rIdx];
        if (
          !searchRoot ||
          !isElementLiveAndVisible(searchRoot) ||
          !Adapters ||
          typeof Adapters.collectHeadings !== "function"
        ) {
          continue;
        }
        const freshHeadings = Adapters.collectHeadings(
          searchRoot,
          null,
          global,
          new Map()
        );
        if (freshHeadings.length === 0) continue;

        if (wantedText) {
          const exact = freshHeadings.find(
            (h) => normalizeHeadingLookup(h.text) === wantedText
          );
          const partial =
            exact ||
            freshHeadings.find((h) =>
              normalizeHeadingLookup(h.text).includes(wantedText.slice(0, 28))
            );
          if (partial && resolveBoxElement(partial.el)) {
            return {
              el: resolveBoxElement(partial.el),
              turnKey: matchedTurn.key,
              refs: refs
            };
          }
        }
        if (
          freshHeadings[req.headingIndex] &&
          resolveBoxElement(freshHeadings[req.headingIndex].el)
        ) {
          return {
            el: resolveBoxElement(freshHeadings[req.headingIndex].el),
            turnKey: matchedTurn.key,
            refs: refs
          };
        }
      }

      if (!allowTurnFallbackForHeading) {
        return {
          el: null,
          turnKey: matchedTurn.key,
          refs: refs
        };
      }
    }

    const turnBox =
      resolveBoxElement(refs.userEl) ||
      resolveBoxElement(refs.turnEl) ||
      resolveBoxElement(refs.assistantEl);
    if (turnBox) {
      return {
        el: turnBox,
        turnKey: matchedTurn.key,
        refs: refs
      };
    }

    return {
      el: null,
      turnKey: matchedTurn.key,
      refs: refs
    };
  }

  function computeDesiredScrollTop(sc, boxEl, isHeadingJump) {
    const viewportH = getViewportHeightOf(sc);
    const headerPad = isHeadingJump
      ? Math.min(150, Math.max(82, Math.round(viewportH * 0.22)))
      : 76;
    const scTop = isRootScrollContainer(sc)
      ? 0
      : sc.getBoundingClientRect
      ? sc.getBoundingClientRect().top
      : 0;
    const elTop = boxEl.getBoundingClientRect().top;
    const currentTop = getScrollTopOf(sc);
    const maxTop = getMaxScrollTopOf(sc);
    const rawTarget = currentTop + (elTop - scTop) - headerPad;
    return Math.max(0, Math.min(maxTop, Math.round(rawTarget)));
  }

  function scrollBoxDeterministically(boxEl, isHeadingJump, turnKey) {
    cancelActiveScrollTimers();
    const seq = activeScrollSeq;
    const sc = findScrollContainer(boxEl);

    if (!sc) {
      if (typeof boxEl.scrollIntoView === "function") {
        boxEl.scrollIntoView({
          behavior: "smooth",
          block: isHeadingJump ? "center" : "start"
        });
      }
      highlightElement(boxEl);
      return;
    }

    const startTop = getScrollTopOf(sc);
    const desiredTop = computeDesiredScrollTop(sc, boxEl, isHeadingJump);
    const distance = desiredTop - startTop;

    if (Math.abs(distance) > 2) {
      // Two-stage jump for long distances (>1200px) so Chromium smooth scroll never stalls
      if (Math.abs(distance) > 1200) {
        const leadIn = distance > 0 ? Math.max(0, desiredTop - 220) : desiredTop + 220;
        performContainerScroll(sc, leadIn, "auto");
      }
      performContainerScroll(sc, desiredTop, "smooth");
    }

    highlightElement(boxEl);
    if (turnKey) {
      safeSendRuntimeMessage({
        type: "TD_ACTIVE_TURN",
        turnKey: turnKey
      });
    }

    // Guard 1 (190ms): ensure exact arrival if Chromium smooth scroll stalled or focus was in Side Panel
    scrollVerifyTimer = setTimeout(() => {
      scrollVerifyTimer = null;
      if (seq !== activeScrollSeq || !isElementLiveAndVisible(boxEl)) return;
      const freshTarget = computeDesiredScrollTop(sc, boxEl, isHeadingJump);
      const nowTop = getScrollTopOf(sc);
      if (Math.abs(freshTarget - nowTop) > 36) {
        performContainerScroll(sc, freshTarget, "auto");
        if (
          Math.abs(getScrollTopOf(sc) - freshTarget) > 36 &&
          typeof boxEl.scrollIntoView === "function"
        ) {
          boxEl.scrollIntoView({
            behavior: "auto",
            block: isHeadingJump ? "center" : "start"
          });
        }
      }
    }, 190);

    // Guard 2 (460ms): align accurately if lazy code/math/images expanded height after arrival
    scrollSettleTimer = setTimeout(() => {
      scrollSettleTimer = null;
      if (seq !== activeScrollSeq || !isElementLiveAndVisible(boxEl)) return;
      const freshTarget = computeDesiredScrollTop(sc, boxEl, isHeadingJump);
      const nowTop = getScrollTopOf(sc);
      if (Math.abs(freshTarget - nowTop) > 48) {
        performContainerScroll(sc, freshTarget, "auto");
        highlightElement(boxEl);
      }
    }, 460);
  }

  function scrollToTarget(turnKeyOrReq, headingIndex) {
    const req =
      turnKeyOrReq && typeof turnKeyOrReq === "object"
        ? turnKeyOrReq
        : { turnKey: turnKeyOrReq, headingIndex: headingIndex };

    const isHeadingJump =
      typeof req.headingIndex === "number" && req.headingIndex >= 0;

    let resolved = resolveTargetFromCache(req, false);
    if (!resolved || !resolved.el) {
      scanNow(false);
      resolved = resolveTargetFromCache(req, true);
    }

    if (resolved && resolved.el) {
      scrollBoxDeterministically(resolved.el, isHeadingJump, resolved.turnKey);
      return { ok: true, resolvedTurnKey: resolved.turnKey };
    }

    // Virtualized off-screen fallback: jump scrollContainer near remembered docY and re-attach
    const refs = resolved ? resolved.refs : null;
    const cachedDocY = refs && typeof refs.docY === "number" ? refs.docY : null;
    if (cachedDocY === null) {
      return { ok: false, resolvedTurnKey: null };
    }

    const sc = findScrollContainer(getAnyLiveTurnEl());
    if (!sc) {
      return { ok: false, resolvedTurnKey: null };
    }

    cancelActiveScrollTimers();
    const seq = activeScrollSeq;
    const approxTop = Math.max(0, Math.min(getMaxScrollTopOf(sc), cachedDocY - 80));
    performContainerScroll(sc, approxTop, "auto");

    scrollSettleTimer = setTimeout(() => {
      scrollSettleTimer = null;
      if (seq !== activeScrollSeq) return;
      scanNow(false);
      const remounted = resolveTargetFromCache(req, true);
      if (remounted && remounted.el) {
        scrollBoxDeterministically(
          remounted.el,
          isHeadingJump,
          remounted.turnKey
        );
      }
    }, 240);

    return {
      ok: true,
      resolvedTurnKey: resolved ? resolved.turnKey : req.turnKey || null
    };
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
      ? resolveBoxElement(refs.assistantEl) ||
          resolveBoxElement(refs.turnEl) ||
          resolveBoxElement(refs.userEl)
      : resolveBoxElement(refs.userEl) ||
          resolveBoxElement(refs.turnEl) ||
          resolveBoxElement(refs.assistantEl);
  }

  function scrollToEdge(edge) {
    cancelActiveScrollTimers();
    const sc = findScrollContainer(getAnyLiveTurnEl());
    if (sc && getMaxScrollTopOf(sc) > 20) {
      const dest = edge === "bottom" ? sc.scrollHeight : 0;
      performContainerScroll(sc, dest, "smooth");
      const seq = activeScrollSeq;
      scrollVerifyTimer = setTimeout(() => {
        scrollVerifyTimer = null;
        if (seq !== activeScrollSeq) return;
        const target = edge === "bottom" ? getMaxScrollTopOf(sc) : 0;
        if (Math.abs(getScrollTopOf(sc) - target) > 120) {
          performContainerScroll(sc, target, "auto");
        }
        scanNow(false);
      }, 260);
      return true;
    }

    let targetEl = resolveEdgeEl(edge);
    if (!cachedResult || !targetEl) {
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
    const threshold = (global.innerHeight || 800) * 0.45;
    let candidate = null;

    cachedResult.serializable.turns.forEach((turn) => {
      const refs = cachedResult.domRefs.get(turn.key);
      const el =
        refs &&
        (resolveBoxElement(refs.userEl) ||
          resolveBoxElement(refs.turnEl) ||
          resolveBoxElement(refs.assistantEl));
      if (!el || typeof el.getBoundingClientRect !== "function") {
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.top <= threshold && rect.bottom > 32) {
        candidate = turn.key;
      }
    });

    return candidate;
  }

  function checkUrlChangeNow() {
    const currentHref = global.location ? global.location.href : "";
    if (currentHref === lastUrl) return;
    lastUrl = currentHref;
    lastFingerprint = "";
    cancelActiveScrollTimers();
    scanNow(true);
    scheduleTransitionScans();
  }

  function initObservers() {
    if (
      global.document &&
      global.document.body &&
      typeof MutationObserver === "function"
    ) {
      const observer = new MutationObserver(() => {
        checkUrlChangeNow();
        scheduleScan();
      });
      observer.observe(global.document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["hidden", "style", "aria-hidden", "data-turn"]
      });
    }

    if (global.addEventListener) {
      global.addEventListener("popstate", checkUrlChangeNow);
      global.addEventListener("hashchange", checkUrlChangeNow);
    }

    setInterval(checkUrlChangeNow, 450);

    if (global.document && global.document.addEventListener) {
      global.document.addEventListener(
        "click",
        () => {
          setTimeout(checkUrlChangeNow, 80);
          setTimeout(checkUrlChangeNow, 280);
        },
        { capture: true, passive: true }
      );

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
          }, 550);
        },
        { capture: true, passive: true }
      );
    }

    setTimeout(() => scanNow(true), 250);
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
        checkUrlChangeNow();
        const res = scanNow(false);
        sendResponse({
          ok: Boolean(res),
          data: res ? res.serializable : null
        });
        return false;
      }

      if (message.type === "TD_SCROLL_TO") {
        const result = scrollToTarget({
          turnKey: message.turnKey,
          stableId: message.stableId,
          promptSig: message.promptSig,
          promptPreview: message.promptPreview,
          headingIndex: message.headingIndex,
          headingText: message.headingText
        });
        sendResponse({
          ok: Boolean(result && result.ok),
          resolvedTurnKey: result ? result.resolvedTurnKey : null
        });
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
        const turn =
          findMatchedTurn({
            turnKey: message.turnKey,
            stableId: message.stableId,
            promptSig: message.promptSig
          }) ||
          res.serializable.turns.find((t) => t.key === message.turnKey);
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
          includeAttribution:
            !message.options || message.options.includeAttribution !== false,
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
