"""Real Headless Chromium E2E tests for ThreadDock TOC jumps, SPA chat switches,
React <Activity> hidden DOM isolation, rapid index clicking, detached node recovery,
and Side Panel pointer-down race protection.
"""

from __future__ import annotations

import functools
import http.server
import json
import re
import shutil
import socketserver
import subprocess
import tempfile
import threading
import unittest
from pathlib import Path

TD_ROOT = Path(__file__).resolve().parent.parent
EXT_DIR = TD_ROOT / "extension"


def find_chromium_binary() -> str | None:
    candidates = [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    ]
    for path in candidates:
        if Path(path).is_file():
            return path
    for cmd in ("chrome", "google-chrome", "chromium", "msedge"):
        found = shutil.which(cmd)
        if found:
            return found
    return None


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:  # noqa: A002
        return


class ReusableTCPServer(socketserver.TCPServer):
    allow_reuse_address = True


def run_headless_dom(browser_bin: str, url: str, timeout_s: int = 25) -> str:
    with tempfile.TemporaryDirectory() as profile_dir:
        cmd = [
            browser_bin,
            "--headless=new",
            "--disable-gpu",
            "--no-first-run",
            "--no-default-browser-check",
            "--window-size=1280,800",
            f"--user-data-dir={profile_dir}",
            "--virtual-time-budget=12000",
            "--dump-dom",
            url,
        ]
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout_s,
            check=False,
        )
        if proc.returncode != 0 and not proc.stdout:
            raise RuntimeError(f"Chromium headless failed ({proc.returncode}): {proc.stderr}")
        return proc.stdout


E2E_CONTENT_HARNESS_HTML = r"""<!DOCTYPE html>
<html lang="es" data-threaddock-sandbox="chatgpt">
<head>
  <meta charset="UTF-8">
  <title>Qué atrae a las mujeres - ChatGPT</title>
  <link rel="stylesheet" href="/extension/content/content.css">
  <style>
    html, body {
      margin: 0;
      padding: 0;
      height: 100%;
      overflow: hidden;
      font-family: system-ui, sans-serif;
    }
    .sticky-header {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: 56px;
      background: #ffffff;
      border-bottom: 1px solid #e5e7eb;
      z-index: 20;
    }
    .scroll-shell {
      height: 760px;
      overflow-y: auto;
      padding-top: 64px;
      box-sizing: border-box;
    }
    .turn-spacer {
      height: 460px;
      padding: 16px;
      margin-bottom: 24px;
      border: 1px solid #e5e7eb;
    }
    .display-contents-wrap {
      display: contents;
    }
  </style>
</head>
<body>
  <div class="sticky-header">ChatGPT Top Bar</div>
  <div class="scroll-shell" data-scroll-root="true" id="scrollRoot">
    <main id="chatMain"></main>
  </div>
  <pre id="testResults">RUNNING</pre>

  <script>
    (function () {
      const listeners = [];
      const emitted = [];
      window.__TD_TEST_HARNESS__ = {
        emitted: emitted,
        sendToContent: function (msg) {
          let resp = undefined;
          for (let i = 0; i < listeners.length; i += 1) {
            listeners[i](msg, {}, function (r) { resp = r; });
          }
          return resp;
        }
      };
      window.chrome = {
        runtime: {
          onMessage: {
            addListener: function (fn) { listeners.push(fn); }
          },
          sendMessage: function (payload) {
            emitted.push(payload);
            return Promise.resolve({ ok: true });
          }
        }
      };
    })();
  </script>
  <script src="/extension/content/markdown.js"></script>
  <script src="/extension/content/adapters.js"></script>
  <script src="/extension/content/content.js"></script>
  <script>
    (async function runSuite() {
      const H = window.__TD_TEST_HARNESS__;
      const main = document.getElementById("chatMain");
      const scrollRoot = document.getElementById("scrollRoot");
      const report = { assertions: [], errors: [] };

      function check(name, cond, detail) {
        report.assertions.push({ name: name, ok: Boolean(cond), detail: detail || "" });
        if (!cond) {
          report.errors.push(name + (detail ? " -> " + detail : ""));
        }
      }

      function wait(ms) {
        return new Promise((r) => setTimeout(r, ms));
      }

      function clearNode(n) {
        while (n.firstChild) n.removeChild(n.firstChild);
      }

      function mkEl(tag, attrs, children) {
        const node = document.createElement(tag);
        if (attrs) {
          Object.keys(attrs).forEach((k) => {
            if (k === "className") node.className = attrs[k];
            else if (k === "textContent") node.textContent = attrs[k];
            else node.setAttribute(k, attrs[k]);
          });
        }
        (children || []).forEach((c) => {
          if (typeof c === "string") node.appendChild(document.createTextNode(c));
          else if (c) node.appendChild(c);
        });
        return node;
      }

      try {
        // =========================================================================
        // TEST 1: React 19 <Activity mode="hidden"> (display:none / hidden / inert)
        // =========================================================================
        history.replaceState({}, "", "/c/chat-active-1");
        clearNode(main);

        const hiddenPrevChat = mkEl("div", { style: "display: none !important;" }, [
          mkEl("article", { "data-testid": "conversation-turn-1", className: "turn-spacer" }, [
            mkEl("div", { "data-message-author-role": "user" }, [
              mkEl("div", { className: "whitespace-pre-wrap", textContent: "Prompt fantasma del chat anterior" })
            ])
          ]),
          mkEl("article", { "data-testid": "conversation-turn-2", className: "turn-spacer" }, [
            mkEl("div", { "data-message-author-role": "assistant" }, [
              mkEl("div", { className: "markdown" }, [
                mkEl("h2", { textContent: "1. Acepta esta verdad (aunque duela)" }),
                mkEl("h2", { textContent: "2. Regla número uno" }),
                mkEl("p", { textContent: "Texto oculto que jamás debe salir en el TOC." })
              ])
            ])
          ])
        ]);

        const inertPrevChat = mkEl("div", { inert: "", "aria-hidden": "true" }, [
          mkEl("article", { "data-testid": "conversation-turn-99", className: "turn-spacer" }, [
            mkEl("div", { "data-message-author-role": "user" }, [
              mkEl("div", { className: "whitespace-pre-wrap", textContent: "Otro turno inerte oculto" })
            ])
          ])
        ]);

        const activeChatWrap = mkEl("div", {}, [
          mkEl("article", { "data-testid": "conversation-turn-1", className: "turn-spacer" }, [
            mkEl("div", { "data-message-author-role": "user" }, [
              mkEl("div", { className: "whitespace-pre-wrap", textContent: "Primer mensaje visible real" })
            ])
          ]),
          mkEl("article", { "data-testid": "conversation-turn-2", className: "turn-spacer" }, [
            mkEl("div", { "data-message-author-role": "assistant" }, [
              mkEl("div", { className: "markdown" }, [
                mkEl("h2", { textContent: "Subtítulo Real A" }),
                mkEl("p", { textContent: "Respuesta real del chat activo." })
              ])
            ])
          ]),
          mkEl("article", { "data-testid": "conversation-turn-3", className: "turn-spacer" }, [
            mkEl("div", { "data-message-author-role": "user" }, [
              mkEl("div", { className: "whitespace-pre-wrap", textContent: "Segundo mensaje visible real" })
            ])
          ]),
          mkEl("article", { "data-testid": "conversation-turn-4", className: "turn-spacer" }, [
            mkEl("div", { "data-message-author-role": "assistant" }, [
              mkEl("div", { className: "markdown" }, [
                mkEl("h2", { textContent: "Subtítulo Real B" }),
                mkEl("p", { textContent: "Segunda respuesta real." })
              ])
            ])
          ])
        ]);

        main.appendChild(hiddenPrevChat);
        main.appendChild(inertPrevChat);
        main.appendChild(activeChatWrap);

        const outline1 = H.sendToContent({ type: "TD_GET_OUTLINE" });
        check("T1_outline_ok", outline1 && outline1.ok && outline1.data.turns.length === 2, JSON.stringify(outline1 && outline1.data && outline1.data.turns.map(t => t.promptPreview)));
        check(
          "T1_no_hidden_headings",
          outline1.data.stats.headings === 2 &&
            !JSON.stringify(outline1.data).includes("Acepta esta verdad") &&
            !JSON.stringify(outline1.data).includes("fantasma"),
          "headings=" + outline1.data.stats.headings
        );

        const jumpT1Turn2 = H.sendToContent({
          type: "TD_SCROLL_TO",
          turnKey: "turn-2",
          stableId: outline1.data.turns[1].stableId,
          promptSig: outline1.data.turns[1].promptSig
        });
        await wait(240);
        check("T1_jump_turn2_scrolled", jumpT1Turn2 && jumpT1Turn2.ok && scrollRoot.scrollTop > 350, "scrollTop=" + scrollRoot.scrollTop);

        // =========================================================================
        // TEST 2: SPA pushState Race Condition (URL changes BEFORE old DOM unmounts)
        // =========================================================================
        history.pushState({}, "", "/c/chat-second-race");
        // Immediately query outline BEFORE replacing DOM (exact Chrome tabs.onUpdated race!)
        const raceOutline = H.sendToContent({ type: "TD_GET_OUTLINE" });
        check(
          "T2_spa_race_blocks_old_dom_poisoning",
          raceOutline && raceOutline.ok && raceOutline.data.turns.length === 0,
          "turns during transition=" + (raceOutline && raceOutline.data ? raceOutline.data.turns.length : -1)
        );

        // Now mount the new chat with shorter prompts & fewer turns
        clearNode(main);
        scrollRoot.scrollTop = 0;
        main.appendChild(
          mkEl("article", { "data-testid": "conversation-turn-1", className: "turn-spacer" }, [
            mkEl("div", { "data-message-author-role": "user" }, [
              mkEl("div", { className: "whitespace-pre-wrap", textContent: "Hola" })
            ])
          ])
        );
        main.appendChild(
          mkEl("article", { "data-testid": "conversation-turn-2", className: "turn-spacer" }, [
            mkEl("div", { "data-message-author-role": "assistant" }, [
              mkEl("div", { className: "markdown" }, [
                mkEl("h2", { textContent: "Bienvenida Corta" }),
                mkEl("p", { textContent: "Respuesta nueva." })
              ])
            ])
          ])
        );

        const postRaceOutline = H.sendToContent({ type: "TD_GET_OUTLINE" });
        check(
          "T2_post_race_clean_single_turn",
          postRaceOutline &&
            postRaceOutline.ok &&
            postRaceOutline.data.turns.length === 1 &&
            postRaceOutline.data.turns[0].promptText === "Hola",
          JSON.stringify(postRaceOutline && postRaceOutline.data && postRaceOutline.data.turns)
        );

        // =========================================================================
        // TEST 3: Stress Test — 12 Turns, display:contents, Duplicate Prompts ("si"),
        // Rapid Consecutive Clicks, and Detached Heading Recovery After React Re-render
        // =========================================================================
        history.pushState({}, "", "/c/chat-stress-12");
        clearNode(main);
        scrollRoot.scrollTop = 0;

        for (let i = 1; i <= 12; i += 1) {
          const promptTxt = (i === 3 || i === 7) ? "si" : ("Pregunta profunda número " + i);
          const userWrap = mkEl("section", { "data-turn": "user", className: "display-contents-wrap" }, [
            mkEl("div", { className: "turn-spacer user-message-bubble-color", textContent: promptTxt })
          ]);
          const assistantBody = mkEl("div", { className: "markdown" }, [
            mkEl("h2", { textContent: "Sección Principal " + i + ".1" }),
            mkEl("p", { textContent: "Explicación extensa del bloque " + i }),
            mkEl("h3", { textContent: "Detalle Técnico " + i + ".2" }),
            mkEl("p", { textContent: "Conclusión del bloque " + i })
          ]);
          const asstWrap = mkEl("section", { "data-turn": "assistant", className: "turn-spacer", id: "asst-sec-" + i }, [
            assistantBody
          ]);
          main.appendChild(userWrap);
          main.appendChild(asstWrap);
        }

        const stressOutline = H.sendToContent({ type: "TD_GET_OUTLINE" });
        check("T3_all_12_turns_extracted", stressOutline && stressOutline.data.turns.length === 12, "turns=" + stressOutline.data.turns.length);
        check(
          "T3_duplicate_si_prompts_distinct_stable_ids",
          stressOutline.data.turns[2].stableId !== stressOutline.data.turns[6].stableId,
          stressOutline.data.turns[2].stableId + " vs " + stressOutline.data.turns[6].stableId
        );

        // Rapid fire clicks across multiple indices without waiting in between
        const rapidSequence = [9, 1, 11, 4, 7, 2, 10];
        let lastJumpRes = null;
        for (let r = 0; r < rapidSequence.length; r += 1) {
          const idx = rapidSequence[r];
          const tObj = stressOutline.data.turns[idx];
          lastJumpRes = H.sendToContent({
            type: "TD_SCROLL_TO",
            turnKey: tObj.key,
            stableId: tObj.stableId,
            promptSig: tObj.promptSig,
            promptPreview: tObj.promptPreview
          });
        }
        await wait(300);
        // Should land accurately on turn #11 (index 10), NOT hijacked by earlier rapid clicks!
        const targetTurn11User = main.children[10 * 2].firstElementChild;
        const rect11 = targetTurn11User.getBoundingClientRect();
        check(
          "T3_rapid_clicks_land_on_final_target",
          lastJumpRes && lastJumpRes.ok && rect11.top >= 40 && rect11.top <= 180,
          "rect11.top=" + Math.round(rect11.top) + ", scrollTop=" + Math.round(scrollRoot.scrollTop)
        );
        check(
          "T3_highlight_applied_on_box_not_display_contents",
          targetTurn11User.classList.contains("td-jump-highlight"),
          "classes=" + targetTurn11User.className
        );

        // Simulate React re-rendering Turn #6's markdown (destroying cached heading DOM nodes!)
        const asstSec6 = document.getElementById("asst-sec-6");
        clearNode(asstSec6);
        const remountedH3 = mkEl("h3", { textContent: "Detalle Técnico 6.2" });
        asstSec6.appendChild(
          mkEl("div", { className: "markdown" }, [
            mkEl("h2", { textContent: "Sección Principal 6.1" }),
            mkEl("p", { textContent: "Re-renderizado por React" }),
            remountedH3,
            mkEl("p", { textContent: "Final" })
          ])
        );

        // Immediately jump to headingIndex=1 of turn-6 WITHOUT refreshing outline first!
        const turn6 = stressOutline.data.turns[5];
        const headingJumpRes = H.sendToContent({
          type: "TD_SCROLL_TO",
          turnKey: turn6.key,
          stableId: turn6.stableId,
          promptSig: turn6.promptSig,
          headingIndex: 1,
          headingText: "Detalle Técnico 6.2"
        });
        await wait(280);
        const h3Rect = remountedH3.getBoundingClientRect();
        check(
          "T3_detached_heading_recovered_and_scrolled",
          headingJumpRes && headingJumpRes.ok && h3Rect.top >= 50 && h3Rect.top <= 300 && remountedH3.classList.contains("td-jump-highlight"),
          "h3Rect.top=" + Math.round(h3Rect.top)
        );

        // Simulate React replacing the ENTIRE outer <section> of Turn #4 (destroying assistantContainerEl too!)
        const oldAsstSec4 = document.getElementById("asst-sec-4");
        const brandNewH2Turn4 = mkEl("h2", { textContent: "Sección Principal 4.1" });
        const brandNewSec4 = mkEl("section", { "data-turn": "assistant", className: "turn-spacer", id: "asst-sec-4-new" }, [
          mkEl("div", { className: "markdown" }, [
            brandNewH2Turn4,
            mkEl("p", { textContent: "Nodo externo completamente nuevo" })
          ])
        ]);
        oldAsstSec4.replaceWith(brandNewSec4);

        const turn4 = stressOutline.data.turns[3];
        const outerReplacedJump = H.sendToContent({
          type: "TD_SCROLL_TO",
          turnKey: turn4.key,
          stableId: turn4.stableId,
          promptSig: turn4.promptSig,
          headingIndex: 0,
          headingText: "Sección Principal 4.1"
        });
        await wait(260);
        const newH2Rect = brandNewH2Turn4.getBoundingClientRect();
        check(
          "T3_full_outer_container_replacement_recovered",
          outerReplacedJump && outerReplacedJump.ok && newH2Rect.top >= 50 && newH2Rect.top <= 300 && brandNewH2Turn4.classList.contains("td-jump-highlight"),
          "newH2Rect.top=" + Math.round(newH2Rect.top)
        );

        // Test scroll edge Top & Bottom
        const topOk = H.sendToContent({ type: "TD_SCROLL_EDGE", edge: "top" });
        await wait(320);
        check("T3_scroll_edge_top", topOk && topOk.ok && scrollRoot.scrollTop <= 5, "scrollTop=" + scrollRoot.scrollTop);

        const botOk = H.sendToContent({ type: "TD_SCROLL_EDGE", edge: "bottom" });
        await wait(320);
        const maxScroll = scrollRoot.scrollHeight - scrollRoot.clientHeight;
        check("T3_scroll_edge_bottom", botOk && botOk.ok && Math.abs(scrollRoot.scrollTop - maxScroll) <= 20, "scrollTop=" + scrollRoot.scrollTop + "/" + maxScroll);

        // =========================================================================
        // TEST 4: Branch Switch / Prompt Edit Pruning (6 turns -> 2 turns on same URL)
        // =========================================================================
        // Keep only first 2 turns (4 elements: user1, asst1, user2, asst2) and remove turns 3..12
        while (main.children.length > 4) {
          main.removeChild(main.lastElementChild);
        }
        scrollRoot.scrollTop = 0;
        // Edit prompt #1 to a shorter text ("Editado corto")
        main.children[0].firstElementChild.textContent = "Editado corto";

        const branchedOutline = H.sendToContent({ type: "TD_GET_OUTLINE" });
        check(
          "T4_branch_pruned_zombie_turns",
          branchedOutline &&
            branchedOutline.ok &&
            branchedOutline.data.turns.length === 2 &&
            branchedOutline.data.turns[0].promptText === "Editado corto",
          "turns=" + (branchedOutline && branchedOutline.data ? branchedOutline.data.turns.length : -1) +
            ", p1=" + (branchedOutline && branchedOutline.data && branchedOutline.data.turns[0] ? branchedOutline.data.turns[0].promptText : "")
        );

        // =========================================================================
        // TEST 5: Ping-Pong React <Activity> (Chat A <-> Chat B) + New Chat "/" -> "/c/uuid"
        // =========================================================================
        clearNode(main);
        const panelA = mkEl("div", { id: "panelA" }, [
          mkEl("article", { "data-testid": "conversation-turn-1", className: "turn-spacer" }, [
            mkEl("div", { "data-message-author-role": "user" }, [
              mkEl("div", { className: "whitespace-pre-wrap", textContent: "Panel A Turno 1" })
            ])
          ]),
          mkEl("article", { "data-testid": "conversation-turn-2", className: "turn-spacer" }, [
            mkEl("div", { "data-message-author-role": "assistant" }, [
              mkEl("div", { className: "markdown" }, [
                mkEl("h2", { textContent: "Panel A Heading" }),
                mkEl("p", { textContent: "Contenido A" })
              ])
            ])
          ])
        ]);
        const panelB = mkEl("div", { id: "panelB", style: "display: none;" }, [
          mkEl("article", { "data-testid": "conversation-turn-1", className: "turn-spacer" }, [
            mkEl("div", { "data-message-author-role": "user" }, [
              mkEl("div", { className: "whitespace-pre-wrap", textContent: "Panel B Turno 1" })
            ])
          ]),
          mkEl("article", { "data-testid": "conversation-turn-2", className: "turn-spacer" }, [
            mkEl("div", { "data-message-author-role": "assistant" }, [
              mkEl("div", { className: "markdown" }, [
                mkEl("h2", { textContent: "Panel B Heading" }),
                mkEl("p", { textContent: "Contenido B" })
              ])
            ])
          ])
        ]);
        main.appendChild(panelA);
        main.appendChild(panelB);

        history.pushState({}, "", "/c/ping-a");
        const outA1 = H.sendToContent({ type: "TD_GET_OUTLINE" });
        check("T5_ping_a_initial", outA1.data.turns.length === 1 && outA1.data.turns[0].promptText === "Panel A Turno 1");

        // Switch to B (hide A, show B)
        panelA.style.display = "none";
        panelB.style.display = "block";
        history.pushState({}, "", "/c/ping-b");
        const outB = H.sendToContent({ type: "TD_GET_OUTLINE" });
        check("T5_ping_b_switch", outB.data.turns.length === 1 && outB.data.turns[0].promptText === "Panel B Turno 1");

        // Switch BACK to A (hide B, show A) and jump to Panel A's heading
        panelB.style.display = "none";
        panelA.style.display = "block";
        history.pushState({}, "", "/c/ping-a");
        const outA2 = H.sendToContent({ type: "TD_GET_OUTLINE" });
        const jumpBackA = H.sendToContent({
          type: "TD_SCROLL_TO",
          turnKey: "turn-1",
          stableId: outA2.data.turns[0].stableId,
          headingIndex: 0,
          headingText: "Panel A Heading"
        });
        await wait(240);
        check(
          "T5_ping_back_to_a_and_jump",
          outA2.data.turns.length === 1 &&
            outA2.data.turns[0].promptText === "Panel A Turno 1" &&
            jumpBackA.ok &&
            panelA.querySelector("h2").classList.contains("td-jump-highlight")
        );

        // New chat root "/" upgrading via replaceState to "/c/fresh-uuid"
        clearNode(main);
        history.pushState({}, "", "/");
        main.appendChild(
          mkEl("article", { "data-testid": "conversation-turn-1", className: "turn-spacer" }, [
            mkEl("div", { "data-message-author-role": "user" }, [
              mkEl("div", { className: "whitespace-pre-wrap", textContent: "Nuevo chat desde raíz" })
            ])
          ])
        );
        H.sendToContent({ type: "TD_GET_OUTLINE" });
        history.replaceState({}, "", "/c/fresh-uuid-999");
        const upgradedOut = H.sendToContent({ type: "TD_GET_OUTLINE" });
        check(
          "T5_root_to_uuid_upgrade_keeps_turn",
          upgradedOut.data.turns.length === 1 && upgradedOut.data.turns[0].promptText === "Nuevo chat desde raíz",
          JSON.stringify(upgradedOut.data.turns)
        );

        // Copy turn & Export verification
        const copyRes = H.sendToContent({
          type: "TD_COPY_TURN",
          turnKey: "turn-99-stale",
          stableId: upgradedOut.data.turns[0].stableId,
          includeUser: true,
          includeAssistant: true
        });
        const exportRes = H.sendToContent({
          type: "TD_BUILD_EXPORT",
          options: { includeFrontmatter: true, includeUser: true, includeAssistant: true, onlyStarred: false }
        });
        check(
          "T5_copy_by_stable_id_and_export",
          copyRes && copyRes.ok && copyRes.markdown.includes("Nuevo chat desde raíz") &&
            exportRes && exportRes.ok && exportRes.markdown.includes("fresh-uuid-999")
        );

      } catch (err) {
        report.errors.push("Unhandled exception: " + (err && err.stack ? err.stack : String(err)));
      }

      report.ok = report.errors.length === 0;
      document.getElementById("testResults").textContent = JSON.stringify(report);
    })();
  </script>
</body>
</html>
"""


E2E_SIDEPANEL_HARNESS_JS = r"""
(function () {
  const storageDb = {};
  const runtimeListeners = [];
  const sentTabMessages = [];
  const runtimeMessages = [];
  let simulateDisconnectedRemaining = 0;

  const initialOutline = {
    platform: "chatgpt",
    platformLabel: "ChatGPT",
    url: "https://chatgpt.com/c/sidepanel-test-1",
    title: "Sidepanel Stress Chat",
    fingerprint: "fp-1",
    stats: { turns: 2, headings: 1, codeBlocks: 1, words: 42 },
    turns: [
      {
        index: 1,
        key: "turn-1",
        stableId: "id:msg-1",
        promptSig: "primer prompt",
        promptText: "Primer prompt",
        promptPreview: "Primer prompt",
        assistantMarkdown: "## Subuno\nHola",
        assistantHeadings: [{ level: 2, text: "Subuno", headingIndex: 0 }],
        codeBlockCount: 1,
        wordCount: 20
      },
      {
        index: 2,
        key: "turn-2",
        stableId: "id:msg-2",
        promptSig: "segundo prompt",
        promptText: "Segundo prompt",
        promptPreview: "Segundo prompt",
        assistantMarkdown: "Respuesta dos",
        assistantHeadings: [],
        codeBlockCount: 0,
        wordCount: 22
      }
    ]
  };

  let currentOutline = initialOutline;

  window.__SP_HARNESS__ = {
    sentTabMessages: sentTabMessages,
    runtimeMessages: runtimeMessages,
    setDisconnectedOnce: function () { simulateDisconnectedRemaining = 2; },
    setCurrentOutline: function (o) { currentOutline = o; },
    emitRuntime: function (msg, sender) {
      runtimeListeners.forEach((fn) => fn(msg, sender || { tab: { id: 101 } }));
    }
  };

  window.chrome = {
    i18n: { getUILanguage: () => "es" },
    storage: {
      local: {
        get: (keys, cb) => {
          const out = {};
          (keys || []).forEach((k) => { out[k] = storageDb[k]; });
          cb(out);
        },
        set: (obj, cb) => {
          Object.assign(storageDb, obj);
          if (cb) cb();
        }
      }
    },
    tabs: {
      query: (_q) => Promise.resolve([{ id: 101, windowId: 1, url: currentOutline.url }]),
      create: (_opts) => Promise.resolve({}),
      sendMessage: (tabId, message, cb) => {
        sentTabMessages.push({ tabId: tabId, message: message });
        if (simulateDisconnectedRemaining > 0 && message.type === "TD_SCROLL_TO") {
          simulateDisconnectedRemaining -= 1;
          window.chrome.runtime.lastError = { message: "Could not establish connection." };
          cb(undefined);
          window.chrome.runtime.lastError = null;
          return;
        }
        if (message.type === "TD_GET_OUTLINE") {
          cb({ ok: true, data: currentOutline });
          return;
        }
        if (message.type === "TD_SCROLL_TO") {
          cb({ ok: true, resolvedTurnKey: message.turnKey });
          return;
        }
        if (message.type === "TD_SCROLL_EDGE") {
          cb({ ok: true });
          return;
        }
        cb({ ok: true });
      }
    },
    runtime: {
      lastError: null,
      getURL: (p) => "chrome-extension://test/" + p,
      sendMessage: (msg, cb) => {
        runtimeMessages.push(msg);
        if (cb) cb({ ok: true });
        return Promise.resolve({ ok: true });
      },
      onMessage: {
        addListener: (fn) => runtimeListeners.push(fn)
      }
    }
  };
})();
"""


E2E_SIDEPANEL_RUNNER_JS = r"""
(async function runSidepanelChecks() {
  const H = window.__SP_HARNESS__;
  const report = { assertions: [], errors: [] };

  function check(name, cond, detail) {
    report.assertions.push({ name: name, ok: Boolean(cond), detail: detail || "" });
    if (!cond) {
      report.errors.push(name + (detail ? " -> " + detail : ""));
    }
  }

  function wait(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  try {
    await wait(250);
    const list = document.getElementById("outlineList");
    const buttonsBefore = list.querySelectorAll(".turn-jump-btn");
    check("SP1_rendered_2_turns", buttonsBefore.length === 2, "count=" + buttonsBefore.length);

    // TEST A: Pointerdown race! Press pointerdown on turn #2 button, emit TD_OUTLINE_UPDATED
    // BEFORE pointerup+click, verify original button stays alive for click AND deferred render runs after pointerup!
    const btn2 = buttonsBefore[1];
    btn2.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));

    const updatedOutline = {
      platform: "chatgpt",
      platformLabel: "ChatGPT",
      url: "https://chatgpt.com/c/sidepanel-test-1",
      title: "Sidepanel Stress Chat",
      fingerprint: "fp-2-updated-mid-click",
      stats: { turns: 3, headings: 1, codeBlocks: 1, words: 60 },
      turns: [
        ... [
          {
            index: 1,
            key: "turn-1",
            stableId: "id:msg-1",
            promptSig: "primer prompt",
            promptText: "Primer prompt",
            promptPreview: "Primer prompt",
            assistantMarkdown: "## Subuno\nHola",
            assistantHeadings: [{ level: 2, text: "Subuno", headingIndex: 0 }],
            codeBlockCount: 1,
            wordCount: 20
          },
          {
            index: 2,
            key: "turn-2",
            stableId: "id:msg-2",
            promptSig: "segundo prompt",
            promptText: "Segundo prompt",
            promptPreview: "Segundo prompt",
            assistantMarkdown: "Respuesta dos",
            assistantHeadings: [],
            codeBlockCount: 0,
            wordCount: 22
          },
          {
            index: 3,
            key: "turn-3",
            stableId: "id:msg-3",
            promptSig: "tercer prompt",
            promptText: "Tercer prompt",
            promptPreview: "Tercer prompt",
            assistantMarkdown: "Respuesta tres",
            assistantHeadings: [],
            codeBlockCount: 0,
            wordCount: 18
          }
        ]
      ]
    };
    H.setCurrentOutline(updatedOutline);
    H.emitRuntime({ type: "TD_OUTLINE_UPDATED", payload: updatedOutline }, { tab: { id: 101 } });
    await wait(60);

    check(
      "SP2_button_not_destroyed_during_pointerdown",
      btn2.isConnected === true,
      "btn2.isConnected=" + btn2.isConnected
    );

    // Complete click and pointerup
    btn2.click();
    document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    await wait(120);

    const scrollMsgs = H.sentTabMessages.filter((m) => m.message.type === "TD_SCROLL_TO");
    check(
      "SP3_click_dispatched_scroll_with_stable_id",
      scrollMsgs.length === 1 && scrollMsgs[0].message.stableId === "id:msg-2",
      JSON.stringify(scrollMsgs)
    );
    check(
      "SP4_deferred_outline_rendered_after_pointerup",
      list.querySelectorAll(".turn-jump-btn").length === 3,
      "countAfter=" + list.querySelectorAll(".turn-jump-btn").length
    );

    // TEST B: Auto-heal when content script connection drops once
    H.setDisconnectedOnce();
    const headingBtn = list.querySelector(".heading-jump-btn");
    headingBtn.click();
    await wait(300);

    const ensureCalls = H.runtimeMessages.filter((m) => m.type === "TD_ENSURE_CONTENT_SCRIPT");
    const allScrollMsgs = H.sentTabMessages.filter((m) => m.message.type === "TD_SCROLL_TO");
    check(
      "SP5_auto_healed_disconnected_content_script",
      ensureCalls.length >= 1 &&
        allScrollMsgs.length >= 3 &&
        allScrollMsgs[allScrollMsgs.length - 1].message.headingText === "Subuno",
      "ensure=" + ensureCalls.length + ", scrolls=" + allScrollMsgs.length
    );

    // TEST C: Ignore TD_TAB_CHANGED from a different browser windowId
    const countBeforeOtherWin = H.sentTabMessages.length;
    H.emitRuntime({ type: "TD_TAB_CHANGED", tabId: 999, windowId: 2 });
    await wait(80);
    check(
      "SP6_ignores_other_window_tab_changed",
      H.sentTabMessages.length === countBeforeOtherWin,
      "delta=" + (H.sentTabMessages.length - countBeforeOtherWin)
    );
  } catch (err) {
    report.errors.push("Sidepanel exception: " + (err && err.stack ? err.stack : String(err)));
  }

  report.ok = report.errors.length === 0;
  const outPre = document.createElement("pre");
  outPre.id = "spTestResults";
  outPre.textContent = JSON.stringify(report);
  document.body.appendChild(outPre);
})();
"""


class ThreadDockHeadlessDomE2ETestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.browser = find_chromium_binary()
        if not cls.browser:
            raise unittest.SkipTest("No local Chrome/Edge binary found for headless DOM tests")

        cls.tmp_dir = tempfile.TemporaryDirectory()
        cls.work_root = Path(cls.tmp_dir.name)
        shutil.copytree(EXT_DIR, cls.work_root / "extension")
        shutil.copytree(TD_ROOT / "sandbox", cls.work_root / "sandbox")

        (cls.work_root / "e2e_content.html").write_text(
            E2E_CONTENT_HARNESS_HTML, encoding="utf-8"
        )

        # Build instrumented sidepanel harness using real sidepanel.html + scripts
        sp_html = (EXT_DIR / "sidepanel" / "sidepanel.html").read_text(encoding="utf-8")
        (cls.work_root / "extension" / "sidepanel" / "_sp_harness.js").write_text(
            E2E_SIDEPANEL_HARNESS_JS, encoding="utf-8"
        )
        (cls.work_root / "extension" / "sidepanel" / "_sp_runner.js").write_text(
            E2E_SIDEPANEL_RUNNER_JS, encoding="utf-8"
        )
        sp_test_html = sp_html.replace(
            '<script src="../shared/common.js"></script>',
            '<script src="_sp_harness.js"></script>\n  <script src="../shared/common.js"></script>',
        ).replace(
            '<script src="sidepanel.js"></script>',
            '<script src="sidepanel.js"></script>\n  <script src="_sp_runner.js"></script>',
        )
        (cls.work_root / "extension" / "sidepanel" / "sidepanel_e2e.html").write_text(
            sp_test_html, encoding="utf-8"
        )

        handler = functools.partial(QuietHandler, directory=str(cls.work_root))
        cls.httpd = ReusableTCPServer(("127.0.0.1", 0), handler)
        cls.port = cls.httpd.server_address[1]
        cls.server_thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.server_thread.start()

    @classmethod
    def tearDownClass(cls) -> None:
        if hasattr(cls, "httpd"):
            cls.httpd.shutdown()
            cls.httpd.server_close()
        if hasattr(cls, "tmp_dir"):
            cls.tmp_dir.cleanup()

    def test_content_spa_race_hidden_dom_and_rapid_toc_jumps(self) -> None:
        dom_out = run_headless_dom(
            self.browser, f"http://127.0.0.1:{self.port}/e2e_content.html"
        )
        match = re.search(r'<pre id="testResults">(.*?)</pre>', dom_out, re.S)
        self.assertIsNotNone(match, f"Missing #testResults in headless output:\n{dom_out[:1200]}")
        raw_json = (
            match.group(1)
            .replace("&quot;", '"')
            .replace("&amp;", "&")
            .replace("&lt;", "<")
            .replace("&gt;", ">")
        )
        self.assertNotEqual(raw_json, "RUNNING", "Test suite timed out before completing")
        report = json.loads(raw_json)
        self.assertTrue(
            report["ok"],
            f"Content E2E failures: {json.dumps(report, indent=2, ensure_ascii=False)}",
        )
        self.assertGreaterEqual(len(report["assertions"]), 10)

    def test_sidepanel_pointerdown_race_and_auto_heal(self) -> None:
        dom_out = run_headless_dom(
            self.browser,
            f"http://127.0.0.1:{self.port}/extension/sidepanel/sidepanel_e2e.html",
        )
        match = re.search(r'<pre id="spTestResults">(.*?)</pre>', dom_out, re.S)
        self.assertIsNotNone(match, f"Missing #spTestResults in sidepanel output:\n{dom_out[:1200]}")
        raw_json = (
            match.group(1)
            .replace("&quot;", '"')
            .replace("&amp;", "&")
            .replace("&lt;", "<")
            .replace("&gt;", ">")
        )
        report = json.loads(raw_json)
        self.assertTrue(
            report["ok"],
            f"Sidepanel E2E failures: {json.dumps(report, indent=2, ensure_ascii=False)}",
        )
        self.assertEqual(len(report["assertions"]), 6)

    def test_sandbox_all_three_platforms_pass_in_real_chromium(self) -> None:
        # Inject auto-click on #runAllChecksBtn so ChatGPT, Gemini, and Claude all run in real DOM
        sb_index = (self.work_root / "sandbox" / "index.html").read_text(encoding="utf-8")
        auto_runner = (
            '<script>window.addEventListener("load", () => {'
            'setTimeout(() => document.getElementById("runAllChecksBtn").click(), 120);'
            "});</script>"
        )
        (self.work_root / "sandbox" / "index_auto.html").write_text(
            sb_index.replace("</body>", auto_runner + "\n</body>"), encoding="utf-8"
        )
        dom_out = run_headless_dom(
            self.browser, f"http://127.0.0.1:{self.port}/sandbox/index_auto.html"
        )
        for expected in ("CHATGPT: PASS", "GEMINI: PASS", "CLAUDE: PASS"):
            self.assertIn(expected, dom_out, f"Missing '{expected}' in sandbox headless run")


if __name__ == "__main__":
    unittest.main()
