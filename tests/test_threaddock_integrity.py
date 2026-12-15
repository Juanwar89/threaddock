"""Integrity, MV3 compliance, security hygiene, and packaging checks for ThreadDock."""

from __future__ import annotations

import json
import re
import struct
import sys
import unittest
import zipfile
from pathlib import Path

TD_ROOT = Path(__file__).resolve().parent.parent
EXT_DIR = TD_ROOT / "extension"
SANDBOX_DIR = TD_ROOT / "sandbox"

REGEX_PRECEDING_KEYWORDS = {
    "return",
    "case",
    "throw",
    "typeof",
    "void",
    "delete",
    "in",
    "instanceof",
    "new",
    "else",
    "do",
    "await",
    "yield"
}


def scan_js_delimiters(source: str) -> list[str]:
    """Scan JS source handling comments, strings, regex literals, and template ${}."""
    stack: list[str] = []
    errors: list[str] = []
    pairs = {"(": ")", "[": "]", "{": "}"}
    closing = {")": "(", "]": "[", "}": "{"}

    n = len(source)
    i = 0
    line = 1
    can_start_regex = True

    def peek_prev_word(pos: int) -> str:
        j = pos - 1
        while j >= 0 and source[j].isspace():
            j -= 1
        end = j + 1
        while j >= 0 and (source[j].isalnum() or source[j] in "_$"):
            j -= 1
        return source[j + 1 : end]

    template_brace_stack: list[int] = []

    while i < n:
        ch = source[i]
        nxt = source[i + 1] if i + 1 < n else ""

        if ch == "\n":
            line += 1
            i += 1
            continue

        if ch.isspace():
            i += 1
            continue

        # Single-line comment
        if ch == "/" and nxt == "/":
            while i < n and source[i] != "\n":
                i += 1
            continue

        # Multi-line comment
        if ch == "/" and nxt == "*":
            i += 2
            while i < n - 1 and not (source[i] == "*" and source[i + 1] == "/"):
                if source[i] == "\n":
                    line += 1
                i += 1
            i += 2
            continue

        # Single / Double quoted strings
        if ch in ("'", '"'):
            quote = ch
            i += 1
            while i < n:
                c = source[i]
                if c == "\\":
                    i += 2
                    continue
                if c == "\n":
                    line += 1
                if c == quote:
                    i += 1
                    break
                i += 1
            can_start_regex = False
            continue

        # Template literal
        if ch == "`":
            i += 1
            while i < n:
                c = source[i]
                if c == "\\":
                    i += 2
                    continue
                if c == "\n":
                    line += 1
                if c == "$" and i + 1 < n and source[i + 1] == "{":
                    stack.append("{")
                    template_brace_stack.append(len(stack))
                    i += 2
                    can_start_regex = True
                    break
                if c == "`":
                    i += 1
                    can_start_regex = False
                    break
                i += 1
            continue

        # Regex literal vs division operator
        if ch == "/" and can_start_regex:
            i += 1
            in_char_class = False
            while i < n:
                c = source[i]
                if c == "\\":
                    i += 2
                    continue
                if c == "[":
                    in_char_class = True
                elif c == "]":
                    in_char_class = False
                elif c == "/" and not in_char_class:
                    i += 1
                    while i < n and source[i].isalpha():
                        i += 1
                    break
                elif c == "\n":
                    break
                i += 1
            can_start_regex = False
            continue

        if ch in pairs:
            stack.append(ch)
            can_start_regex = True
            i += 1
            continue

        if ch in closing:
            if not stack or stack[-1] != closing[ch]:
                errors.append(f"Unmatched '{ch}' at line {line}")
                i += 1
                continue
            stack.pop()
            if (
                ch == "}"
                and template_brace_stack
                and len(stack) + 1 == template_brace_stack[-1]
            ):
                template_brace_stack.pop()
                # Continue scanning remainder of template literal
                i += 1
                while i < n:
                    c = source[i]
                    if c == "\\":
                        i += 2
                        continue
                    if c == "\n":
                        line += 1
                    if c == "$" and i + 1 < n and source[i + 1] == "{":
                        stack.append("{")
                        template_brace_stack.append(len(stack))
                        i += 2
                        can_start_regex = True
                        break
                    if c == "`":
                        i += 1
                        can_start_regex = False
                        break
                    i += 1
                continue
            can_start_regex = ch == "}"
            i += 1
            continue

        if ch.isalnum() or ch in "_$":
            word = []
            while i < n and (source[i].isalnum() or source[i] in "_$"):
                word.append(source[i])
                i += 1
            ident = "".join(word)
            can_start_regex = ident in REGEX_PRECEDING_KEYWORDS
            continue

        # Punctuators/operators
        if ch in ",;=!(&|?:+-*%<>^~":
            can_start_regex = True
        else:
            prev_word = peek_prev_word(i)
            can_start_regex = prev_word in REGEX_PRECEDING_KEYWORDS
        i += 1

    if stack:
        errors.append(f"Unclosed delimiters remaining at EOF: {''.join(stack)}")
    return errors


class ThreadDockIntegrityTestCase(unittest.TestCase):
    def test_manifest_v3_and_minimal_permissions(self) -> None:
        manifest_path = EXT_DIR / "manifest.json"
        self.assertTrue(manifest_path.is_file())
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

        self.assertEqual(manifest["manifest_version"], 3)
        self.assertEqual(manifest.get("default_locale"), "en")
        self.assertEqual(manifest["name"], "__MSG_extName__")
        self.assertEqual(manifest["short_name"], "__MSG_extShortName__")
        self.assertEqual(manifest["description"], "__MSG_extDescription__")
        self.assertEqual(manifest["action"]["default_title"], "__MSG_actionTitle__")
        self.assertEqual(
            manifest["commands"]["open-side-panel"]["description"],
            "__MSG_openShortcutDesc__",
        )

        required_locale_keys = (
            "extName",
            "extShortName",
            "extDescription",
            "actionTitle",
            "openShortcutDesc",
        )
        for locale_code in ("en", "es"):
            locale_file = EXT_DIR / "_locales" / locale_code / "messages.json"
            self.assertTrue(locale_file.is_file(), f"Missing locale file {locale_file}")
            locale_data = json.loads(locale_file.read_text(encoding="utf-8"))
            for key in required_locale_keys:
                self.assertIn(key, locale_data, f"Missing '{key}' in {locale_code} locale")
                self.assertIsInstance(locale_data[key].get("message"), str)
                self.assertTrue(locale_data[key]["message"].strip())
            self.assertLessEqual(len(locale_data["extName"]["message"]), 75)
            self.assertLessEqual(len(locale_data["extDescription"]["message"]), 132)

        self.assertEqual(
            set(manifest["permissions"]), {"sidePanel", "storage", "scripting"}
        )
        self.assertNotIn("tabs", manifest["permissions"])
        self.assertEqual(
            manifest["host_permissions"],
            [
                "https://chatgpt.com/*",
                "https://chat.openai.com/*",
                "https://gemini.google.com/*",
                "https://claude.ai/*",
            ],
        )
        self.assertNotIn("optional_host_permissions", manifest)

        self.assertTrue(
            (EXT_DIR / manifest["background"]["service_worker"]).is_file()
        )
        self.assertTrue(
            (EXT_DIR / manifest["side_panel"]["default_path"]).is_file()
        )
        self.assertIn("open-side-panel", manifest["commands"])

        self.assertEqual(len(manifest["content_scripts"]), 1)
        cs = manifest["content_scripts"][0]
        for asset in cs["css"] + cs["js"]:
            self.assertTrue((EXT_DIR / asset).is_file(), f"Missing content asset {asset}")

        for size_str, rel_path in manifest["icons"].items():
            icon_file = EXT_DIR / rel_path
            self.assertTrue(icon_file.is_file(), f"Missing icon {rel_path}")
            data = icon_file.read_bytes()
            self.assertEqual(data[:8], b"\x89PNG\r\n\x1a\n")
            width, height = struct.unpack(">II", data[16:24])
            expected = int(size_str)
            self.assertEqual((width, height), (expected, expected))

    def test_html_mv3_csp_and_assets(self) -> None:
        html_files = list(EXT_DIR.rglob("*.html"))
        self.assertGreaterEqual(len(html_files), 2)

        for html_file in html_files:
            content = html_file.read_text(encoding="utf-8")
            self.assertIsNone(
                re.search(r"<script(?![^>]*\bsrc=)[^>]*>", content, re.I),
                f"Inline script found in {html_file}",
            )
            self.assertIsNone(
                re.search(r"\son[a-z]+\s*=", content, re.I),
                f"Inline event handler found in {html_file}",
            )

            for attr in re.findall(r'(?:src|href)="([^"]+)"', content):
                if attr.startswith(("http://", "https://", "#")):
                    continue
                target = (html_file.parent / attr.split("#")[0]).resolve()
                self.assertTrue(
                    target.is_file(),
                    f"Broken asset reference '{attr}' in {html_file}",
                )

    def test_security_and_privacy_hygiene(self) -> None:
        forbidden = (
            "innerHTML",
            "outerHTML",
            "eval(",
            "new Function(",
            "document.write(",
            "localhost",
            "127.0.0.1",
            "Unlock Pro",
            "/api/v1/",
        )
        for ext_file in list(EXT_DIR.rglob("*.js")) + list(EXT_DIR.rglob("*.html")):
            text = ext_file.read_text(encoding="utf-8")
            for marker in forbidden:
                self.assertNotIn(
                    marker,
                    text,
                    f"Forbidden marker '{marker}' found in {ext_file}",
                )

    def test_js_balanced_delimiters(self) -> None:
        js_files = list(EXT_DIR.rglob("*.js")) + list(SANDBOX_DIR.rglob("*.js"))
        self.assertGreaterEqual(len(js_files), 7)
        for js_file in js_files:
            errors = scan_js_delimiters(js_file.read_text(encoding="utf-8"))
            self.assertEqual(
                errors,
                [],
                f"Delimiter issues in {js_file}: {errors}",
            )

    def test_sandbox_references_production_scripts(self) -> None:
        sandbox_html = SANDBOX_DIR / "index.html"
        self.assertTrue(sandbox_html.is_file())
        content = sandbox_html.read_text(encoding="utf-8")
        self.assertIn("../extension/content/markdown.js", content)
        self.assertIn("../extension/content/adapters.js", content)
        for attr in re.findall(r'(?:src|href)="([^"]+)"', content):
            if attr.startswith(("http://", "https://", "#")):
                continue
            target = (sandbox_html.parent / attr.split("#")[0]).resolve()
            self.assertTrue(target.is_file(), f"Missing sandbox ref {attr}")

    def test_package_zip_structure(self) -> None:
        sys.path.insert(0, str(TD_ROOT / "scripts"))
        import package_extension  # type: ignore

        package_extension.main()
        manifest = json.loads((EXT_DIR / "manifest.json").read_text(encoding="utf-8"))
        zip_path = TD_ROOT / "dist" / f"threaddock-v{manifest['version']}.zip"
        self.assertTrue(zip_path.is_file())

        with zipfile.ZipFile(zip_path, "r") as zf:
            names = set(zf.namelist())
            for required in (
                "manifest.json",
                "background/service_worker.js",
                "content/markdown.js",
                "content/adapters.js",
                "content/content.js",
                "content/content.css",
                "shared/common.js",
                "shared/storage.js",
                "sidepanel/sidepanel.html",
                "sidepanel/sidepanel.css",
                "sidepanel/sidepanel.js",
                "sidepanel/print.html",
                "sidepanel/print.css",
                "sidepanel/print.js",
                "icons/icon16.png",
                "icons/icon32.png",
                "icons/icon48.png",
                "icons/icon128.png",
                "_locales/en/messages.json",
                "_locales/es/messages.json",
            ):
                self.assertIn(required, names, f"Missing '{required}' inside packaged zip")

    def test_store_assets_are_24bit_rgb_exact_dimensions(self) -> None:
        assets_dir = TD_ROOT / "store_assets"
        expected_specs = {
            "01_live_toc_outline.png": (1280, 800),
            "02_local_folders_multi_ai.png": (1280, 800),
            "03_markdown_pdf_export.png": (1280, 800),
            "04_three_platforms_privacy.png": (1280, 800),
            "promo_small_440x280.png": (440, 280),
            "promo_marquee_1400x560.png": (1400, 560),
        }
        for filename, dims in expected_specs.items():
            asset_path = assets_dir / filename
            self.assertTrue(asset_path.is_file(), f"Missing store asset {filename}")
            data = asset_path.read_bytes()
            self.assertEqual(data[:8], b"\x89PNG\r\n\x1a\n")
            width, height, bit_depth, color_type = struct.unpack(">IIBB", data[16:26])
            self.assertEqual((width, height), dims, f"Wrong dimensions on {filename}")
            self.assertEqual(bit_depth, 8, f"Expected 8-bit depth on {filename}")
            self.assertEqual(color_type, 2, f"Expected opaque 24-bit RGB (color_type=2) on {filename}")

    def test_export_attribution_opt_out_wiring(self) -> None:
        md_js = (EXT_DIR / "content" / "markdown.js").read_text(encoding="utf-8")
        panel_html = (EXT_DIR / "sidepanel" / "sidepanel.html").read_text(encoding="utf-8")
        common_js = (EXT_DIR / "shared" / "common.js").read_text(encoding="utf-8")
        print_js = (EXT_DIR / "sidepanel" / "print.js").read_text(encoding="utf-8")

        self.assertIn("includeAttribution", md_js)
        self.assertIn("https://juanwar89.github.io/threaddock/", md_js)
        self.assertIn('id="optAttribution"', panel_html)
        self.assertIn("optAttribution:", common_js)
        self.assertIn("printFooterCredit:", common_js)
        self.assertIn("includeAttribution", print_js)


if __name__ == "__main__":
    unittest.main()
