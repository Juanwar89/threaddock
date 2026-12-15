(function (global) {
  "use strict";

  const Common = global.ThreadDockCommon;
  const KEYS = {
    LIBRARY: "td_library_v1",
    STARS: "td_stars_v1",
    SETTINGS: "td_settings_v1",
    PENDING_PRINT: "td_pending_print_v1"
  };

  function makeId(prefix) {
    if (global.crypto && typeof global.crypto.randomUUID === "function") {
      return prefix + "_" + global.crypto.randomUUID().slice(0, 8);
    }
    return (
      prefix +
      "_" +
      Date.now().toString(36) +
      Math.random().toString(36).slice(2, 7)
    );
  }

  function storageGet(key) {
    return new Promise((resolve) => {
      global.chrome.storage.local.get([key], (result) => {
        resolve(result ? result[key] : undefined);
      });
    });
  }

  function storageSet(obj) {
    return new Promise((resolve) => {
      global.chrome.storage.local.set(obj, () => resolve());
    });
  }

  function buildStarterFolders(lang) {
    const isEs = lang === "es";
    return [
      {
        id: "fld_work",
        name: isEs ? "Trabajo" : "Work",
        color: Common.FOLDER_COLORS[0]
      },
      {
        id: "fld_study",
        name: isEs ? "Estudio" : "Study",
        color: Common.FOLDER_COLORS[2]
      },
      {
        id: "fld_code",
        name: isEs ? "Código" : "Code",
        color: Common.FOLDER_COLORS[3]
      }
    ];
  }

  async function ensureLibrary() {
    let lib = await storageGet(KEYS.LIBRARY);
    if (!lib || !Array.isArray(lib.folders) || !Array.isArray(lib.threads)) {
      const settings = await getSettings();
      lib = {
        folders: buildStarterFolders(settings.lang),
        threads: []
      };
      await storageSet({ [KEYS.LIBRARY]: lib });
    }
    return lib;
  }

  async function getLibrary() {
    return ensureLibrary();
  }

  async function createFolder(name, color) {
    const cleanName = String(name || "").trim().slice(0, 40);
    if (!cleanName) return null;
    const lib = await ensureLibrary();
    const folder = {
      id: makeId("fld"),
      name: cleanName,
      color: Common.FOLDER_COLORS.includes(color)
        ? color
        : Common.FOLDER_COLORS[0]
    };
    lib.folders.push(folder);
    await storageSet({ [KEYS.LIBRARY]: lib });
    return folder;
  }

  async function renameFolder(id, name, color) {
    const lib = await ensureLibrary();
    const target = lib.folders.find((f) => f.id === id);
    if (!target) return null;
    if (typeof name === "string" && name.trim()) {
      target.name = name.trim().slice(0, 40);
    }
    if (color && Common.FOLDER_COLORS.includes(color)) {
      target.color = color;
    }
    await storageSet({ [KEYS.LIBRARY]: lib });
    return target;
  }

  async function deleteFolder(id) {
    const lib = await ensureLibrary();
    lib.folders = lib.folders.filter((f) => f.id !== id);
    lib.threads = lib.threads.map((th) =>
      th.folderId === id ? Object.assign({}, th, { folderId: null }) : th
    );
    await storageSet({ [KEYS.LIBRARY]: lib });
    return lib;
  }

  async function upsertThread(data) {
    const canonicalUrl = Common.normalizeThreadUrl(data.url);
    if (!canonicalUrl) return null;
    const lib = await ensureLibrary();
    const now = Date.now();
    const existingIndex = lib.threads.findIndex(
      (th) => th.url === canonicalUrl
    );
    const cleanTitle =
      String(data.title || "").trim().slice(0, 140) || "Untitled Conversation";
    const cleanPlatform = Common.PLATFORMS[data.platform]
      ? data.platform
      : Common.detectPlatformFromUrl(canonicalUrl) || "chatgpt";
    const validFolderId =
      data.folderId && lib.folders.some((f) => f.id === data.folderId)
        ? data.folderId
        : null;

    if (existingIndex >= 0) {
      const prev = lib.threads[existingIndex];
      const updated = Object.assign({}, prev, {
        title: cleanTitle,
        platform: cleanPlatform,
        folderId:
          data.folderId !== undefined ? validFolderId : prev.folderId,
        note:
          data.note !== undefined
            ? String(data.note).trim().slice(0, 240)
            : prev.note || "",
        turnCount:
          typeof data.turnCount === "number" ? data.turnCount : prev.turnCount,
        updatedAt: now
      });
      lib.threads[existingIndex] = updated;
      await storageSet({ [KEYS.LIBRARY]: lib });
      return updated;
    }

    const thread = {
      id: makeId("thr"),
      url: canonicalUrl,
      title: cleanTitle,
      platform: cleanPlatform,
      folderId: validFolderId,
      note: String(data.note || "").trim().slice(0, 240),
      turnCount: typeof data.turnCount === "number" ? data.turnCount : 0,
      savedAt: now,
      updatedAt: now
    };
    lib.threads.unshift(thread);
    await storageSet({ [KEYS.LIBRARY]: lib });
    return thread;
  }

  async function updateThread(id, patch) {
    const lib = await ensureLibrary();
    const idx = lib.threads.findIndex((th) => th.id === id);
    if (idx < 0) return null;
    const prev = lib.threads[idx];
    const nextFolderId =
      patch.folderId === null
        ? null
        : patch.folderId !== undefined &&
          lib.folders.some((f) => f.id === patch.folderId)
        ? patch.folderId
        : prev.folderId;
    const updated = Object.assign({}, prev, {
      title:
        typeof patch.title === "string" && patch.title.trim()
          ? patch.title.trim().slice(0, 140)
          : prev.title,
      folderId: nextFolderId,
      note:
        patch.note !== undefined
          ? String(patch.note).trim().slice(0, 240)
          : prev.note || "",
      updatedAt: Date.now()
    });
    lib.threads[idx] = updated;
    await storageSet({ [KEYS.LIBRARY]: lib });
    return updated;
  }

  async function deleteThread(id) {
    const lib = await ensureLibrary();
    lib.threads = lib.threads.filter((th) => th.id !== id);
    await storageSet({ [KEYS.LIBRARY]: lib });
    return lib;
  }

  async function findThreadByUrl(url) {
    const canonicalUrl = Common.normalizeThreadUrl(url);
    if (!canonicalUrl) return null;
    const lib = await ensureLibrary();
    return lib.threads.find((th) => th.url === canonicalUrl) || null;
  }

  async function getStarsMap() {
    const map = await storageGet(KEYS.STARS);
    return map && typeof map === "object" ? map : {};
  }

  async function getStars(canonicalUrl) {
    const norm = Common.normalizeThreadUrl(canonicalUrl);
    if (!norm) return [];
    const map = await getStarsMap();
    return Array.isArray(map[norm]) ? map[norm] : [];
  }

  async function toggleStar(canonicalUrl, turnKey) {
    const norm = Common.normalizeThreadUrl(canonicalUrl);
    if (!norm || !turnKey) return [];
    const map = await getStarsMap();
    const current = Array.isArray(map[norm]) ? map[norm].slice() : [];
    const idx = current.indexOf(turnKey);
    if (idx >= 0) {
      current.splice(idx, 1);
    } else {
      current.push(turnKey);
    }
    map[norm] = current;
    await storageSet({ [KEYS.STARS]: map });
    return current;
  }

  async function getSettings() {
    const saved = await storageGet(KEYS.SETTINGS);
    const defaults = {
      lang: Common.detectDefaultLang(),
      exportOptions: {
        includeFrontmatter: true,
        includeUser: true,
        includeAssistant: true,
        includeAttribution: true,
        onlyStarred: false
      }
    };
    if (!saved || typeof saved !== "object") {
      return defaults;
    }
    return {
      lang: saved.lang === "es" || saved.lang === "en" ? saved.lang : defaults.lang,
      exportOptions: Object.assign(
        {},
        defaults.exportOptions,
        saved.exportOptions || {}
      )
    };
  }

  async function saveSettings(patch) {
    const current = await getSettings();
    const next = {
      lang:
        patch && (patch.lang === "es" || patch.lang === "en")
          ? patch.lang
          : current.lang,
      exportOptions: Object.assign(
        {},
        current.exportOptions,
        (patch && patch.exportOptions) || {}
      )
    };
    await storageSet({ [KEYS.SETTINGS]: next });
    return next;
  }

  async function exportBackupPayload() {
    const lib = await ensureLibrary();
    const stars = await getStarsMap();
    const settings = await getSettings();
    return {
      app: "ThreadDock",
      version: 1,
      exportedAt: new Date().toISOString(),
      library: lib,
      stars: stars,
      settings: settings
    };
  }

  async function importBackupPayload(parsedObj) {
    if (!parsedObj || typeof parsedObj !== "object") {
      throw new Error("Invalid backup payload");
    }
    const sourceLib = parsedObj.library || parsedObj;
    if (
      !Array.isArray(sourceLib.folders) &&
      !Array.isArray(sourceLib.threads)
    ) {
      throw new Error("Missing folders or threads array");
    }

    const lib = await ensureLibrary();
    const folderIdMap = new Map();
    let foldersAdded = 0;
    let threadsUpserted = 0;

    const incomingFolders = Array.isArray(sourceLib.folders)
      ? sourceLib.folders
      : [];
    incomingFolders.forEach((f) => {
      if (!f || typeof f.name !== "string" || !f.name.trim()) return;
      const cleanName = f.name.trim().slice(0, 40);
      const existing = lib.folders.find(
        (cur) =>
          cur.id === f.id ||
          cur.name.toLowerCase() === cleanName.toLowerCase()
      );
      if (existing) {
        if (f.id) folderIdMap.set(f.id, existing.id);
      } else {
        const newFolder = {
          id: makeId("fld"),
          name: cleanName,
          color: Common.FOLDER_COLORS.includes(f.color)
            ? f.color
            : Common.FOLDER_COLORS[0]
        };
        lib.folders.push(newFolder);
        if (f.id) folderIdMap.set(f.id, newFolder.id);
        foldersAdded += 1;
      }
    });

    const incomingThreads = Array.isArray(sourceLib.threads)
      ? sourceLib.threads
      : [];
    incomingThreads.forEach((th) => {
      if (!th || typeof th.url !== "string") return;
      const canonical = Common.normalizeThreadUrl(th.url);
      if (!canonical) return;
      const mappedFolderId =
        th.folderId && folderIdMap.has(th.folderId)
          ? folderIdMap.get(th.folderId)
          : th.folderId && lib.folders.some((f) => f.id === th.folderId)
          ? th.folderId
          : null;
      const platform = Common.PLATFORMS[th.platform]
        ? th.platform
        : Common.detectPlatformFromUrl(canonical) || "chatgpt";
      const existingIdx = lib.threads.findIndex((cur) => cur.url === canonical);
      const record = {
        id:
          existingIdx >= 0 ? lib.threads[existingIdx].id : makeId("thr"),
        url: canonical,
        title:
          String(th.title || "").trim().slice(0, 140) ||
          "Untitled Conversation",
        platform: platform,
        folderId: mappedFolderId,
        note: String(th.note || "").trim().slice(0, 240),
        turnCount: typeof th.turnCount === "number" ? th.turnCount : 0,
        savedAt: th.savedAt || Date.now(),
        updatedAt: th.updatedAt || Date.now()
      };
      if (existingIdx >= 0) {
        lib.threads[existingIdx] = record;
      } else {
        lib.threads.unshift(record);
      }
      threadsUpserted += 1;
    });

    await storageSet({ [KEYS.LIBRARY]: lib });

    if (parsedObj.stars && typeof parsedObj.stars === "object") {
      const currentStars = await getStarsMap();
      Object.keys(parsedObj.stars).forEach((rawUrl) => {
        const norm = Common.normalizeThreadUrl(rawUrl);
        if (!norm || !Array.isArray(parsedObj.stars[rawUrl])) return;
        const merged = new Set([
          ...(currentStars[norm] || []),
          ...parsedObj.stars[rawUrl].filter((k) => typeof k === "string")
        ]);
        currentStars[norm] = Array.from(merged);
      });
      await storageSet({ [KEYS.STARS]: currentStars });
    }

    return { foldersAdded, threadsUpserted };
  }

  async function setPendingPrint(payload) {
    await storageSet({ [KEYS.PENDING_PRINT]: payload });
  }

  async function consumePendingPrint() {
    const data = await storageGet(KEYS.PENDING_PRINT);
    return data || null;
  }

  global.ThreadDockStorage = {
    getLibrary,
    createFolder,
    renameFolder,
    deleteFolder,
    upsertThread,
    updateThread,
    deleteThread,
    findThreadByUrl,
    getStars,
    toggleStar,
    getSettings,
    saveSettings,
    exportBackupPayload,
    importBackupPayload,
    setPendingPrint,
    consumePendingPrint
  };
})(globalThis);
