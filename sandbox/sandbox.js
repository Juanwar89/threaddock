(function () {
  "use strict";

  const Adapters = globalThis.ThreadDockAdapters;
  const Md = globalThis.ThreadDockMarkdown;

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => {
        if (k === "className") node.className = attrs[k];
        else if (k === "textContent") node.textContent = attrs[k];
        else node.setAttribute(k, attrs[k]);
      });
    }
    if (Array.isArray(children)) {
      children.forEach((c) => {
        if (typeof c === "string") node.appendChild(document.createTextNode(c));
        else if (c) node.appendChild(c);
      });
    }
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function buildChatGptDom(container) {
    clear(container);
    container.appendChild(
      el("article", { className: "sim-turn", "data-testid": "conversation-turn-1" }, [
        el("div", { "data-message-author-role": "user" }, [
          el("div", {
            className: "whitespace-pre-wrap",
            textContent: "How do I optimize SQLite writes in a Python backend?"
          })
        ])
      ])
    );

    container.appendChild(
      el("article", { className: "sim-turn", "data-testid": "conversation-turn-2" }, [
        el("div", { "data-message-author-role": "assistant" }, [
          el("div", { className: "markdown" }, [
            el("h2", { textContent: "Enable WAL Mode" }),
            el("p", {
              textContent: "Use write-ahead logging and short transactions."
            }),
            el("pre", {}, [
              el("div", {}, [
                el("span", { textContent: "python" }),
                el("button", { className: "sim-noise-btn", textContent: "Copy code" })
              ]),
              el("code", {
                className: "language-python",
                textContent: "conn.execute('PRAGMA journal_mode=WAL;')"
              })
            ]),
            el("h3", { textContent: "Tuning Summary" }),
            el("table", {}, [
              el("thead", {}, [
                el("tr", {}, [el("th", { textContent: "Setting" }), el("th", { textContent: "Value" })])
              ]),
              el("tbody", {}, [
                el("tr", {}, [el("td", { textContent: "synchronous" }), el("td", { textContent: "NORMAL" })])
              ])
            ])
          ]),
          el("button", { "data-testid": "copy-turn-action-button", className: "sim-noise-btn", textContent: "Copy" })
        ])
      ])
    );

    container.appendChild(
      el("section", { className: "sim-turn", "data-turn": "user" }, [
        el("h5", { className: "sr-only", textContent: "You said:" }),
        el("div", {
          className: "user-message-bubble-color",
          textContent: "Show me batching formula for throughput."
        })
      ])
    );

    container.appendChild(
      el("section", { className: "sim-turn", "data-turn": "assistant" }, [
        el("h6", { className: "sr-only", textContent: "ChatGPT said:" }),
        el("div", { className: "markdown" }, [
          el("h2", { textContent: "Batch Math" }),
          el("p", {}, [
            "Target ",
            el("span", { "data-math": "B \\approx 500", textContent: "B=500" }),
            " rows per commit."
          ])
        ])
      ])
    );

    container.appendChild(
      el("div", { className: "sim-turn", "data-message-author-role": "user" }, [
        el("div", {
          className: "whitespace-pre-wrap",
          textContent: "Give me key characteristics of the Japanese Harimau."
        })
      ])
    );

    container.appendChild(
      el("div", {
        className: "sim-turn DilRenderer-temL23 DilResponseRoot-fdCmoC Reveal-eH1_0F",
        dir: "auto",
        "data-dil-response": "",
        "data-dil-message-id": "dil-sim-1"
      }, [
        el("p", { className: "TextBase-kDaqPL", "data-d-component": "text" }, [
          "El ",
          el("strong", { className: "Emphasis-BHzYtQ", textContent: "Harimau japonés de BR 10.3" }),
          " es un vehículo ligero."
        ]),
        el("p", { className: "TextBase-kDaqPL", "data-d-component": "text" }, [
          el("span", { className: "TextBase-kDaqPL" }, [
            el("strong", { className: "Emphasis-BHzYtQ", textContent: "Características importantes:" })
          ])
        ]),
        el("ul", {}, [
          el("li", { textContent: "Blindaje ligero frontal de 35 mm" }),
          el("li", { textContent: "Velocidad máxima de 70 km/h" })
        ])
      ])
    );

    container.appendChild(
      el("div", {
        className: "sim-turn bg-user-message text-user-message",
        "data-user-message-bubble": "true",
        "data-user-message-has-prompt": "true"
      }, [
        el("div", { className: "data-search-result-target" }, [
          el("div", {
            className: "text-size-chat whitespace-pre-wrap",
            dir: "auto",
            textContent: "Es válido"
          })
        ])
      ])
    );

    container.appendChild(
      el("div", { className: "sim-turn block-RQZwFn" }, [
        el("span", { hidden: "", "data-chatgpt-agent-turn-start": "" }),
        el("div", { "data-content-search-unit-key": "fallback-turn-4:1:assistant" }, [
          el("p", { textContent: "Si la fiscal reconoció que el dictamen es válido, es una buena señal." }),
          el("p", {}, [
            el("strong", { textContent: "Puntos clave:" })
          ]),
          el("ul", {}, [
            el("li", { textContent: "Incapacidad de 12 días" })
          ])
        ])
      ])
    );
  }

  function buildGeminiDom(container) {
    clear(container);
    container.appendChild(
      el("user-query", { className: "sim-turn" }, [
        el("div", {
          className: "query-text",
          textContent: "Write an Elixir GenServer rate limiter."
        })
      ])
    );

    container.appendChild(
      el("model-response", { className: "sim-turn" }, [
        el("model-thoughts", {}, [
          el("h2", { textContent: "Internal Hidden Thought Heading" }),
          el("p", { textContent: "This internal reasoning must NOT leak." })
        ]),
        el("message-content", {}, [
          el("div", { className: "markdown" }, [
            el("h2", { textContent: "Token Bucket Architecture" }),
            el("p", { textContent: "Keep buckets in an ETS table for concurrent reads." }),
            el("code-block", {}, [
              el("div", { className: "code-block-decoration" }, [
                el("span", { textContent: "elixir" }),
                el("button", { className: "sim-noise-btn", textContent: "Copy code" })
              ]),
              el("pre", {}, [
                el("code", { textContent: "defmodule Bucket do\n  use GenServer\nend" })
              ])
            ]),
            el("h3", { textContent: "Supervision Strategy" }),
            el("ul", {}, [
              el("li", { textContent: "Use DynamicSupervisor per tenant" }),
              el("li", { textContent: "Schedule periodic token refills" })
            ])
          ])
        ]),
        el("div", { className: "response-footer" }, [
          el("button", { className: "sim-noise-btn", textContent: "Good response" })
        ])
      ])
    );

    container.appendChild(
      el("user-query", { className: "sim-turn" }, [
        el("div", {
          className: "query-text",
          textContent: "How do I test concurrency safely?"
        })
      ])
    );

    container.appendChild(
      el("model-response", { className: "sim-turn" }, [
        el("message-content", {}, [
          el("div", { className: "markdown" }, [
            el("h2", { textContent: "ExUnit Async Checks" }),
            el("blockquote", {}, [
              el("p", { textContent: "Spawn parallel Tasks via Task.async_stream." })
            ])
          ])
        ])
      ])
    );
  }

  function buildClaudeDom(container) {
    clear(container);
    container.appendChild(
      el("div", {
        className: "sim-turn",
        "data-testid": "user-message",
        textContent: "Design a Spring Boot JWT rotation filter."
      })
    );

    container.appendChild(
      el("div", { className: "sim-turn font-claude-response" }, [
        el("div", { className: "standard-markdown" }, [
          el("h2", { textContent: "Dual-Key JWKS Verification" }),
          el("p", { textContent: "Validate tokens against active and previous public keys." }),
          el("pre", {}, [
            el("code", {
              className: "language-java",
              textContent: "public boolean verifyKid(String kid) { return keys.containsKey(kid); }"
            })
          ]),
          el("h3", { textContent: "Rollout Steps" }),
          el("ol", {}, [
            el("li", { textContent: "Publish new key to JWKS endpoint" }),
            el("li", { textContent: "Wait one full token TTL before retiring old key" })
          ])
        ]),
        el("div", { "data-testid": "action-bar" }, [
          el("button", { className: "sim-noise-btn", textContent: "Copy" }),
          el("button", { className: "sim-noise-btn", textContent: "Retry" })
        ])
      ])
    );

    container.appendChild(
      el("div", {
        className: "sim-turn font-user-message",
        textContent: "Summarize headers in a checklist table."
      })
    );

    container.appendChild(
      el("div", { className: "sim-turn font-claude-message" }, [
        el("div", { className: "progressive-markdown" }, [
          el("h2", { textContent: "JWT Security Checklist" }),
          el("table", {}, [
            el("thead", {}, [
              el("tr", {}, [el("th", { textContent: "Claim" }), el("th", { textContent: "Rule" })])
            ]),
            el("tbody", {}, [
              el("tr", {}, [el("td", { textContent: "exp" }), el("td", { textContent: "Max 15m" })])
            ])
          ])
        ])
      ])
    );
  }

  function buildSimDom(platform, container) {
    document.documentElement.dataset.threaddockSandbox = platform;
    if (platform === "chatgpt") buildChatGptDom(container);
    else if (platform === "gemini") buildGeminiDom(container);
    else buildClaudeDom(container);
  }

  function renderOutlineBox(data) {
    const out = document.getElementById("outlineOutput");
    clear(out);
    if (!data) return;

    data.turns.forEach((turn) => {
      const headingUl = el("ul", { className: "sb-heading-list" });
      turn.assistantHeadings.forEach((h) => {
        headingUl.appendChild(
          el("li", { textContent: "H" + h.level + ": " + h.text })
        );
      });

      out.appendChild(
        el("div", { className: "sb-turn-out" }, [
          el("div", {
            className: "sb-turn-head",
            textContent:
              "#" +
              turn.index +
              " · " +
              turn.promptPreview +
              " (" +
              turn.codeBlockCount +
              " code)"
          }),
          headingUl
        ])
      );
    });
  }

  function verifyPlatform(platform) {
    const container = document.getElementById("simContainer");
    buildSimDom(platform, container);
    const result = Adapters.extractOutline(document, { overridePlatform: platform });
    if (!result || !result.serializable) {
      return { pass: false, label: platform + ": extraction failed" };
    }
    const s = result.serializable;
    const md = Md.buildExportMarkdown(s, {
      includeFrontmatter: true,
      includeUser: true,
      includeAssistant: true
    });

    // Verify no noise leakage & non-mutated source DOM
    const expectedTurns = platform === "chatgpt" ? 4 : 2;
    const minHeadings = platform === "chatgpt" ? 5 : 3;
    const checks = [
      s.turns.length === expectedTurns,
      s.stats.headings >= minHeadings,
      !md.includes("Internal Hidden Thought Heading"),
      !md.includes("Good response"),
      container.querySelectorAll(".sim-noise-btn").length >= 1
    ];
    const ok = checks.every(Boolean);
    return {
      pass: ok,
      label:
        platform.toUpperCase() +
        ": " +
        (ok ? "PASS" : "FAIL") +
        " (" +
        s.turns.length +
        " turns, " +
        s.stats.headings +
        " headings, " +
        s.stats.codeBlocks +
        " code)",
      result: s,
      markdown: md
    };
  }

  function selectPlatform(platform) {
    document
      .querySelectorAll("#platformSwitcher .sb-tab")
      .forEach((btn) => btn.classList.toggle("is-active", btn.dataset.plat === platform));

    const names = { chatgpt: "ChatGPT", gemini: "Gemini", claude: "Claude" };
    document.getElementById("simPlatformLabel").textContent = names[platform] || platform;

    const report = verifyPlatform(platform);
    renderOutlineBox(report.result);
    document.getElementById("markdownOutput").value = report.markdown || "";

    const bar = document.getElementById("assertionsBar");
    clear(bar);
    bar.appendChild(
      el("span", {
        className: "sb-badge " + (report.pass ? "pass" : "fail"),
        textContent: report.label
      })
    );
  }

  function runAllThree() {
    const current =
      document.querySelector("#platformSwitcher .sb-tab.is-active")?.dataset.plat ||
      "chatgpt";
    const bar = document.getElementById("assertionsBar");
    clear(bar);
    ["chatgpt", "gemini", "claude"].forEach((plat) => {
      const report = verifyPlatform(plat);
      bar.appendChild(
        el("span", {
          className: "sb-badge " + (report.pass ? "pass" : "fail"),
          textContent: report.label
        })
      );
    });
    // Restore visual pane for selected platform
    const container = document.getElementById("simContainer");
    buildSimDom(current, container);
    const res = Adapters.extractOutline(document, { overridePlatform: current });
    if (res) {
      renderOutlineBox(res.serializable);
      document.getElementById("markdownOutput").value = Md.buildExportMarkdown(
        res.serializable,
        { includeFrontmatter: true }
      );
    }
  }

  document
    .querySelectorAll("#platformSwitcher .sb-tab")
    .forEach((btn) => {
      btn.addEventListener("click", () => selectPlatform(btn.dataset.plat));
    });
  document
    .getElementById("runAllChecksBtn")
    .addEventListener("click", runAllThree);

  document.addEventListener("DOMContentLoaded", () => {
    selectPlatform("chatgpt");
  });
})();
