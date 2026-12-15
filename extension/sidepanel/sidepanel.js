(function (global) {
  "use strict";

  const Common = global.ThreadDockCommon;
  const Storage = global.ThreadDockStorage;

  const state = {
    lang: "en",
    activeTab: "outline",
    windowId: null,
    activeTabId: null,
    activeTabUrl: "",
    platform: null,
    connectionError: false,
    outline: null,
    activeTurnKey: null,
    starredKeys: [],
    savedThread: null,
    library: { folders: [], threads: [] },
    settings: null,
    outlineQuery: "",
    outlineFilter: "all",
    collapsedTurns: new Set(),
    allCollapsed: false,
    folderFilter: "all",
    platformFilter: "all",
    foldersQuery: "",
    newFolderColor: Common.FOLDER_COLORS[0],
    pendingDeleteFolderId: null,
    drawerMode: null, // "current" | "edit"
    drawerThreadId: null,
    exportMarkdown: "",
    toastTimer: null,
    pointerDownInOutline: false,
    pointerReleaseTimer: null,
    pendingOutlineRender: false,
    refreshSeq: 0
  };

  function byId(id) {
    return document.getElementById(id);
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach((key) => {
        const val = attrs[key];
        if (val === undefined || val === null) return;
        if (key === "className") {
          node.className = val;
        } else if (key === "textContent") {
          node.textContent = String(val);
        } else if (key === "dataset" && typeof val === "object") {
          Object.keys(val).forEach((dk) => {
            node.dataset[dk] = val[dk];
          });
        } else if (key.startsWith("on") && typeof val === "function") {
          node.addEventListener(key.slice(2).toLowerCase(), val);
        } else {
          node.setAttribute(key, String(val));
        }
      });
    }
    if (Array.isArray(children)) {
      children.forEach((child) => {
        if (child === null || child === undefined) return;
        if (typeof child === "string") {
          node.appendChild(document.createTextNode(child));
        } else {
          node.appendChild(child);
        }
      });
    }
    return node;
  }

  function clearEl(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function tr(key, vars) {
    return Common.t(state.lang, key, vars);
  }

  function showToast(message) {
    const box = byId("toastBox");
    if (!box) return;
    box.textContent = message;
    box.classList.remove("is-hidden");
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      box.classList.add("is-hidden");
    }, 2200);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(tr("copiedToast"));
      return true;
    } catch (_err) {
      try {
        const area = document.createElement("textarea");
        area.value = text;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand("copy");
        area.remove();
        showToast(ok ? tr("copiedToast") : tr("copyFailedToast"));
        return ok;
      } catch (_err2) {
        showToast(tr("copyFailedToast"));
        return false;
      }
    }
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function getExportLabels() {
    return {
      prompt: tr("promptLabel"),
      response: tr("responseLabel"),
      platform: tr("platformLabel"),
      exportedAt: tr("exportedAtLabel")
    };
  }

  function applyStaticTranslations() {
    byId("brandTitle").textContent = tr("appTitle");
    byId("langToggleBtn").textContent = state.lang.toUpperCase();
    byId("langToggleBtn").title = tr("langToggleTitle");
    byId("refreshBtn").title = tr("refreshTitle");

    byId("tabBtnOutline").textContent = tr("tabOutline");
    byId("tabBtnFolders").textContent = tr("tabFolders");
    byId("tabBtnExport").textContent = tr("tabExport");

    byId("standbyTitle").textContent = tr("standbyTitle");
    byId("standbyDesc").textContent = tr("standbyDesc");
    byId("standbyFoldersBtn").textContent = tr("standbyOpenFolders");
    byId("reconnectDesc").textContent = tr("cannotInspectPage");
    byId("reconnectBtn").textContent = tr("retryAttach");

    byId("outlineSearch").placeholder = tr("searchOutlinePlaceholder");
    byId("filterAllBtn").textContent = tr("filterAll");
    byId("filterStarredBtn").textContent = tr("filterStarred");
    byId("filterCodeBtn").textContent = tr("filterCode");
    byId("scrollTopBtn").textContent = tr("scrollTop");
    byId("scrollBottomBtn").textContent = tr("scrollBottom");
    byId("toggleCollapseAllBtn").textContent = state.allCollapsed
      ? tr("expandAll")
      : tr("collapseAll");

    byId("labelFieldTitle").textContent = tr("fieldTitleLabel");
    byId("labelFieldFolder").textContent = tr("fieldFolderLabel");
    byId("labelFieldNote").textContent = tr("fieldNoteLabel");
    byId("saveInputNote").placeholder = tr("fieldNotePlaceholder");
    byId("cancelDrawerBtn").textContent = tr("cancelAction");
    byId("confirmDrawerBtn").textContent = tr("saveThreadAction");

    byId("foldersHeading").textContent = tr("foldersHeading");
    byId("toggleNewFolderBtn").textContent = tr("newFolderBtn");
    byId("newFolderName").placeholder = tr("newFolderPlaceholder");
    byId("cancelNewFolderBtn").textContent = tr("cancelAction");
    byId("createFolderBtn").textContent = tr("createFolderAction");
    byId("saveRenameFolderBtn").textContent = tr("renameFolderAction");
    byId("deleteFolderBtn").textContent = tr("deleteThread");
    byId("foldersSearch").placeholder = tr("searchSavedPlaceholder");
    byId("platAllBtn").textContent = tr("platformAll");
    byId("backupHeading").textContent = tr("backupHeading");
    byId("exportBackupBtn").textContent = tr("exportBackupBtn");
    byId("importBackupBtn").textContent = tr("importBackupBtn");

    byId("statTurnsLabel").textContent = tr("exportStatsTurns");
    byId("statHeadingsLabel").textContent = tr("exportStatsHeadings");
    byId("statCodeLabel").textContent = tr("exportStatsCode");
    byId("statWordsLabel").textContent = tr("exportStatsWords");
    byId("scopeLabel").textContent = tr("exportScopeLabel");
    byId("scopeAllBtn").textContent = tr("scopeAll");
    byId("scopeStarredBtn").textContent = tr("scopeStarred");
    byId("optFrontmatterLabel").textContent = tr("optFrontmatter");
    byId("optUserLabel").textContent = tr("optUser");
    byId("optAssistantLabel").textContent = tr("optAssistant");
    byId("optAttributionLabel").textContent = tr("optAttribution");
    byId("previewLabel").textContent = tr("previewLabel");
    byId("copyMarkdownBtn").textContent = tr("copyMarkdownBtn");
    byId("downloadMdBtn").textContent = tr("downloadMdBtn");
    byId("printPdfBtn").textContent = tr("printPdfBtn");

    byId("footerPrivacy").textContent = tr("footerPrivacy");
    byId("kofiLink").textContent = tr("kofiSupport");
  }

  function renderHeaderAndActiveBar() {
    const pill = byId("platformPill");
    pill.className = "td-platform-pill";
    if (state.platform && Common.PLATFORMS[state.platform]) {
      pill.textContent = Common.PLATFORMS[state.platform].label;
      pill.classList.add("is-" + state.platform);
    } else {
      pill.textContent = tr("platformStandby");
    }

    const bar = byId("activeThreadBar");
    if (!state.platform || !state.outline) {
      bar.classList.add("is-hidden");
      return;
    }

    bar.classList.remove("is-hidden");
    byId("activeTitle").textContent =
      state.outline.title || tr("untitledChat");
    const count = state.outline.stats ? state.outline.stats.turns : 0;
    byId("activeTurnsMeta").textContent = tr("turnsCount", { count: count });

    const saveBtn = byId("saveActiveBtn");
    if (state.savedThread) {
      saveBtn.textContent = tr("savedBtn");
      saveBtn.classList.add("is-saved");
    } else {
      saveBtn.textContent = tr("saveBtn");
      saveBtn.classList.remove("is-saved");
    }
  }

  function updateVisibility() {
    const tab = state.activeTab;
    ["outline", "folders", "export"].forEach((name) => {
      const btn = byId(
        "tabBtn" + name.charAt(0).toUpperCase() + name.slice(1)
      );
      if (btn) {
        btn.classList.toggle("is-active", name === tab);
        btn.setAttribute("aria-selected", name === tab ? "true" : "false");
      }
    });

    const standby = byId("standbyCard");
    const reconnect = byId("reconnectCard");
    const viewOutline = byId("viewOutline");
    const viewFolders = byId("viewFolders");
    const viewExport = byId("viewExport");

    standby.classList.add("is-hidden");
    reconnect.classList.add("is-hidden");
    viewOutline.classList.add("is-hidden");
    viewFolders.classList.add("is-hidden");
    viewExport.classList.add("is-hidden");

    if (tab === "folders") {
      viewFolders.classList.remove("is-hidden");
      return;
    }

    if (!state.platform) {
      standby.classList.remove("is-hidden");
      return;
    }

    if (state.connectionError || !state.outline) {
      reconnect.classList.remove("is-hidden");
      return;
    }

    if (tab === "outline") {
      viewOutline.classList.remove("is-hidden");
    } else if (tab === "export") {
      viewExport.classList.remove("is-hidden");
    }
  }

  function sendTabMessage(tabId, message) {
    return new Promise((resolve) => {
      try {
        chrome.tabs.sendMessage(tabId, message, (response) => {
          if (chrome.runtime.lastError) {
            resolve(null);
            return;
          }
          resolve(response || null);
        });
      } catch (_err) {
        resolve(null);
      }
    });
  }

  function ensureContentScript(tabId) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(
          { type: "TD_ENSURE_CONTENT_SCRIPT", tabId: tabId },
          (response) => {
            if (chrome.runtime.lastError) {
              resolve(false);
              return;
            }
            resolve(Boolean(response && response.ok));
          }
        );
      } catch (_err) {
        resolve(false);
      }
    });
  }

  async function syncSavedAndStars() {
    state.library = await Storage.getLibrary();
    const currentUrl =
      (state.outline && state.outline.url) || state.activeTabUrl;
    if (currentUrl) {
      state.starredKeys = await Storage.getStars(currentUrl);
      state.savedThread = await Storage.findThreadByUrl(currentUrl);
    } else {
      state.starredKeys = [];
      state.savedThread = null;
    }
  }

  function resetOutlineStateOnThreadChange(prevUrl, nextUrl) {
    const prevNorm = Common.normalizeThreadUrl(prevUrl || "");
    const nextNorm = Common.normalizeThreadUrl(nextUrl || "");
    if (prevNorm && nextNorm && prevNorm !== nextNorm) {
      state.activeTurnKey = null;
      state.collapsedTurns.clear();
    }
  }

  async function resolveCurrentActiveTab() {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs && tabs[0];
    if (tab && typeof tab.windowId === "number") {
      state.windowId = tab.windowId;
    }
    return tab || null;
  }

  async function jumpToOutlineTarget(turn, heading) {
    if (!turn) return;
    let tabId = state.activeTabId;
    if (typeof tabId !== "number") {
      const tab = await resolveCurrentActiveTab();
      if (!tab || typeof tab.id !== "number") return;
      tabId = tab.id;
      state.activeTabId = tabId;
    }

    const msgPayload = {
      type: "TD_SCROLL_TO",
      turnKey: turn.key,
      stableId: turn.stableId || "",
      promptSig: turn.promptSig || "",
      promptPreview: turn.promptPreview || "",
      headingIndex: heading ? heading.headingIndex : undefined,
      headingText: heading ? heading.text : undefined
    };

    let res = await sendTabMessage(tabId, msgPayload);

    // Auto-heal if active tab changed or content script detached
    if (!res) {
      const freshTab = await resolveCurrentActiveTab();
      if (freshTab && typeof freshTab.id === "number") {
        tabId = freshTab.id;
        state.activeTabId = tabId;
        res = await sendTabMessage(tabId, msgPayload);
      }
      if (!res) {
        const injected = await ensureContentScript(tabId);
        if (injected) {
          await new Promise((r) => setTimeout(r, 150));
          res = await sendTabMessage(tabId, msgPayload);
        }
      }
    }

    if (res && res.ok) {
      state.activeTurnKey = res.resolvedTurnKey || turn.key;
      updateActiveTurnClass();
      return;
    }

    // Outline was stale (e.g. SPA navigated to another chat); refresh cleanly
    await refreshActiveTab();
    if (state.outline && Array.isArray(state.outline.turns)) {
      const rematched = state.outline.turns.find(
        (t) =>
          (turn.stableId && t.stableId === turn.stableId) ||
          (turn.promptSig && t.promptSig === turn.promptSig)
      );
      if (rematched && typeof state.activeTabId === "number") {
        const retryRes = await sendTabMessage(state.activeTabId, {
          type: "TD_SCROLL_TO",
          turnKey: rematched.key,
          stableId: rematched.stableId || "",
          promptSig: rematched.promptSig || "",
          promptPreview: rematched.promptPreview || "",
          headingIndex: heading ? heading.headingIndex : undefined,
          headingText: heading ? heading.text : undefined
        });
        if (retryRes && retryRes.ok) {
          state.activeTurnKey = retryRes.resolvedTurnKey || rematched.key;
          updateActiveTurnClass();
        }
      }
    }
  }

  async function refreshActiveTab() {
    state.refreshSeq += 1;
    const mySeq = state.refreshSeq;

    const tab = await resolveCurrentActiveTab();
    if (mySeq !== state.refreshSeq) return;

    const prevUrl = (state.outline && state.outline.url) || state.activeTabUrl;
    state.activeTabId = tab ? tab.id : null;
    state.activeTabUrl = tab && tab.url ? tab.url : "";
    state.platform = state.activeTabUrl
      ? Common.detectPlatformFromUrl(state.activeTabUrl)
      : null;

    resetOutlineStateOnThreadChange(prevUrl, state.activeTabUrl);

    if (!state.platform || typeof state.activeTabId !== "number") {
      state.outline = null;
      state.connectionError = false;
      await syncSavedAndStars();
      if (mySeq !== state.refreshSeq) return;
      renderAll();
      return;
    }

    let res = await sendTabMessage(state.activeTabId, {
      type: "TD_GET_OUTLINE"
    });
    if (mySeq !== state.refreshSeq) return;

    if (!res) {
      const injected = await ensureContentScript(state.activeTabId);
      if (mySeq !== state.refreshSeq) return;
      if (injected) {
        await new Promise((r) => setTimeout(r, 180));
        if (mySeq !== state.refreshSeq) return;
        res = await sendTabMessage(state.activeTabId, {
          type: "TD_GET_OUTLINE"
        });
        if (mySeq !== state.refreshSeq) return;
      }
    }

    if (res && res.ok && res.data) {
      resetOutlineStateOnThreadChange(prevUrl, res.data.url);
      state.outline = res.data;
      state.activeTabUrl = res.data.url || state.activeTabUrl;
      state.connectionError = false;
      if (state.allCollapsed && Array.isArray(res.data.turns)) {
        state.collapsedTurns.clear();
        res.data.turns.forEach((t) => state.collapsedTurns.add(t.key));
      }
    } else {
      state.outline = null;
      state.connectionError = true;
    }

    await syncSavedAndStars();
    if (mySeq !== state.refreshSeq) return;
    renderAll();
    if (state.activeTab === "export" && state.outline) {
      refreshExportPreview();
    }
  }

  function safeRequestOutlineRender() {
    if (state.pointerDownInOutline) {
      state.pendingOutlineRender = true;
      return;
    }
    state.pendingOutlineRender = false;
    renderOutlineView();
  }

  function renderOutlineView() {
    const list = byId("outlineList");
    clearEl(list);

    if (!state.outline || !Array.isArray(state.outline.turns)) {
      return;
    }

    const turns = state.outline.turns;
    if (turns.length === 0) {
      list.appendChild(
        el("div", { className: "td-empty-note", textContent: tr("noTurnsFound") })
      );
      return;
    }

    const q = state.outlineQuery.trim().toLowerCase();
    const starredSet = new Set(state.starredKeys);

    const filtered = turns.filter((turn) => {
      if (state.outlineFilter === "starred" && !starredSet.has(turn.key)) {
        return false;
      }
      if (state.outlineFilter === "code" && turn.codeBlockCount === 0) {
        return false;
      }
      if (!q) return true;
      if ((turn.promptPreview || "").toLowerCase().includes(q)) return true;
      if ((turn.promptText || "").toLowerCase().includes(q)) return true;
      return (turn.assistantHeadings || []).some((h) =>
        (h.text || "").toLowerCase().includes(q)
      );
    });

    if (filtered.length === 0) {
      list.appendChild(
        el("div", {
          className: "td-empty-note",
          textContent: tr("noMatchingTurns")
        })
      );
      return;
    }

    filtered.forEach((turn) => {
      const isStarred = starredSet.has(turn.key);
      const isActive = state.activeTurnKey === turn.key;
      const hasHeadings =
        Array.isArray(turn.assistantHeadings) &&
        turn.assistantHeadings.length > 0;
      const isCollapsed = state.collapsedTurns.has(turn.key);

      const cardClasses = ["turn-card"];
      if (isActive) cardClasses.push("is-active");
      if (isStarred) cardClasses.push("is-starred");

      const collapseNode = hasHeadings
        ? el("button", {
            type: "button",
            className: "turn-collapse-btn",
            textContent: isCollapsed ? "▸" : "▾",
            onClick: () => {
              if (state.collapsedTurns.has(turn.key)) {
                state.collapsedTurns.delete(turn.key);
              } else {
                state.collapsedTurns.add(turn.key);
              }
              renderOutlineView();
            }
          })
        : el("span", { className: "turn-collapse-placeholder" });

      const jumpBtn = el(
        "button",
        {
          type: "button",
          className: "turn-jump-btn",
          title: tr("jumpPrompt", { num: turn.index }),
          onClick: () => {
            jumpToOutlineTarget(turn, null);
          }
        },
        [
          el("span", { className: "turn-num", textContent: "#" + turn.index }),
          el("span", {
            className: "turn-prompt-text",
            textContent: turn.promptPreview
          })
        ]
      );

      const actionsChildren = [];
      if (turn.codeBlockCount > 0) {
        actionsChildren.push(
          el("span", {
            className: "turn-code-pill",
            textContent: tr("codeBadge", { count: turn.codeBlockCount })
          })
        );
      }

      actionsChildren.push(
        el("button", {
          type: "button",
          className: "turn-mini-icon" + (isStarred ? " is-starred" : ""),
          title: isStarred ? tr("unstarTurn") : tr("starTurn"),
          textContent: isStarred ? "★" : "☆",
          onClick: async () => {
            const url =
              (state.outline && state.outline.url) || state.activeTabUrl;
            state.starredKeys = await Storage.toggleStar(url, turn.key);
            renderOutlineView();
            if (state.activeTab === "export") {
              refreshExportPreview();
            }
          }
        })
      );

      actionsChildren.push(
        el("button", {
          type: "button",
          className: "turn-mini-icon",
          title: tr("copyTurn"),
          textContent: "⧉",
          onClick: async () => {
            if (typeof state.activeTabId !== "number") return;
            const res = await sendTabMessage(state.activeTabId, {
              type: "TD_COPY_TURN",
              turnKey: turn.key,
              stableId: turn.stableId || "",
              promptSig: turn.promptSig || "",
              includeUser: true,
              includeAssistant: true,
              labels: getExportLabels()
            });
            if (res && res.ok && res.markdown) {
              await copyText(res.markdown);
            }
          }
        })
      );

      const cardChildren = [
        el("div", { className: "turn-head" }, [
          collapseNode,
          jumpBtn,
          el("div", { className: "turn-actions" }, actionsChildren)
        ])
      ];

      if (hasHeadings && !isCollapsed) {
        const headingNodes = turn.assistantHeadings.map((h) =>
          el("button", {
            type: "button",
            className: "heading-jump-btn heading-level-" + h.level,
            textContent: (h.level >= 3 ? "· " : "• ") + h.text,
            title: h.text,
            onClick: () => {
              jumpToOutlineTarget(turn, h);
            }
          })
        );
        cardChildren.push(
          el("div", { className: "turn-headings" }, headingNodes)
        );
      }

      list.appendChild(
        el(
          "div",
          {
            className: cardClasses.join(" "),
            dataset: { turnKey: turn.key }
          },
          cardChildren
        )
      );
    });
  }

  function updateActiveTurnClass() {
    const cards = byId("outlineList").querySelectorAll(".turn-card");
    cards.forEach((card) => {
      card.classList.toggle(
        "is-active",
        card.dataset.turnKey === state.activeTurnKey
      );
    });
  }

  function populateFolderSelect(selectEl, selectedId) {
    clearEl(selectEl);
    selectEl.appendChild(
      el("option", { value: "", textContent: tr("noFolderOption") })
    );
    (state.library.folders || []).forEach((folder) => {
      selectEl.appendChild(
        el("option", { value: folder.id, textContent: folder.name })
      );
    });
    selectEl.value = selectedId || "";
  }

  function openSaveDrawer(mode, threadObj) {
    const drawer = byId("saveDrawer");
    state.drawerMode = mode;

    if (mode === "edit" && threadObj) {
      state.drawerThreadId = threadObj.id;
      byId("saveDrawerTitle").textContent = tr("saveFormEditTitle");
      byId("saveInputTitle").value = threadObj.title || "";
      populateFolderSelect(byId("saveSelectFolder"), threadObj.folderId);
      byId("saveInputNote").value = threadObj.note || "";
    } else {
      state.drawerThreadId = state.savedThread ? state.savedThread.id : null;
      byId("saveDrawerTitle").textContent = state.savedThread
        ? tr("saveFormEditTitle")
        : tr("saveFormTitle");
      const defaultTitle =
        (state.savedThread && state.savedThread.title) ||
        (state.outline && state.outline.title) ||
        tr("untitledChat");
      byId("saveInputTitle").value = defaultTitle;
      const defaultFolder =
        (state.savedThread && state.savedThread.folderId) || "";
      populateFolderSelect(byId("saveSelectFolder"), defaultFolder);
      byId("saveInputNote").value =
        (state.savedThread && state.savedThread.note) || "";
    }

    drawer.classList.remove("is-hidden");
    byId("saveInputTitle").focus();
  }

  function closeSaveDrawer() {
    byId("saveDrawer").classList.add("is-hidden");
    state.drawerMode = null;
    state.drawerThreadId = null;
  }

  async function saveFromDrawer() {
    const title = byId("saveInputTitle").value.trim() || tr("untitledChat");
    const folderId = byId("saveSelectFolder").value || null;
    const note = byId("saveInputNote").value.trim();

    if (state.drawerMode === "edit" && state.drawerThreadId) {
      await Storage.updateThread(state.drawerThreadId, {
        title: title,
        folderId: folderId,
        note: note
      });
    } else {
      const targetUrl =
        (state.outline && state.outline.url) || state.activeTabUrl;
      if (!targetUrl) return;
      await Storage.upsertThread({
        url: targetUrl,
        title: title,
        platform: state.platform,
        folderId: folderId,
        note: note,
        turnCount:
          state.outline && state.outline.stats
            ? state.outline.stats.turns
            : 0
      });
    }

    closeSaveDrawer();
    await syncSavedAndStars();
    renderHeaderAndActiveBar();
    renderFoldersView();
    showToast(tr("threadSavedToast"));
  }

  function renderNewFolderColorSwatches() {
    const row = byId("newFolderColors");
    clearEl(row);
    Common.FOLDER_COLORS.forEach((hex) => {
      const btn = el("button", {
        type: "button",
        className:
          "td-color-dot" +
          (state.newFolderColor === hex ? " is-selected" : ""),
        style: "background:" + hex,
        ariaLabel: hex,
        onClick: () => {
          state.newFolderColor = hex;
          renderNewFolderColorSwatches();
        }
      });
      row.appendChild(btn);
    });
  }

  function renderFoldersView() {
    const folders = state.library.folders || [];
    const threads = state.library.threads || [];

    const folderMap = new Map();
    folders.forEach((f) => folderMap.set(f.id, f));

    // Count threads per folder
    const counts = new Map();
    let unfiledCount = 0;
    threads.forEach((th) => {
      if (th.folderId && folderMap.has(th.folderId)) {
        counts.set(th.folderId, (counts.get(th.folderId) || 0) + 1);
      } else {
        unfiledCount += 1;
      }
    });

    const chipsWrap = byId("folderChips");
    clearEl(chipsWrap);

    chipsWrap.appendChild(
      el("button", {
        type: "button",
        className:
          "td-folder-chip" + (state.folderFilter === "all" ? " is-active" : ""),
        textContent: tr("allThreadsChip", { count: threads.length }),
        onClick: () => {
          state.folderFilter = "all";
          state.pendingDeleteFolderId = null;
          renderFoldersView();
        }
      })
    );

    folders.forEach((folder) => {
      const isSelected = state.folderFilter === folder.id;
      const chip = el(
        "button",
        {
          type: "button",
          className: "td-folder-chip" + (isSelected ? " is-active" : ""),
          onClick: () => {
            state.folderFilter = folder.id;
            state.pendingDeleteFolderId = null;
            renderFoldersView();
          }
        },
        [
          el("span", {
            className: "td-folder-swatch",
            style: "background:" + folder.color
          }),
          folder.name + " (" + (counts.get(folder.id) || 0) + ")"
        ]
      );
      chipsWrap.appendChild(chip);
    });

    chipsWrap.appendChild(
      el("button", {
        type: "button",
        className:
          "td-folder-chip" +
          (state.folderFilter === "unfiled" ? " is-active" : ""),
        textContent: tr("unfiledChip", { count: unfiledCount }),
        onClick: () => {
          state.folderFilter = "unfiled";
          state.pendingDeleteFolderId = null;
          renderFoldersView();
        }
      })
    );

    // Selected folder inline rename / delete bar
    const actionsBar = byId("selectedFolderActions");
    const activeFolder = folderMap.get(state.folderFilter);
    if (activeFolder) {
      actionsBar.classList.remove("is-hidden");
      byId("renameFolderInput").value = activeFolder.name;
      byId("deleteFolderBtn").textContent =
        state.pendingDeleteFolderId === activeFolder.id
          ? "✓ " + tr("deleteThread")
          : tr("deleteThread");
    } else {
      actionsBar.classList.add("is-hidden");
    }

    // Platform filter pills
    byId("platformFilterRow")
      .querySelectorAll(".td-chip")
      .forEach((btn) => {
        btn.classList.toggle(
          "is-active",
          btn.dataset.platform === state.platformFilter
        );
      });

    // Thread list filtering
    const q = state.foldersQuery.trim().toLowerCase();
    const visibleThreads = threads.filter((th) => {
      if (state.folderFilter === "unfiled") {
        if (th.folderId && folderMap.has(th.folderId)) return false;
      } else if (state.folderFilter !== "all") {
        if (th.folderId !== state.folderFilter) return false;
      }

      if (
        state.platformFilter !== "all" &&
        th.platform !== state.platformFilter
      ) {
        return false;
      }

      if (q) {
        const hay = (
          (th.title || "") +
          " " +
          (th.note || "")
        ).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const list = byId("savedThreadsList");
    clearEl(list);

    if (visibleThreads.length === 0) {
      list.appendChild(
        el("div", {
          className: "td-empty-note",
          textContent: tr("noSavedThreads")
        })
      );
      return;
    }

    visibleThreads.forEach((th) => {
      const plat = Common.PLATFORMS[th.platform] || Common.PLATFORMS.chatgpt;
      const folder = th.folderId ? folderMap.get(th.folderId) : null;

      const topChildren = [
        el("span", {
          className: "saved-plat-badge",
          style: "color:" + plat.color,
          textContent: plat.short
        })
      ];

      if (folder) {
        topChildren.push(
          el("span", { className: "saved-folder-badge" }, [
            el("span", {
              className: "td-folder-swatch",
              style: "background:" + folder.color
            }),
            folder.name
          ])
        );
      }

      topChildren.push(
        el("span", {
          className: "saved-date",
          textContent: Common.formatShortDate(th.updatedAt || th.savedAt, state.lang)
        })
      );

      const cardChildren = [
        el("div", { className: "saved-card-top" }, topChildren),
        el("button", {
          type: "button",
          className: "saved-title-btn",
          textContent: th.title || tr("untitledChat"),
          onClick: () => {
            chrome.tabs.create({ url: th.url });
          }
        })
      ];

      if (th.note) {
        cardChildren.push(
          el("div", { className: "saved-note", textContent: th.note })
        );
      }

      cardChildren.push(
        el("div", { className: "saved-card-foot" }, [
          el("span", {
            className: "saved-turns-txt",
            textContent: tr("turnsCount", { count: th.turnCount || 0 })
          }),
          el("button", {
            type: "button",
            className: "td-mini-btn",
            textContent: tr("editThread"),
            onClick: () => openSaveDrawer("edit", th)
          }),
          el("button", {
            type: "button",
            className: "td-mini-btn td-mini-danger",
            textContent: tr("deleteThread"),
            onClick: async () => {
              await Storage.deleteThread(th.id);
              await syncSavedAndStars();
              renderHeaderAndActiveBar();
              renderFoldersView();
              showToast(tr("threadDeletedToast"));
            }
          })
        ])
      );

      list.appendChild(el("div", { className: "saved-card" }, cardChildren));
    });
  }

  function renderExportStatsAndControls() {
    const stats = (state.outline && state.outline.stats) || {
      turns: 0,
      headings: 0,
      codeBlocks: 0,
      words: 0
    };
    byId("statTurns").textContent = String(stats.turns);
    byId("statHeadings").textContent = String(stats.headings);
    byId("statCode").textContent = String(stats.codeBlocks);
    byId("statWords").textContent = String(stats.words);

    const opts =
      (state.settings && state.settings.exportOptions) || {
        includeFrontmatter: true,
        includeUser: true,
        includeAssistant: true,
        onlyStarred: false
      };

    byId("scopeAllBtn").classList.toggle("is-active", !opts.onlyStarred);
    byId("scopeStarredBtn").classList.toggle("is-active", opts.onlyStarred);
    byId("optFrontmatter").checked = opts.includeFrontmatter !== false;
    byId("optUser").checked = opts.includeUser !== false;
    byId("optAssistant").checked = opts.includeAssistant !== false;
    byId("optAttribution").checked = opts.includeAttribution !== false;
  }

  async function refreshExportPreview() {
    renderExportStatsAndControls();
    if (!state.outline || typeof state.activeTabId !== "number") {
      state.exportMarkdown = "";
      byId("exportPreview").value = "";
      return;
    }

    const opts = state.settings.exportOptions;
    const res = await sendTabMessage(state.activeTabId, {
      type: "TD_BUILD_EXPORT",
      options: opts,
      starredKeys: state.starredKeys,
      labels: getExportLabels()
    });

    if (res && res.ok) {
      state.exportMarkdown = res.markdown || "";
      if (opts.onlyStarred && !state.exportMarkdown) {
        byId("exportPreview").value = tr("noStarredForExport");
      } else {
        byId("exportPreview").value = state.exportMarkdown;
      }
    }
  }

  function renderAll() {
    applyStaticTranslations();
    renderHeaderAndActiveBar();
    updateVisibility();
    renderOutlineView();
    renderNewFolderColorSwatches();
    renderFoldersView();
    renderExportStatsAndControls();
  }

  function bindEvents() {
    byId("langToggleBtn").addEventListener("click", async () => {
      state.lang = state.lang === "en" ? "es" : "en";
      state.settings = await Storage.saveSettings({ lang: state.lang });
      renderAll();
      if (state.activeTab === "export" && state.outline) {
        refreshExportPreview();
      }
    });

    byId("refreshBtn").addEventListener("click", () => {
      refreshActiveTab();
    });

    byId("reconnectBtn").addEventListener("click", () => {
      refreshActiveTab();
    });

    byId("standbyFoldersBtn").addEventListener("click", () => {
      state.activeTab = "folders";
      updateVisibility();
      renderFoldersView();
    });

    byId("standbyCard")
      .querySelectorAll(".td-launch-btn")
      .forEach((btn) => {
        btn.addEventListener("click", () => {
          const url = btn.dataset.url;
          if (url) chrome.tabs.create({ url: url });
        });
      });

    byId("saveActiveBtn").addEventListener("click", () => {
      const drawer = byId("saveDrawer");
      if (!drawer.classList.contains("is-hidden")) {
        closeSaveDrawer();
      } else {
        openSaveDrawer("current", null);
      }
    });

    byId("cancelDrawerBtn").addEventListener("click", closeSaveDrawer);
    byId("confirmDrawerBtn").addEventListener("click", saveFromDrawer);

    ["outline", "folders", "export"].forEach((name) => {
      const btn = byId(
        "tabBtn" + name.charAt(0).toUpperCase() + name.slice(1)
      );
      btn.addEventListener("click", () => {
        state.activeTab = name;
        updateVisibility();
        if (name === "folders") {
          renderFoldersView();
        } else if (name === "export" && state.outline) {
          refreshExportPreview();
        }
      });
    });

    // Outline controls
    byId("outlineSearch").addEventListener("input", (e) => {
      state.outlineQuery = e.target.value || "";
      renderOutlineView();
    });

    byId("outlineFilters")
      .querySelectorAll(".td-chip")
      .forEach((btn) => {
        btn.addEventListener("click", () => {
          state.outlineFilter = btn.dataset.filter || "all";
          byId("outlineFilters")
            .querySelectorAll(".td-chip")
            .forEach((c) => c.classList.remove("is-active"));
          btn.classList.add("is-active");
          renderOutlineView();
        });
      });

    byId("toggleCollapseAllBtn").addEventListener("click", () => {
      state.allCollapsed = !state.allCollapsed;
      state.collapsedTurns.clear();
      if (state.allCollapsed && state.outline && state.outline.turns) {
        state.outline.turns.forEach((t) => state.collapsedTurns.add(t.key));
      }
      applyStaticTranslations();
      renderOutlineView();
    });

    byId("scrollTopBtn").addEventListener("click", async () => {
      if (typeof state.activeTabId !== "number") {
        await resolveCurrentActiveTab();
      }
      if (typeof state.activeTabId === "number") {
        const res = await sendTabMessage(state.activeTabId, {
          type: "TD_SCROLL_EDGE",
          edge: "top"
        });
        if (!res) {
          await refreshActiveTab();
          if (typeof state.activeTabId === "number") {
            await sendTabMessage(state.activeTabId, {
              type: "TD_SCROLL_EDGE",
              edge: "top"
            });
          }
        }
      }
    });

    byId("scrollBottomBtn").addEventListener("click", async () => {
      if (typeof state.activeTabId !== "number") {
        await resolveCurrentActiveTab();
      }
      if (typeof state.activeTabId === "number") {
        const res = await sendTabMessage(state.activeTabId, {
          type: "TD_SCROLL_EDGE",
          edge: "bottom"
        });
        if (!res) {
          await refreshActiveTab();
          if (typeof state.activeTabId === "number") {
            await sendTabMessage(state.activeTabId, {
              type: "TD_SCROLL_EDGE",
              edge: "bottom"
            });
          }
        }
      }
    });

    const releaseOutlinePointerGuard = () => {
      if (state.pointerReleaseTimer) {
        clearTimeout(state.pointerReleaseTimer);
        state.pointerReleaseTimer = null;
      }
      setTimeout(() => {
        state.pointerDownInOutline = false;
        if (state.pendingOutlineRender) {
          state.pendingOutlineRender = false;
          renderOutlineView();
        }
      }, 30);
    };

    byId("outlineList").addEventListener("pointerdown", () => {
      state.pointerDownInOutline = true;
      if (state.pointerReleaseTimer) clearTimeout(state.pointerReleaseTimer);
      state.pointerReleaseTimer = setTimeout(() => {
        state.pointerDownInOutline = false;
        if (state.pendingOutlineRender) {
          state.pendingOutlineRender = false;
          renderOutlineView();
        }
      }, 700);
    });
    document.addEventListener("pointerup", releaseOutlinePointerGuard);
    document.addEventListener("pointercancel", releaseOutlinePointerGuard);

    // Folder controls
    byId("toggleNewFolderBtn").addEventListener("click", () => {
      byId("newFolderBar").classList.toggle("is-hidden");
      if (!byId("newFolderBar").classList.contains("is-hidden")) {
        byId("newFolderName").focus();
      }
    });

    byId("cancelNewFolderBtn").addEventListener("click", () => {
      byId("newFolderName").value = "";
      byId("newFolderBar").classList.add("is-hidden");
    });

    byId("createFolderBtn").addEventListener("click", async () => {
      const name = byId("newFolderName").value.trim();
      if (!name) return;
      const folder = await Storage.createFolder(name, state.newFolderColor);
      byId("newFolderName").value = "";
      byId("newFolderBar").classList.add("is-hidden");
      await syncSavedAndStars();
      if (folder) state.folderFilter = folder.id;
      renderFoldersView();
      showToast(tr("folderCreatedToast"));
    });

    byId("saveRenameFolderBtn").addEventListener("click", async () => {
      const nextName = byId("renameFolderInput").value.trim();
      if (!nextName || !state.folderFilter) return;
      await Storage.renameFolder(state.folderFilter, nextName);
      await syncSavedAndStars();
      renderFoldersView();
      showToast(tr("folderRenamedToast"));
    });

    byId("deleteFolderBtn").addEventListener("click", async () => {
      const fid = state.folderFilter;
      if (!fid || fid === "all" || fid === "unfiled") return;
      if (state.pendingDeleteFolderId !== fid) {
        state.pendingDeleteFolderId = fid;
        renderFoldersView();
        return;
      }
      await Storage.deleteFolder(fid);
      state.pendingDeleteFolderId = null;
      state.folderFilter = "all";
      await syncSavedAndStars();
      renderFoldersView();
      showToast(tr("folderDeletedToast"));
    });

    byId("foldersSearch").addEventListener("input", (e) => {
      state.foldersQuery = e.target.value || "";
      renderFoldersView();
    });

    byId("platformFilterRow")
      .querySelectorAll(".td-chip")
      .forEach((btn) => {
        btn.addEventListener("click", () => {
          state.platformFilter = btn.dataset.platform || "all";
          renderFoldersView();
        });
      });

    // Backup export / import
    byId("exportBackupBtn").addEventListener("click", async () => {
      const payload = await Storage.exportBackupPayload();
      const dateStr = new Date().toISOString().slice(0, 10);
      downloadFile(
        "threaddock-backup-" + dateStr + ".json",
        JSON.stringify(payload, null, 2),
        "application/json;charset=utf-8"
      );
    });

    byId("importBackupBtn").addEventListener("click", () => {
      byId("importBackupInput").click();
    });

    byId("importBackupInput").addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const summary = await Storage.importBackupPayload(parsed);
        await syncSavedAndStars();
        renderHeaderAndActiveBar();
        renderFoldersView();
        showToast(
          tr("backupImportedToast", {
            folders: summary.foldersAdded,
            threads: summary.threadsUpserted
          })
        );
      } catch (_err) {
        showToast(tr("backupInvalidToast"));
      }
    });

    // Export controls
    ["scopeAllBtn", "scopeStarredBtn"].forEach((id) => {
      byId(id).addEventListener("click", async () => {
        const onlyStarred = id === "scopeStarredBtn";
        state.settings = await Storage.saveSettings({
          exportOptions: { onlyStarred: onlyStarred }
        });
        refreshExportPreview();
      });
    });

    [
      ["optFrontmatter", "includeFrontmatter"],
      ["optUser", "includeUser"],
      ["optAssistant", "includeAssistant"],
      ["optAttribution", "includeAttribution"]
    ].forEach(([domId, optKey]) => {
      byId(domId).addEventListener("change", async (e) => {
        const patch = {};
        patch[optKey] = Boolean(e.target.checked);
        state.settings = await Storage.saveSettings({ exportOptions: patch });
        refreshExportPreview();
      });
    });

    byId("copyMarkdownBtn").addEventListener("click", async () => {
      if (!state.exportMarkdown) {
        await refreshExportPreview();
      }
      if (!state.exportMarkdown) {
        showToast(tr("noStarredForExport"));
        return;
      }
      await copyText(state.exportMarkdown);
    });

    byId("downloadMdBtn").addEventListener("click", async () => {
      if (!state.exportMarkdown) {
        await refreshExportPreview();
      }
      if (!state.exportMarkdown) {
        showToast(tr("noStarredForExport"));
        return;
      }
      const slug = Common.slugifyFilename(
        state.outline ? state.outline.title : "threaddock-chat"
      );
      downloadFile(
        slug + ".md",
        state.exportMarkdown,
        "text/markdown;charset=utf-8"
      );
    });

    byId("printPdfBtn").addEventListener("click", async () => {
      if (!state.outline) return;
      const opts = state.settings.exportOptions;
      const starredSet = new Set(state.starredKeys);
      const turns = opts.onlyStarred
        ? state.outline.turns.filter((t) => starredSet.has(t.key))
        : state.outline.turns;

      if (turns.length === 0) {
        showToast(tr("noStarredForExport"));
        return;
      }

      await Storage.setPendingPrint({
        title: state.outline.title,
        platform: state.outline.platform,
        platformLabel: state.outline.platformLabel,
        url: state.outline.url,
        exportedAt: new Date().toISOString(),
        includeUser: opts.includeUser !== false,
        includeAssistant: opts.includeAssistant !== false,
        includeAttribution: opts.includeAttribution !== false,
        turns: turns
      });

      chrome.tabs.create({
        url: chrome.runtime.getURL("sidepanel/print.html")
      });
    });
  }

  function bindRuntimeListeners() {
    if (!global.chrome || !global.chrome.runtime || !global.chrome.runtime.onMessage) {
      return;
    }

    global.chrome.runtime.onMessage.addListener((message, sender) => {
      if (!message || !message.type) return;

      if (message.type === "TD_TAB_CHANGED") {
        if (
          typeof message.windowId === "number" &&
          typeof state.windowId === "number" &&
          message.windowId !== state.windowId
        ) {
          return;
        }
        refreshActiveTab();
        return;
      }

      if (message.type === "TD_OUTLINE_UPDATED" && message.payload) {
        const senderTabId = sender && sender.tab ? sender.tab.id : null;
        if (senderTabId !== null && senderTabId !== state.activeTabId) {
          return;
        }
        if (
          state.outline &&
          state.outline.fingerprint === message.payload.fingerprint
        ) {
          return;
        }
        const prevUrl = (state.outline && state.outline.url) || state.activeTabUrl;
        resetOutlineStateOnThreadChange(prevUrl, message.payload.url);
        state.platform = message.payload.platform || state.platform;
        state.activeTabUrl = message.payload.url || state.activeTabUrl;
        state.outline = message.payload;
        state.connectionError = false;
        if (state.allCollapsed && Array.isArray(message.payload.turns)) {
          state.collapsedTurns.clear();
          message.payload.turns.forEach((t) => state.collapsedTurns.add(t.key));
        }
        syncSavedAndStars().then(() => {
          renderHeaderAndActiveBar();
          updateVisibility();
          safeRequestOutlineRender();
          if (state.activeTab === "export") {
            refreshExportPreview();
          }
        });
        return;
      }

      if (message.type === "TD_ACTIVE_TURN" && message.turnKey) {
        const senderTabId = sender && sender.tab ? sender.tab.id : null;
        if (senderTabId !== null && senderTabId !== state.activeTabId) {
          return;
        }
        if (state.activeTurnKey !== message.turnKey) {
          state.activeTurnKey = message.turnKey;
          updateActiveTurnClass();
        }
      }
    });
  }

  async function init() {
    state.settings = await Storage.getSettings();
    state.lang = state.settings.lang;
    bindEvents();
    bindRuntimeListeners();
    await refreshActiveTab();
  }

  document.addEventListener("DOMContentLoaded", init);
})(globalThis);
