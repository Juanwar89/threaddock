(function () {
  "use strict";

  const Common = globalThis.ThreadDockCommon;
  const Storage = globalThis.ThreadDockStorage;

  function el(tag, className, textContent) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (textContent !== undefined && textContent !== null) {
      node.textContent = String(textContent);
    }
    return node;
  }

  async function renderPrintView() {
    const settings = await Storage.getSettings();
    const lang = settings.lang || "en";

    document.getElementById("printNowBtn").textContent = Common.t(
      lang,
      "printAction"
    );
    document.getElementById("closePrintBtn").textContent = Common.t(
      lang,
      "closeAction"
    );

    document.getElementById("printNowBtn").addEventListener("click", () => {
      window.print();
    });
    document.getElementById("closePrintBtn").addEventListener("click", () => {
      window.close();
    });

    const payload = await Storage.consumePendingPrint();
    const root = document.getElementById("printRoot");

    if (!payload || !Array.isArray(payload.turns) || payload.turns.length === 0) {
      root.appendChild(
        el("div", "empty-msg", Common.t(lang, "pdfReadyEmpty"))
      );
      return;
    }

    const titleText = payload.title || Common.t(lang, "untitledChat");
    document.title = titleText + " — ThreadDock";

    const header = el("header", "doc-header");
    header.appendChild(el("h1", "doc-title", titleText));

    const meta = el("div", "doc-meta");
    meta.appendChild(
      el(
        "span",
        "",
        Common.t(lang, "platformLabel") +
          ": " +
          (payload.platformLabel || payload.platform || "AI")
      )
    );
    meta.appendChild(
      el(
        "span",
        "",
        Common.t(lang, "turnsCount", { count: payload.turns.length })
      )
    );
    if (payload.exportedAt) {
      meta.appendChild(
        el(
          "span",
          "",
          Common.t(lang, "exportedAtLabel") +
            ": " +
            payload.exportedAt.slice(0, 10)
        )
      );
    }
    if (payload.url && /^https?:\/\//i.test(payload.url)) {
      const link = document.createElement("a");
      link.href = payload.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = payload.url;
      meta.appendChild(link);
    }

    header.appendChild(meta);
    root.appendChild(header);

    payload.turns.forEach((turn) => {
      const section = el("section", "print-turn");
      section.appendChild(
        el("h2", "turn-title", "#" + turn.index + " — " + (turn.promptPreview || ""))
      );

      if (payload.includeUser !== false && turn.promptText) {
        section.appendChild(
          el("div", "role-pill role-user", Common.t(lang, "promptLabel"))
        );
        section.appendChild(el("pre", "user-prompt-box", turn.promptText));
      }

      if (payload.includeAssistant !== false && turn.assistantMarkdown) {
        section.appendChild(
          el("div", "role-pill role-assistant", Common.t(lang, "responseLabel"))
        );
        const body = el("div", "md-body");
        body.appendChild(
          Common.renderMarkdownToFragment(document, turn.assistantMarkdown)
        );
        section.appendChild(body);
      }

      root.appendChild(section);
    });

    if (payload.includeAttribution !== false) {
      const footer = el("footer", "doc-footer");
      footer.appendChild(
        el("span", "", Common.t(lang, "printFooterCredit") + " · ")
      );
      const tdLink = document.createElement("a");
      tdLink.href = "https://juanwar89.github.io/threaddock/";
      tdLink.target = "_blank";
      tdLink.rel = "noopener noreferrer";
      tdLink.textContent = "juanwar89.github.io/threaddock";
      footer.appendChild(tdLink);
      root.appendChild(footer);
    }

    setTimeout(() => {
      window.print();
    }, 280);
  }

  document.addEventListener("DOMContentLoaded", renderPrintView);
})();
