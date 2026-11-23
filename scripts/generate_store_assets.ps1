# Generates 6 opaque 24-bit RGB PNG store assets for ThreadDock Chrome Web Store listing.
$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = Split-Path -Parent $scriptDir
$outDir = Join-Path $rootDir "store_assets"
$iconPath = Join-Path $rootDir "extension\icons\icon128.png"

if (-not (Test-Path $iconPath)) {
    throw "Missing icon128.png at $iconPath"
}
if (-not (Test-Path $outDir)) {
    New-Item -ItemType Directory -Path $outDir | Out-Null
}

Add-Type -AssemblyName System.Drawing

$csharpCode = @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.IO;

public static class ThreadDockStoreRenderer
{
    private static readonly Color BgTop = Color.FromArgb(8, 13, 26);
    private static readonly Color BgBot = Color.FromArgb(15, 23, 42);
    private static readonly Color PanelBg = Color.FromArgb(11, 17, 32);
    private static readonly Color PanelElev = Color.FromArgb(17, 26, 46);
    private static readonly Color PanelCard = Color.FromArgb(22, 34, 59);
    private static readonly Color BorderCol = Color.FromArgb(38, 54, 89);
    private static readonly Color TextMain = Color.FromArgb(241, 245, 249);
    private static readonly Color TextMuted = Color.FromArgb(148, 163, 184);
    private static readonly Color Cyan = Color.FromArgb(56, 189, 248);
    private static readonly Color CyanStrong = Color.FromArgb(14, 165, 233);
    private static readonly Color Indigo = Color.FromArgb(129, 140, 248);
    private static readonly Color Emerald = Color.FromArgb(16, 185, 129);
    private static readonly Color Amber = Color.FromArgb(245, 158, 11);
    private static readonly Color Purple = Color.FromArgb(168, 85, 247);

    private static GraphicsPath RoundedRect(float x, float y, float w, float h, float r)
    {
        var path = new GraphicsPath();
        float d = Math.Min(Math.Min(r * 2f, w), h);
        if (d <= 0.5f)
        {
            path.AddRectangle(new RectangleF(x, y, w, h));
            return path;
        }
        path.AddArc(x, y, d, d, 180, 90);
        path.AddArc(x + w - d, y, d, d, 270, 90);
        path.AddArc(x + w - d, y + h - d, d, d, 0, 90);
        path.AddArc(x, y + h - d, d, d, 90, 90);
        path.CloseFigure();
        return path;
    }

    private static void FillRounded(Graphics g, Brush brush, float x, float y, float w, float h, float r)
    {
        using (var path = RoundedRect(x, y, w, h, r))
        {
            g.FillPath(brush, path);
        }
    }

    private static void FillRoundedColor(Graphics g, Color col, float x, float y, float w, float h, float r)
    {
        using (var br = new SolidBrush(col))
        {
            FillRounded(g, br, x, y, w, h, r);
        }
    }

    private static void DrawRounded(Graphics g, Color col, float width, float x, float y, float w, float h, float r)
    {
        using (var pen = new Pen(col, width))
        using (var path = RoundedRect(x, y, w, h, r))
        {
            g.DrawPath(pen, path);
        }
    }

    private static Font F(string family, float pt, FontStyle style = FontStyle.Regular)
    {
        return new Font(family, pt, style, GraphicsUnit.Pixel);
    }

    private static void DrawText(
        Graphics g,
        string text,
        Font font,
        Color color,
        float x,
        float y,
        float w,
        float h,
        StringAlignment align = StringAlignment.Near,
        StringAlignment valign = StringAlignment.Near,
        bool ellipsis = false)
    {
        using (var br = new SolidBrush(color))
        using (var sf = new StringFormat())
        {
            sf.Alignment = align;
            sf.LineAlignment = valign;
            sf.Trimming = ellipsis ? StringTrimming.EllipsisCharacter : StringTrimming.Word;
            if (ellipsis)
            {
                sf.FormatFlags = StringFormatFlags.NoWrap;
            }
            g.DrawString(text, font, br, new RectangleF(x, y, w, h), sf);
        }
    }

    private static float DrawPill(
        Graphics g,
        string text,
        Font font,
        Color fg,
        Color bg,
        Color border,
        float x,
        float y,
        float padX,
        float h)
    {
        var measured = g.MeasureString(text, font);
        float w = (float)Math.Ceiling(measured.Width) + padX * 2f;
        FillRoundedColor(g, bg, x, y, w, h, h / 2f);
        DrawRounded(g, border, 1f, x, y, w, h, h / 2f);
        DrawText(g, text, font, fg, x, y, w, h, StringAlignment.Center, StringAlignment.Center, true);
        return w;
    }

    private static Graphics CreateCanvas(int w, int h, out Bitmap bmp)
    {
        bmp = new Bitmap(w, h, PixelFormat.Format24bppRgb);
        var g = Graphics.FromImage(bmp);
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
        g.TextRenderingHint = TextRenderingHint.ClearTypeGridFit;
        return g;
    }

    private static void PaintBackdrop(Graphics g, int w, int h)
    {
        using (var bgBrush = new LinearGradientBrush(new Rectangle(0, 0, w, h), BgTop, BgBot, 135f))
        {
            g.FillRectangle(bgBrush, 0, 0, w, h);
        }

        // Subtle cyan & indigo atmosphere
        using (var p1 = new GraphicsPath())
        {
            p1.AddEllipse(-w * 0.15f, -h * 0.25f, w * 0.65f, h * 0.75f);
            using (var pgb1 = new PathGradientBrush(p1))
            {
                pgb1.CenterColor = Color.FromArgb(32, 14, 165, 233);
                pgb1.SurroundColors = new[] { Color.FromArgb(0, 14, 165, 233) };
                g.FillPath(pgb1, p1);
            }
        }
        using (var p2 = new GraphicsPath())
        {
            p2.AddEllipse(w * 0.45f, h * 0.30f, w * 0.75f, h * 0.85f);
            using (var pgb2 = new PathGradientBrush(p2))
            {
                pgb2.CenterColor = Color.FromArgb(28, 99, 102, 241);
                pgb2.SurroundColors = new[] { Color.FromArgb(0, 99, 102, 241) };
                g.FillPath(pgb2, p2);
            }
        }

        // Subtle engineering grid
        using (var gridPen = new Pen(Color.FromArgb(12, 148, 163, 184), 1f))
        {
            for (int gx = 0; gx < w; gx += 40)
            {
                g.DrawLine(gridPen, gx, 0, gx, h);
            }
            for (int gy = 0; gy < h; gy += 40)
            {
                g.DrawLine(gridPen, 0, gy, w, gy);
            }
        }
    }

    private static void DrawHeroHeader(Graphics g, string headline, string subtitle)
    {
        using (var fHead = F("Segoe UI", 28f, FontStyle.Bold))
        using (var fSub = F("Segoe UI", 15f, FontStyle.Regular))
        {
            DrawText(g, headline, fHead, TextMain, 48, 28, 1184, 40, StringAlignment.Near, StringAlignment.Center, true);
            DrawText(g, subtitle, fSub, TextMuted, 48, 72, 1184, 28, StringAlignment.Near, StringAlignment.Center, true);
        }
    }

    private static RectangleF DrawSidePanelFrame(
        Graphics g,
        Image icon,
        float x,
        float y,
        float w,
        float h,
        int activeTabIdx,
        string platLabel,
        Color platFg,
        Color platBg,
        string threadTitle,
        string threadMeta,
        bool savedState)
    {
        FillRoundedColor(g, Color.FromArgb(130, 2, 6, 23), x + 4, y + 6, w, h, 12f);
        FillRoundedColor(g, PanelBg, x, y, w, h, 12f);
        DrawRounded(g, BorderCol, 1.2f, x, y, w, h, 12f);

        using (var fBrand = F("Segoe UI", 14f, FontStyle.Bold))
        using (var fPill = F("Segoe UI", 10.5f, FontStyle.Bold))
        using (var fBtn = F("Segoe UI", 11f, FontStyle.Bold))
        using (var fTitle = F("Segoe UI", 12.5f, FontStyle.Bold))
        using (var fSub = F("Segoe UI", 11f, FontStyle.Regular))
        using (var fTab = F("Segoe UI", 12.5f, FontStyle.Bold))
        using (var fFoot = F("Segoe UI", 11f, FontStyle.Regular))
        {
            // Header
            FillRoundedColor(g, PanelElev, x + 1, y + 1, w - 2, 42, 10f);
            g.DrawLine(new Pen(BorderCol, 1f), x, y + 43, x + w, y + 43);
            g.DrawImage(icon, x + 12, y + 10, 22, 22);
            DrawText(g, "ThreadDock", fBrand, TextMain, x + 41, y + 8, 92, 26, StringAlignment.Near, StringAlignment.Center);
            DrawPill(g, platLabel, fPill, platFg, platBg, Color.FromArgb(90, platFg), x + 132, y + 11, 9f, 20f);

            // EN + Refresh pills
            FillRoundedColor(g, PanelCard, x + w - 68, y + 9, 28, 24, 6f);
            DrawRounded(g, BorderCol, 1f, x + w - 68, y + 9, 28, 24, 6f);
            DrawText(g, "EN", fPill, Cyan, x + w - 68, y + 9, 28, 24, StringAlignment.Center, StringAlignment.Center);

            FillRoundedColor(g, PanelCard, x + w - 34, y + 9, 24, 24, 6f);
            DrawRounded(g, BorderCol, 1f, x + w - 34, y + 9, 24, 24, 6f);
            DrawText(g, "↻", fBrand, TextMuted, x + w - 34, y + 8, 24, 24, StringAlignment.Center, StringAlignment.Center);

            // Active thread bar
            float barY = y + 44;
            g.FillRectangle(new SolidBrush(Color.FromArgb(220, 17, 26, 46)), x + 1, barY, w - 2, 46);
            g.DrawLine(new Pen(BorderCol, 1f), x, barY + 46, x + w, barY + 46);
            DrawText(g, threadTitle, fTitle, TextMain, x + 12, barY + 6, w - 96, 18, StringAlignment.Near, StringAlignment.Center, true);
            DrawText(g, threadMeta, fSub, TextMuted, x + 12, barY + 25, w - 96, 15, StringAlignment.Near, StringAlignment.Center, true);

            Color saveFg = savedState ? Color.FromArgb(52, 211, 153) : Cyan;
            Color saveBg = savedState ? Color.FromArgb(35, 16, 185, 129) : Color.FromArgb(32, 56, 189, 248);
            DrawPill(g, savedState ? "Saved" : "Save", fBtn, saveFg, saveBg, Color.FromArgb(110, saveFg), x + w - 72, barY + 11, 12f, 24f);

            // Tabs row
            float tabY = barY + 47;
            g.FillRectangle(new SolidBrush(PanelElev), x + 1, tabY, w - 2, 34);
            g.DrawLine(new Pen(BorderCol, 1f), x, tabY + 34, x + w, tabY + 34);
            string[] tabNames = { "Outline", "Folders", "Export" };
            float tabW = (w - 2) / 3f;
            for (int t = 0; t < 3; t++)
            {
                bool active = (t == activeTabIdx);
                float tx = x + 1 + t * tabW;
                DrawText(g, tabNames[t], fTab, active ? Cyan : TextMuted, tx, tabY, tabW, 33, StringAlignment.Center, StringAlignment.Center);
                if (active)
                {
                    using (var bCyan = new SolidBrush(Cyan))
                    {
                        g.FillRectangle(bCyan, tx + 10, tabY + 32, tabW - 20, 2.5f);
                    }
                }
            }

            // Footer
            float footY = y + h - 29;
            g.FillRectangle(new SolidBrush(PanelElev), x + 1, footY, w - 2, 28);
            g.DrawLine(new Pen(BorderCol, 1f), x, footY, x + w, footY);
            DrawText(g, "100% local · Zero servers", fFoot, TextMuted, x + 12, footY, 200, 28, StringAlignment.Near, StringAlignment.Center);
            DrawText(g, "Support ♥", fFoot, Cyan, x + w - 82, footY, 70, 28, StringAlignment.Far, StringAlignment.Center);

            return new RectangleF(x + 12, tabY + 44, w - 24, footY - (tabY + 44) - 8);
        }
    }

    private static void DrawTurnCardMock(
        Graphics g,
        float x,
        float y,
        float w,
        string num,
        string prompt,
        string codeBadge,
        bool starred,
        bool active,
        string[] headings,
        int highlightHeadingIdx)
    {
        float h = (headings != null && headings.Length > 0) ? 56f + headings.Length * 24f : 50f;
        Color cardBg = active ? Color.FromArgb(24, 56, 189, 248) : PanelElev;
        Color cardBorder = active ? Cyan : BorderCol;
        FillRoundedColor(g, cardBg, x, y, w, h, 9f);
        DrawRounded(g, cardBorder, active ? 1.5f : 1f, x, y, w, h, 9f);

        if (starred)
        {
            using (var bAmber = new SolidBrush(Amber))
            {
                g.FillRectangle(bAmber, x + 1, y + 8, 3, h - 16);
            }
        }

        using (var fNum = F("Segoe UI", 10.5f, FontStyle.Bold))
        using (var fPrompt = F("Segoe UI", 12f, FontStyle.Bold))
        using (var fCode = F("Segoe UI", 9.5f, FontStyle.Bold))
        using (var fHead = F("Segoe UI", 11.5f, FontStyle.Regular))
        {
            string arrow = (headings != null && headings.Length > 0) ? "▾" : "▸";
            DrawText(g, arrow, fNum, TextMuted, x + 8, y + 10, 14, 18, StringAlignment.Center, StringAlignment.Center);

            FillRoundedColor(g, Color.FromArgb(46, 129, 140, 248), x + 26, y + 10, 28, 18, 4f);
            DrawText(g, num, fNum, Color.FromArgb(165, 180, 252), x + 26, y + 10, 28, 18, StringAlignment.Center, StringAlignment.Center);

            float rightReserve = !string.IsNullOrEmpty(codeBadge) ? 94f : 44f;
            DrawText(g, prompt, fPrompt, TextMain, x + 60, y + 9, w - 66 - rightReserve, 32, StringAlignment.Near, StringAlignment.Near);

            if (!string.IsNullOrEmpty(codeBadge))
            {
                DrawPill(g, codeBadge, fCode, Color.FromArgb(52, 211, 153), Color.FromArgb(32, 16, 185, 129), Color.FromArgb(70, 16, 185, 129), x + w - 98, y + 9, 6f, 18f);
            }
            DrawText(g, starred ? "★" : "☆", fNum, starred ? Amber : TextMuted, x + w - 42, y + 8, 18, 20, StringAlignment.Center, StringAlignment.Center);
            DrawText(g, "⧉", fNum, TextMuted, x + w - 22, y + 8, 16, 20, StringAlignment.Center, StringAlignment.Center);

            if (headings != null && headings.Length > 0)
            {
                g.DrawLine(new Pen(Color.FromArgb(80, 38, 54, 89), 1f), x + 10, y + 48, x + w - 10, y + 48);
                for (int i = 0; i < headings.Length; i++)
                {
                    float hy = y + 53 + i * 23f;
                    bool isHi = (i == highlightHeadingIdx);
                    if (isHi)
                    {
                        FillRoundedColor(g, PanelHoverColor(), x + 24, hy, w - 34, 21f, 5f);
                    }
                    DrawText(g, "•  " + headings[i], fHead, isHi ? Cyan : TextMuted, x + 28, hy, w - 42, 21f, StringAlignment.Near, StringAlignment.Center, true);
                }
            }
        }
    }

    private static Color PanelHoverColor()
    {
        return Color.FromArgb(29, 45, 78);
    }

    public static void RenderScreenshot01(Image icon, string outPath)
    {
        Bitmap bmp;
        using (var g = CreateCanvas(1280, 800, out bmp))
        {
            PaintBackdrop(g, 1280, 800);
            DrawHeroHeader(
                g,
                "Instant Table of Contents for Long AI Chats",
                "Jump straight to any prompt, heading or code block in ChatGPT, Gemini & Claude."
            );

            // Browser shell
            float bx = 48, by = 122, bw = 1184, bh = 644;
            FillRoundedColor(g, Color.FromArgb(248, 250, 252), bx, by, bw, bh, 14f);
            DrawRounded(g, Color.FromArgb(51, 65, 85), 1.5f, bx, by, bw, bh, 14f);

            // Browser chrome top bar
            FillRoundedColor(g, Color.FromArgb(30, 41, 59), bx, by, bw, 40, 12f);
            g.FillRectangle(new SolidBrush(Color.FromArgb(30, 41, 59)), bx, by + 20, bw, 20);
            g.FillEllipse(new SolidBrush(Color.FromArgb(248, 113, 113)), bx + 16, by + 14, 11, 11);
            g.FillEllipse(new SolidBrush(Color.FromArgb(251, 191, 36)), bx + 33, by + 14, 11, 11);
            g.FillEllipse(new SolidBrush(Color.FromArgb(52, 211, 153)), bx + 50, by + 14, 11, 11);

            FillRoundedColor(g, Color.FromArgb(15, 23, 42), bx + 110, by + 7, 680, 26, 13f);
            using (var fUrl = F("Segoe UI", 12f, FontStyle.Regular))
            using (var fChatTitle = F("Segoe UI", 15f, FontStyle.Bold))
            using (var fChatBody = F("Segoe UI", 13f, FontStyle.Regular))
            using (var fChatBold = F("Segoe UI", 14.5f, FontStyle.Bold))
            using (var fCode = F("Consolas", 12f, FontStyle.Regular))
            using (var fSide = F("Segoe UI", 11.5f, FontStyle.Regular))
            using (var fSmall = F("Segoe UI", 11f, FontStyle.Bold))
            {
                DrawText(g, "https://chatgpt.com/c/postgresql-jsonb-indexing", fUrl, TextMuted, bx + 126, by + 7, 640, 26, StringAlignment.Near, StringAlignment.Center, true);

                // Native left ChatGPT history rail
                float chatTop = by + 40;
                g.FillRectangle(new SolidBrush(Color.FromArgb(241, 245, 249)), bx + 1, chatTop, 175, bh - 41);
                g.DrawLine(new Pen(Color.FromArgb(226, 232, 240), 1f), bx + 176, chatTop, bx + 176, by + bh);
                DrawText(g, "ChatGPT", fChatBold, Color.FromArgb(15, 23, 42), bx + 16, chatTop + 14, 140, 22);
                string[] recentChats = { "PostgreSQL JSONB", "Elixir GenServer Pool", "Spring JWT Rotation", "Raft Consensus Lab" };
                for (int r = 0; r < recentChats.Length; r++)
                {
                    float ry = chatTop + 56 + r * 34;
                    if (r == 0) FillRoundedColor(g, Color.FromArgb(226, 232, 240), bx + 10, ry, 155, 28, 6f);
                    DrawText(g, recentChats[r], fSide, r == 0 ? Color.FromArgb(15, 23, 42) : Color.FromArgb(71, 85, 105), bx + 18, ry, 140, 28, StringAlignment.Near, StringAlignment.Center, true);
                }

                // Chat area
                float mainX = bx + 206, mainW = 552;
                DrawText(g, "PostgreSQL JSONB Indexing", fChatTitle, Color.FromArgb(15, 23, 42), mainX, chatTop + 16, 400, 24);

                // User prompt pill
                FillRoundedColor(g, Color.FromArgb(224, 242, 254), mainX + 120, chatTop + 54, 426, 46, 16f);
                DrawText(g, "How do I index JSONB columns in PostgreSQL without slowing writes?", fChatBody, Color.FromArgb(12, 74, 110), mainX + 136, chatTop + 60, 396, 36, StringAlignment.Near, StringAlignment.Center);

                // Assistant reply with Jump Highlight!
                float resY = chatTop + 118;
                FillRoundedColor(g, Color.FromArgb(18, 56, 189, 248), mainX - 10, resY - 6, mainW + 14, 198, 10f);
                DrawRounded(g, CyanStrong, 2.2f, mainX - 10, resY - 6, mainW + 14, 198, 10f);
                DrawPill(g, "Jumped from TOC", fSmall, Color.White, CyanStrong, CyanStrong, mainX + mainW - 122, resY - 16, 9f, 20f);

                DrawText(g, "GIN Indexes for JSONB Queries", fChatBold, Color.FromArgb(15, 23, 42), mainX, resY + 4, mainW, 24);
                DrawText(g, "Use jsonb_path_ops to shrink index footprint by up to 40% while keeping containment (@>) lookups fast under concurrent writes:", fChatBody, Color.FromArgb(51, 65, 85), mainX, resY + 32, mainW, 42);

                FillRoundedColor(g, PanelBg, mainX, resY + 84, mainW - 6, 94, 8f);
                DrawText(g, "sql", fSmall, Cyan, mainX + 12, resY + 90, 100, 16);
                DrawText(g, "CREATE INDEX CONCURRENTLY idx_events_meta\nON events USING GIN (meta jsonb_path_ops);\n-- Supports WHERE meta @> '{\"plan\":\"pro\"}';", fCode, Color.FromArgb(226, 232, 240), mainX + 12, resY + 112, mainW - 30, 62);

                // Second section below highlight
                float secY = resY + 216;
                DrawText(g, "Partial Index Trade-offs", fChatBold, Color.FromArgb(15, 23, 42), mainX, secY, mainW, 24);
                DrawText(g, "•  Add WHERE status = 'active' to avoid indexing archived rows.\n•  Monitor gin_pending_list_limit when ingestion bursts exceed 5k writes/sec.\n•  Run VACUUM ANALYZE after backfill to refresh planner stats.", fChatBody, Color.FromArgb(51, 65, 85), mainX, secY + 30, mainW, 74);

                // Right docked ThreadDock Side Panel
                var panelBody = DrawSidePanelFrame(
                    g,
                    icon,
                    bx + bw - 394,
                    chatTop,
                    394,
                    bh - 40,
                    0,
                    "ChatGPT",
                    Color.FromArgb(52, 211, 153),
                    Color.FromArgb(35, 16, 185, 129),
                    "PostgreSQL JSONB Indexing",
                    "8 turns",
                    true
                );

                // Search + Filters inside Side Panel
                float py = panelBody.Y;
                FillRoundedColor(g, PanelBg, panelBody.X, py, panelBody.Width, 30, 7f);
                DrawRounded(g, BorderCol, 1f, panelBody.X, py, panelBody.Width, 30, 7f);
                DrawText(g, "Filter turns or headings...", fSide, TextMuted, panelBody.X + 10, py, panelBody.Width - 20, 30, StringAlignment.Near, StringAlignment.Center);

                float fy = py + 38;
                float fw1 = DrawPill(g, "All", fSmall, Cyan, Color.FromArgb(35, 56, 189, 248), CyanStrong, panelBody.X, fy, 11f, 22f);
                float fw2 = DrawPill(g, "★ Starred", fSmall, TextMuted, PanelElev, BorderCol, panelBody.X + fw1 + 6, fy, 11f, 22f);
                DrawPill(g, "With Code", fSmall, TextMuted, PanelElev, BorderCol, panelBody.X + fw1 + fw2 + 12, fy, 11f, 22f);

                float uy = fy + 30;
                DrawPill(g, "Collapse", fSmall, TextMuted, PanelElev, BorderCol, panelBody.X, uy, 10f, 22f);
                DrawPill(g, "Top", fSmall, TextMuted, PanelElev, BorderCol, panelBody.X + panelBody.Width - 96, uy, 10f, 22f);
                DrawPill(g, "Bottom", fSmall, TextMuted, PanelElev, BorderCol, panelBody.X + panelBody.Width - 52, uy, 8f, 22f);

                float ly = uy + 32;
                DrawTurnCardMock(g, panelBody.X, ly, panelBody.Width, "#1", "Compare B-Tree vs Hash indexes", "1 code", false, false, null, -1);
                ly += 58;
                DrawTurnCardMock(
                    g,
                    panelBody.X,
                    ly,
                    panelBody.Width,
                    "#2",
                    "How do I index JSONB columns without slowing writes?",
                    "2 code",
                    true,
                    true,
                    new[] { "GIN Indexes for JSONB Queries", "Partial Index Trade-offs", "Storage Overhead Notes" },
                    0
                );
                ly += 136;
                DrawTurnCardMock(g, panelBody.X, ly, panelBody.Width, "#3", "Benchmark partial index on 10M rows", "1 code", true, false, new[] { "Latency Comparison" }, -1);
            }

            bmp.Save(outPath, ImageFormat.Png);
        }
    }

    public static void RenderScreenshot02(Image icon, string outPath)
    {
        Bitmap bmp;
        using (var g = CreateCanvas(1280, 800, out bmp))
        {
            PaintBackdrop(g, 1280, 800);
            DrawHeroHeader(
                g,
                "Organize ChatGPT, Gemini & Claude in One Place",
                "Color-coded local folders, quick notes, cross-platform search & JSON backup."
            );

            // Left feature card
            float lx = 48, ly = 122, lw = 736, lh = 644;
            FillRoundedColor(g, PanelElev, lx, ly, lw, lh, 14f);
            DrawRounded(g, BorderCol, 1.2f, lx, ly, lw, lh, 14f);

            using (var fTag = F("Segoe UI", 11f, FontStyle.Bold))
            using (var fH2 = F("Segoe UI", 22f, FontStyle.Bold))
            using (var fRowH = F("Segoe UI", 15f, FontStyle.Bold))
            using (var fRowP = F("Segoe UI", 13.5f, FontStyle.Regular))
            using (var fSmall = F("Segoe UI", 11.5f, FontStyle.Bold))
            {
                DrawPill(g, "UNIFIED MULTI-AI WORKSPACE", fTag, Cyan, Color.FromArgb(30, 56, 189, 248), CyanStrong, lx + 28, ly + 26, 12f, 24f);
                DrawText(g, "Keep Every Project Thread Organized Locally", fH2, TextMain, lx + 28, ly + 62, lw - 56, 36, StringAlignment.Near, StringAlignment.Center);

                var rows = new[]
                {
                    Tuple.Create(Cyan, "Cross-Platform Folders", "Group related ChatGPT, Gemini & Claude links under color-coded folders like Backend, Study, or Code — no more digging across 3 separate chat histories."),
                    Tuple.Create(Purple, "Accessible on Every Tab", "Open your saved AI library from any Chrome tab, filter by platform or folder in 1 click, and jump straight back into any saved thread."),
                    Tuple.Create(Emerald, "Quick Notes & Offline JSON Backup", "Attach reminders next to each chat and export or restore your entire folder library as portable JSON — 100% private on your computer.")
                };

                float ry = ly + 124;
                foreach (var row in rows)
                {
                    FillRoundedColor(g, PanelCard, lx + 28, ry, lw - 56, 114, 10f);
                    DrawRounded(g, BorderCol, 1f, lx + 28, ry, lw - 56, 114, 10f);
                    using (var accentBr = new SolidBrush(row.Item1))
                    {
                        g.FillRectangle(accentBr, lx + 28, ry + 14, 4, 86);
                    }
                    DrawText(g, row.Item2, fRowH, TextMain, lx + 46, ry + 14, lw - 96, 22);
                    DrawText(g, row.Item3, fRowP, TextMuted, lx + 46, ry + 42, lw - 96, 58);
                    ry += 128;
                }

                // Bottom quick-save preview strip
                FillRoundedColor(g, PanelBg, lx + 28, ly + 520, lw - 56, 94, 10f);
                DrawRounded(g, Color.FromArgb(90, 56, 189, 248), 1.2f, lx + 28, ly + 520, lw - 56, 94, 10f);
                DrawText(g, "1-CLICK SAVE FLOW FROM ANY THREAD", fTag, Cyan, lx + 44, ly + 532, 320, 18);
                DrawPill(g, "1. Pick Title", fSmall, TextMain, PanelCard, BorderCol, lx + 44, ly + 562, 14f, 32f);
                DrawText(g, "→", fRowH, Cyan, lx + 162, ly + 564, 24, 28, StringAlignment.Center, StringAlignment.Center);
                DrawPill(g, "2. Assign Folder (Backend)", fSmall, TextMain, PanelCard, BorderCol, lx + 190, ly + 562, 14f, 32f);
                DrawText(g, "→", fRowH, Cyan, lx + 394, ly + 564, 24, 28, StringAlignment.Center, StringAlignment.Center);
                DrawPill(g, "3. Add Note & Save Locally", fSmall, Color.White, CyanStrong, CyanStrong, lx + 422, ly + 562, 14f, 32f);
            }

            // Right ThreadDock Folders Panel
            var body = DrawSidePanelFrame(
                g,
                icon,
                812,
                122,
                420,
                644,
                1,
                "ChatGPT",
                Color.FromArgb(52, 211, 153),
                Color.FromArgb(35, 16, 185, 129),
                "PostgreSQL JSONB Indexing",
                "8 turns",
                true
            );

            using (var fH3 = F("Segoe UI", 13.5f, FontStyle.Bold))
            using (var fSmall = F("Segoe UI", 11f, FontStyle.Bold))
            using (var fBody = F("Segoe UI", 11.5f, FontStyle.Regular))
            {
                float py = body.Y;
                DrawText(g, "Folders", fH3, TextMain, body.X, py, 140, 24, StringAlignment.Near, StringAlignment.Center);
                DrawPill(g, "+ Folder", fSmall, Cyan, PanelElev, Color.FromArgb(100, 56, 189, 248), body.X + body.Width - 78, py, 10f, 24f);

                // Folder chips
                float cy = py + 32;
                float w1 = DrawPill(g, "All (14)", fSmall, Cyan, Color.FromArgb(30, 56, 189, 248), CyanStrong, body.X, cy, 10f, 24f);
                float w2 = DrawPill(g, "● Backend (5)", fSmall, TextMain, PanelElev, BorderCol, body.X + w1 + 6, cy, 10f, 24f);
                DrawPill(g, "● Study (4)", fSmall, TextMuted, PanelElev, BorderCol, body.X + w1 + w2 + 12, cy, 10f, 24f);
                float cy2 = cy + 30;
                float w4 = DrawPill(g, "● Code (3)", fSmall, TextMuted, PanelElev, BorderCol, body.X, cy2, 10f, 24f);
                DrawPill(g, "Unfiled (2)", fSmall, TextMuted, PanelElev, BorderCol, body.X + w4 + 6, cy2, 10f, 24f);

                // Search & Platform filters
                float sy = cy2 + 34;
                FillRoundedColor(g, PanelBg, body.X, sy, body.Width, 30, 7f);
                DrawRounded(g, BorderCol, 1f, body.X, sy, body.Width, 30, 7f);
                DrawText(g, "Search saved titles or notes...", fBody, TextMuted, body.X + 10, sy, body.Width - 20, 30, StringAlignment.Near, StringAlignment.Center);

                float pfy = sy + 36;
                float pw1 = DrawPill(g, "All", fSmall, Cyan, Color.FromArgb(30, 56, 189, 248), CyanStrong, body.X, pfy, 10f, 21f);
                float pw2 = DrawPill(g, "GPT", fSmall, TextMuted, PanelElev, BorderCol, body.X + pw1 + 5, pfy, 10f, 21f);
                float pw3 = DrawPill(g, "GEM", fSmall, TextMuted, PanelElev, BorderCol, body.X + pw1 + pw2 + 10, pfy, 10f, 21f);
                DrawPill(g, "CLD", fSmall, TextMuted, PanelElev, BorderCol, body.X + pw1 + pw2 + pw3 + 15, pfy, 10f, 21f);

                // Saved cards
                var cards = new[]
                {
                    Tuple.Create("GPT", Emerald, "Backend", "PostgreSQL JSONB & GIN Indexing", "Use jsonb_path_ops + CONCURRENTLY", "8 turns · Nov 22"),
                    Tuple.Create("GEM", Cyan, "Study", "Distributed Systems — Raft Notes", "Leader election & log compaction summary", "14 turns · Nov 21"),
                    Tuple.Create("CLD", Amber, "Code", "Elixir DynamicSupervisor Patterns", "Restart strategies for worker pools", "6 turns · Nov 20")
                };

                float cardY = pfy + 30;
                foreach (var c in cards)
                {
                    FillRoundedColor(g, PanelElev, body.X, cardY, body.Width, 86, 9f);
                    DrawRounded(g, BorderCol, 1f, body.X, cardY, body.Width, 86, 9f);
                    float bw1 = DrawPill(g, c.Item1, fSmall, c.Item2, PanelCard, BorderCol, body.X + 10, cardY + 8, 7f, 18f);
                    DrawPill(g, c.Item3, fSmall, TextMuted, PanelBg, BorderCol, body.X + 14 + bw1, cardY + 8, 8f, 18f);
                    DrawText(g, c.Item6, fBody, TextMuted, body.X + body.Width - 115, cardY + 8, 105, 18, StringAlignment.Far, StringAlignment.Center);

                    DrawText(g, c.Item4, fH3, TextMain, body.X + 10, cardY + 30, body.Width - 20, 20, StringAlignment.Near, StringAlignment.Center, true);
                    DrawText(g, c.Item5, fBody, TextMuted, body.X + 10, cardY + 51, body.Width - 120, 24, StringAlignment.Near, StringAlignment.Center, true);
                    DrawPill(g, "Edit", fSmall, TextMuted, PanelCard, BorderCol, body.X + body.Width - 102, cardY + 57, 8f, 20f);
                    DrawPill(g, "Delete", fSmall, Color.FromArgb(251, 113, 133), PanelCard, Color.FromArgb(100, 251, 113, 133), body.X + body.Width - 58, cardY + 57, 7f, 20f);
                    cardY += 94;
                }

                // Backup bar at bottom of body
                float bkY = body.Bottom - 26;
                g.DrawLine(new Pen(BorderCol, 1f), body.X, bkY - 6, body.X + body.Width, bkY - 6);
                DrawText(g, "Local Backup", fSmall, TextMuted, body.X, bkY, 120, 24, StringAlignment.Near, StringAlignment.Center);
                DrawPill(g, "Export JSON", fSmall, TextMuted, PanelElev, BorderCol, body.X + body.Width - 178, bkY, 9f, 22f);
                DrawPill(g, "Import JSON", fSmall, TextMuted, PanelElev, BorderCol, body.X + body.Width - 88, bkY, 9f, 22f);
            }

            bmp.Save(outPath, ImageFormat.Png);
        }
    }

    public static void RenderScreenshot03(Image icon, string outPath)
    {
        Bitmap bmp;
        using (var g = CreateCanvas(1280, 800, out bmp))
        {
            PaintBackdrop(g, 1280, 800);
            DrawHeroHeader(
                g,
                "1-Click Clean Markdown & Print-Ready PDF Export",
                "Obsidian YAML frontmatter, GFM tables, code languages & starred-only export."
            );

            using (var fTag = F("Segoe UI", 11f, FontStyle.Bold))
            using (var fCode = F("Consolas", 12f, FontStyle.Regular))
            using (var fPdfH1 = F("Segoe UI", 18f, FontStyle.Bold))
            using (var fPdfP = F("Segoe UI", 12.5f, FontStyle.Regular))
            using (var fSmall = F("Segoe UI", 11f, FontStyle.Bold))
            {
                // Top Left: Markdown / Obsidian output card
                float lx = 48, ly = 122, lw = 736;
                FillRoundedColor(g, PanelElev, lx, ly, lw, 326, 14f);
                DrawRounded(g, BorderCol, 1.2f, lx, ly, lw, 326, 14f);
                DrawText(g, "OBSIDIAN / NOTION MARKDOWN (.md)", fTag, Cyan, lx + 20, ly + 16, 300, 20);
                DrawPill(g, "postgresql-jsonb-indexing.md", fSmall, Indigo, PanelCard, BorderCol, lx + lw - 220, ly + 14, 12f, 24f);

                FillRoundedColor(g, PanelBg, lx + 20, ly + 48, lw - 40, 258, 10f);
                DrawRounded(g, BorderCol, 1f, lx + 20, ly + 48, lw - 40, 258, 10f);
                string mdSample =
                    "---\n" +
                    "title: \"PostgreSQL JSONB Indexing\"\n" +
                    "platform: \"ChatGPT\"   turns: 8\n" +
                    "---\n\n" +
                    "## 2. How do I index JSONB columns without slowing writes?\n\n" +
                    "```sql\n" +
                    "CREATE INDEX CONCURRENTLY idx_events_meta ON events USING GIN (meta);\n" +
                    "```\n\n" +
                    "| Index Type | Containment Speed | Disk Size |\n" +
                    "| --- | --- | --- |\n" +
                    "| GIN jsonb_path_ops | Fast (@>) | ~40% smaller |";
                DrawText(g, mdSample, fCode, Color.FromArgb(203, 213, 225), lx + 34, ly + 60, lw - 68, 236);

                // Bottom Left: Print / PDF clean preview card
                float py = 468, ph = 298;
                FillRoundedColor(g, Color.White, lx, py, lw, ph, 14f);
                DrawRounded(g, Color.FromArgb(203, 213, 225), 1.5f, lx, py, lw, ph, 14f);

                FillRoundedColor(g, Color.FromArgb(15, 23, 42), lx, py, lw, 36, 12f);
                g.FillRectangle(new SolidBrush(Color.FromArgb(15, 23, 42)), lx, py + 18, lw, 18);
                DrawText(g, "ThreadDock Print / Save as PDF", fSmall, Color.White, lx + 18, py, 260, 36, StringAlignment.Near, StringAlignment.Center);
                DrawPill(g, "Save as PDF", fSmall, Color.White, CyanStrong, CyanStrong, lx + lw - 110, py + 7, 10f, 22f);

                DrawText(g, "PostgreSQL JSONB Indexing", fPdfH1, Color.FromArgb(15, 23, 42), lx + 26, py + 48, lw - 52, 26);
                DrawText(g, "Platform: ChatGPT   ·   8 turns   ·   Exported locally", fPdfP, Color.FromArgb(100, 116, 139), lx + 26, py + 76, lw - 52, 20);
                g.DrawLine(new Pen(Color.FromArgb(226, 232, 240), 1.5f), lx + 26, py + 102, lx + lw - 26, py + 102);

                DrawPill(g, "PROMPT", fSmall, Color.FromArgb(3, 105, 161), Color.FromArgb(224, 242, 254), Color.FromArgb(186, 230, 253), lx + 26, py + 114, 9f, 20f);
                FillRoundedColor(g, Color.FromArgb(248, 250, 252), lx + 26, py + 140, lw - 52, 34, 6f);
                g.FillRectangle(new SolidBrush(CyanStrong), lx + 26, py + 140, 3.5f, 34);
                DrawText(g, "How do I index JSONB columns in PostgreSQL without slowing writes?", fPdfP, Color.FromArgb(15, 23, 42), lx + 38, py + 140, lw - 72, 34, StringAlignment.Near, StringAlignment.Center);

                DrawPill(g, "RESPONSE", fSmall, Color.FromArgb(67, 56, 202), Color.FromArgb(238, 242, 255), Color.FromArgb(199, 210, 254), lx + 26, py + 186, 9f, 20f);
                FillRoundedColor(g, Color.FromArgb(241, 245, 249), lx + 26, py + 214, lw - 52, 64, 7f);
                DrawRounded(g, Color.FromArgb(203, 213, 225), 1f, lx + 26, py + 214, lw - 52, 64, 7f);
                DrawText(g, "CREATE INDEX CONCURRENTLY idx_events_meta\nON events USING GIN (meta jsonb_path_ops);", fCode, Color.FromArgb(15, 23, 42), lx + 38, py + 224, lw - 76, 46);
            }

            // Right ThreadDock Export Tab
            var body = DrawSidePanelFrame(
                g,
                icon,
                812,
                122,
                420,
                644,
                2,
                "ChatGPT",
                Color.FromArgb(52, 211, 153),
                Color.FromArgb(35, 16, 185, 129),
                "PostgreSQL JSONB Indexing",
                "8 turns",
                true
            );

            using (var fVal = F("Segoe UI", 16f, FontStyle.Bold))
            using (var fLbl = F("Segoe UI", 10.5f, FontStyle.Regular))
            using (var fChk = F("Segoe UI", 12f, FontStyle.Regular))
            using (var fBtn = F("Segoe UI", 12.5f, FontStyle.Bold))
            using (var fCode = F("Consolas", 11f, FontStyle.Regular))
            {
                // 4 stats boxes
                string[,] stats = { { "8", "Turns" }, { "14", "Headings" }, { "5", "Code" }, { "2,140", "Words" } };
                float sw = (body.Width - 18) / 4f;
                for (int i = 0; i < 4; i++)
                {
                    float sx = body.X + i * (sw + 6);
                    FillRoundedColor(g, PanelElev, sx, body.Y, sw, 48, 8f);
                    DrawRounded(g, BorderCol, 1f, sx, body.Y, sw, 48, 8f);
                    DrawText(g, stats[i, 0], fVal, TextMain, sx, body.Y + 6, sw, 22, StringAlignment.Center, StringAlignment.Center);
                    DrawText(g, stats[i, 1], fLbl, TextMuted, sx, body.Y + 28, sw, 14, StringAlignment.Center, StringAlignment.Center);
                }

                // Options panel
                float oy = body.Y + 58;
                FillRoundedColor(g, PanelElev, body.X, oy, body.Width, 128, 10f);
                DrawRounded(g, BorderCol, 1f, body.X, oy, body.Width, 128, 10f);

                DrawText(g, "Scope", fBtn, TextMuted, body.X + 12, oy + 12, 90, 24, StringAlignment.Near, StringAlignment.Center);
                FillRoundedColor(g, PanelBg, body.X + body.Width - 196, oy + 10, 184, 28, 7f);
                DrawRounded(g, BorderCol, 1f, body.X + body.Width - 196, oy + 10, 184, 28, 7f);
                FillRoundedColor(g, PanelHoverColor(), body.X + body.Width - 193, oy + 13, 88, 22, 5f);
                DrawText(g, "All turns", fLbl, Cyan, body.X + body.Width - 193, oy + 13, 88, 22, StringAlignment.Center, StringAlignment.Center);
                DrawText(g, "Starred only", fLbl, TextMuted, body.X + body.Width - 102, oy + 13, 88, 22, StringAlignment.Center, StringAlignment.Center);

                string[] checks =
                {
                    "✓  Include YAML frontmatter (Obsidian)",
                    "✓  Include user prompts",
                    "✓  Include assistant replies"
                };
                for (int c = 0; c < 3; c++)
                {
                    DrawText(g, checks[c], fChk, TextMain, body.X + 12, oy + 46 + c * 25, body.Width - 24, 22);
                }

                // Preview box
                float mvy = oy + 138;
                DrawText(g, "Markdown Preview", fLbl, TextMuted, body.X, mvy, 160, 18);
                FillRoundedColor(g, PanelBg, body.X, mvy + 22, body.Width, 148, 8f);
                DrawRounded(g, BorderCol, 1f, body.X, mvy + 22, body.Width, 148, 8f);
                DrawText(
                    g,
                    "---\ntitle: \"PostgreSQL JSONB Indexing\"\nplatform: \"ChatGPT\"\n---\n# PostgreSQL JSONB Indexing\n## 2. How do I index JSONB...",
                    fCode,
                    Color.FromArgb(203, 213, 225),
                    body.X + 10,
                    mvy + 32,
                    body.Width - 20,
                    128
                );

                // Buttons
                float bty = body.Bottom - 84;
                FillRoundedColor(g, CyanStrong, body.X, bty, body.Width, 38, 8f);
                DrawText(g, "Copy Markdown", fBtn, Color.White, body.X, bty, body.Width, 38, StringAlignment.Center, StringAlignment.Center);

                float halfW = (body.Width - 8) / 2f;
                FillRoundedColor(g, PanelCard, body.X, bty + 46, halfW, 36, 8f);
                DrawRounded(g, BorderCol, 1f, body.X, bty + 46, halfW, 36, 8f);
                DrawText(g, "Download .md", fBtn, TextMain, body.X, bty + 46, halfW, 36, StringAlignment.Center, StringAlignment.Center);

                FillRoundedColor(g, PanelCard, body.X + halfW + 8, bty + 46, halfW, 36, 8f);
                DrawRounded(g, BorderCol, 1f, body.X + halfW + 8, bty + 46, halfW, 36, 8f);
                DrawText(g, "Print / PDF", fBtn, TextMain, body.X + halfW + 8, bty + 46, halfW, 36, StringAlignment.Center, StringAlignment.Center);
            }

            bmp.Save(outPath, ImageFormat.Png);
        }
    }

    public static void RenderScreenshot04(Image icon, string outPath)
    {
        Bitmap bmp;
        using (var g = CreateCanvas(1280, 800, out bmp))
        {
            PaintBackdrop(g, 1280, 800);
            DrawHeroHeader(
                g,
                "Native Chrome Side Panel · 100% Local & Private",
                "Zero UI breakage, zero external servers, minimal permissions & bilingual EN/ES."
            );

            using (var fTag = F("Segoe UI", 11f, FontStyle.Bold))
            using (var fPlat = F("Segoe UI", 22f, FontStyle.Bold))
            using (var fH3 = F("Segoe UI", 17f, FontStyle.Bold))
            using (var fDesc = F("Segoe UI", 13.5f, FontStyle.Regular))
            using (var fMono = F("Consolas", 12.5f, FontStyle.Bold))
            {
                // Top Row: 3 AI Platforms
                var plats = new[]
                {
                    Tuple.Create("ChatGPT", "chatgpt.com & chat.openai.com", "Supports classic turns, 2026 DIL interactive responses & virtualized long threads without losing scroll position.", Emerald),
                    Tuple.Create("Gemini", "gemini.google.com", "Extracts structured headings, code blocks & tables cleanly while stripping hidden thinking drawers from exports.", Cyan),
                    Tuple.Create("Claude", "claude.ai", "Captures full conversations, standard & progressive Markdown outputs, nested lists & code languages effortlessly.", Amber)
                };

                float pw = 378f, gap = 25f;
                for (int i = 0; i < 3; i++)
                {
                    float px = 48 + i * (pw + gap);
                    float py = 128;
                    FillRoundedColor(g, PanelElev, px, py, pw, 224, 14f);
                    DrawRounded(g, Color.FromArgb(90, plats[i].Item4), 1.5f, px, py, pw, 224, 14f);
                    using (var topBar = new SolidBrush(plats[i].Item4))
                    {
                        g.FillRectangle(topBar, px + 24, py + 1, pw - 48, 4);
                    }
                    DrawPill(g, plats[i].Item2, fTag, plats[i].Item4, PanelCard, Color.FromArgb(80, plats[i].Item4), px + 22, py + 24, 10f, 22f);
                    DrawText(g, plats[i].Item1, fPlat, TextMain, px + 22, py + 58, pw - 44, 32);
                    DrawText(g, plats[i].Item3, fDesc, TextMuted, px + 22, py + 100, pw - 44, 106);
                }

                // Bottom 2x2 Bento Grid
                var bento = new[]
                {
                    Tuple.Create(Cyan, "Native Chrome Side Panel (Alt + Shift + D)", "Runs cleanly beside any AI chat inside Chrome's native sidePanel API — never breaks when ChatGPT, Gemini or Claude redesign their DOM."),
                    Tuple.Create(Emerald, "100% Local Storage & Portable JSON", "All folders, starred turns & notes stay in chrome.storage.local on your device. Zero accounts, zero servers, zero telemetry."),
                    Tuple.Create(Indigo, "Strictly Minimal Permissions", "Only requests sidePanel, storage & scripting scoped exclusively to ChatGPT, Gemini and Claude — zero <all_urls> or tabs access."),
                    Tuple.Create(Purple, "Bilingual EN / ES · Free Open Utility", "Auto-detects English or Spanish and switches cleanly in 1 click from the top bar. Zero paywalls or feature locks.")
                };

                float bw = 580f, bh = 188f;
                for (int b = 0; b < 4; b++)
                {
                    int col = b % 2;
                    int row = b / 2;
                    float x = 48 + col * (bw + 24);
                    float y = 376 + row * (bh + 20);
                    FillRoundedColor(g, PanelElev, x, y, bw, bh, 14f);
                    DrawRounded(g, BorderCol, 1.2f, x, y, bw, bh, 14f);
                    using (var dotBr = new SolidBrush(bento[b].Item1))
                    {
                        g.FillEllipse(dotBr, x + 24, y + 28, 12, 12);
                    }
                    DrawText(g, bento[b].Item2, fH3, TextMain, x + 46, y + 21, bw - 70, 28, StringAlignment.Near, StringAlignment.Center);
                    DrawText(g, bento[b].Item3, fDesc, TextMuted, x + 24, y + 60, bw - 48, 84);

                    if (b == 0)
                    {
                        DrawPill(g, "Shortcut: Alt + Shift + D", fMono, Cyan, PanelCard, BorderCol, x + 24, y + 144, 10f, 26f);
                    }
                    else if (b == 2)
                    {
                        DrawPill(g, "permissions: [sidePanel, storage, scripting]", fMono, Indigo, PanelCard, BorderCol, x + 24, y + 144, 10f, 26f);
                    }
                    else if (b == 1)
                    {
                        DrawPill(g, "Export JSON  ·  Import JSON", fMono, Emerald, PanelCard, BorderCol, x + 24, y + 144, 10f, 26f);
                    }
                    else
                    {
                        g.DrawImage(icon, x + 24, y + 142, 26, 26);
                        DrawPill(g, "English (EN)  ⇄  Español (ES)", fMono, Purple, PanelCard, BorderCol, x + 60, y + 144, 10f, 26f);
                    }
                }
            }

            bmp.Save(outPath, ImageFormat.Png);
        }
    }

    public static void RenderSmallPromo440x280(Image icon, string outPath)
    {
        Bitmap bmp;
        using (var g = CreateCanvas(440, 280, out bmp))
        {
            PaintBackdrop(g, 440, 280);
            DrawRounded(g, Color.FromArgb(48, 68, 110), 1.5f, 1, 1, 438, 278, 12f);

            using (var fBrand = F("Segoe UI", 24f, FontStyle.Bold))
            using (var fHeadline = F("Segoe UI", 21f, FontStyle.Bold))
            using (var fSub = F("Segoe UI", 13f, FontStyle.Regular))
            using (var fPill = F("Segoe UI", 11.5f, FontStyle.Bold))
            using (var fTiny = F("Segoe UI", 10.5f, FontStyle.Bold))
            {
                g.DrawImage(icon, 26, 26, 48, 48);
                DrawText(g, "ThreadDock", fBrand, TextMain, 84, 30, 220, 32, StringAlignment.Near, StringAlignment.Center);
                DrawPill(g, "100% LOCAL", fTiny, Emerald, PanelCard, Color.FromArgb(100, 16, 185, 129), 322, 34, 9f, 22f);

                DrawText(g, "AI Chat Folders, Live TOC\n& Markdown Export", fHeadline, Color.White, 26, 94, 388, 62);
                DrawText(g, "Navigate long threads & save locally in Chrome Side Panel.", fSub, TextMuted, 26, 164, 388, 38);

                float p1 = DrawPill(g, "ChatGPT", fPill, Emerald, PanelCard, Color.FromArgb(100, 16, 185, 129), 26, 222, 12f, 28f);
                float p2 = DrawPill(g, "Gemini", fPill, Cyan, PanelCard, Color.FromArgb(100, 56, 189, 248), 26 + p1 + 8, 222, 12f, 28f);
                DrawPill(g, "Claude", fPill, Amber, PanelCard, Color.FromArgb(100, 245, 158, 11), 26 + p1 + p2 + 16, 222, 12f, 28f);
                DrawText(g, "Alt+Shift+D", fTiny, TextMuted, 330, 222, 84, 28, StringAlignment.Far, StringAlignment.Center);
            }

            bmp.Save(outPath, ImageFormat.Png);
        }
    }

    public static void RenderMarquee1400x560(Image icon, string outPath)
    {
        Bitmap bmp;
        using (var g = CreateCanvas(1400, 560, out bmp))
        {
            PaintBackdrop(g, 1400, 560);
            DrawRounded(g, Color.FromArgb(48, 68, 110), 1.5f, 1, 1, 1398, 558, 14f);

            using (var fBrand = F("Segoe UI", 22f, FontStyle.Bold))
            using (var fHero = F("Segoe UI", 46f, FontStyle.Bold))
            using (var fSub = F("Segoe UI", 18f, FontStyle.Regular))
            using (var fPill = F("Segoe UI", 14f, FontStyle.Bold))
            using (var fBadge = F("Segoe UI", 12.5f, FontStyle.Bold))
            {
                g.DrawImage(icon, 68, 56, 46, 46);
                DrawText(g, "ThreadDock", fBrand, TextMain, 126, 62, 160, 34, StringAlignment.Near, StringAlignment.Center);
                DrawPill(g, "NATIVE CHROME SIDE PANEL", fBadge, Cyan, PanelCard, CyanStrong, 276, 66, 12f, 26f);

                DrawText(g, "Stop Scrolling Forever\nin Long AI Chats.", fHero, Color.White, 68, 132, 620, 124);
                DrawText(
                    g,
                    "Instant Table of Contents, color-coded local folders and 1-click Markdown / PDF export across ChatGPT, Gemini & Claude.",
                    fSub,
                    TextMuted,
                    68,
                    276,
                    610,
                    92
                );

                float w1 = DrawPill(g, "ChatGPT", fPill, Emerald, PanelCard, Color.FromArgb(120, 16, 185, 129), 68, 404, 16f, 38f);
                float w2 = DrawPill(g, "Gemini", fPill, Cyan, PanelCard, Color.FromArgb(120, 56, 189, 248), 68 + w1 + 12, 404, 16f, 38f);
                DrawPill(g, "Claude", fPill, Amber, PanelCard, Color.FromArgb(120, 245, 158, 11), 68 + w1 + w2 + 24, 404, 16f, 38f);
                DrawText(g, "100% Local  ·  Zero Servers  ·  Alt + Shift + D", fPill, TextMuted, 68, 464, 540, 28);

                // Right stylized Side Panel showcase
                var body = DrawSidePanelFrame(
                    g,
                    icon,
                    918,
                    42,
                    420,
                    476,
                    0,
                    "Gemini",
                    Color.FromArgb(125, 211, 252),
                    Color.FromArgb(35, 56, 189, 248),
                    "System Design: Event Sourcing",
                    "12 turns",
                    true
                );

                float ly = body.Y + 4;
                DrawTurnCardMock(
                    g,
                    body.X,
                    ly,
                    body.Width,
                    "#1",
                    "Design CQRS projection pipeline in Elixir",
                    "2 code",
                    true,
                    true,
                    new[] { "Event Store Schema", "Idempotent Consumers" },
                    0
                );
                ly += 112;
                DrawTurnCardMock(
                    g,
                    body.X,
                    ly,
                    body.Width,
                    "#2",
                    "Compare snapshot frequency vs replay latency",
                    "1 code",
                    true,
                    false,
                    new[] { "Benchmarks Summary" },
                    -1
                );

                // Floating highlight pills placed cleanly in the gap left of the Side Panel
                DrawPill(g, "✓  Local Color Folders", fBadge, Color.White, Color.FromArgb(240, 30, 41, 59), Indigo, 718, 224, 15f, 38f);
                DrawPill(g, "✓  Obsidian .md & PDF", fBadge, Color.White, Color.FromArgb(240, 14, 116, 144), Cyan, 722, 280, 15f, 38f);
            }

            bmp.Save(outPath, ImageFormat.Png);
        }
    }
}
'@

Add-Type -TypeDefinition $csharpCode -ReferencedAssemblies @("System.Drawing")

$icon = [System.Drawing.Image]::FromFile($iconPath)
try {
    [ThreadDockStoreRenderer]::RenderScreenshot01($icon, (Join-Path $outDir "01_live_toc_outline.png"))
    [ThreadDockStoreRenderer]::RenderScreenshot02($icon, (Join-Path $outDir "02_local_folders_multi_ai.png"))
    [ThreadDockStoreRenderer]::RenderScreenshot03($icon, (Join-Path $outDir "03_markdown_pdf_export.png"))
    [ThreadDockStoreRenderer]::RenderScreenshot04($icon, (Join-Path $outDir "04_three_platforms_privacy.png"))
    [ThreadDockStoreRenderer]::RenderSmallPromo440x280($icon, (Join-Path $outDir "promo_small_440x280.png"))
    [ThreadDockStoreRenderer]::RenderMarquee1400x560($icon, (Join-Path $outDir "promo_marquee_1400x560.png"))
    Write-Output "Generated 6 store assets in $outDir"
} finally {
    $icon.Dispose()
}
