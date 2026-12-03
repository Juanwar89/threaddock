param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("tiktok", "store")]
    [string]$Mode,

    [Parameter(Mandatory = $true)]
    [string]$AudioPath,

    [Parameter(Mandatory = $true)]
    [string]$OutputPath
)

$ErrorActionPreference = "Stop"

$csharpCode = @"
using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.IO;
using System.Runtime.InteropServices;

namespace ThreadDockPromo {
    public static class Renderer {
        private static float Clamp01(float v) {
            if (v < 0f) return 0f;
            if (v > 1f) return 1f;
            return v;
        }

        private static float EaseOutCubic(float t) {
            t = Clamp01(t);
            float inv = 1f - t;
            return 1f - inv * inv * inv;
        }

        private static float EaseInOutCubic(float t) {
            t = Clamp01(t);
            return t < 0.5f ? 4f * t * t * t : 1f - (float)Math.Pow(-2f * t + 2f, 3) / 2f;
        }

        private static float EaseOutBack(float t) {
            t = Clamp01(t);
            const float c1 = 1.70158f;
            const float c3 = c1 + 1f;
            return 1f + c3 * (float)Math.Pow(t - 1f, 3) + c1 * (float)Math.Pow(t - 1f, 2);
        }

        private static GraphicsPath RoundedRect(float x, float y, float w, float h, float r) {
            GraphicsPath path = new GraphicsPath();
            float d = Math.Min(r * 2f, Math.Min(w, h));
            if (d <= 0.5f) {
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

        private static Bitmap BuildBackground(int w, int h) {
            Bitmap bg = new Bitmap(w, h, PixelFormat.Format32bppArgb);
            using (Graphics g = Graphics.FromImage(bg)) {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                using (LinearGradientBrush baseGrad = new LinearGradientBrush(
                    new Rectangle(0, 0, w, h),
                    Color.FromArgb(255, 6, 10, 20),
                    Color.FromArgb(255, 13, 23, 44),
                    LinearGradientMode.Vertical)) {
                    g.FillRectangle(baseGrad, 0, 0, w, h);
                }

                using (GraphicsPath gp1 = new GraphicsPath()) {
                    float r1 = Math.Max(w, h) * 0.65f;
                    gp1.AddEllipse(-r1 * 0.30f, -r1 * 0.25f, r1, r1);
                    using (PathGradientBrush pgb1 = new PathGradientBrush(gp1)) {
                        pgb1.CenterColor = Color.FromArgb(44, 56, 189, 248);
                        pgb1.SurroundColors = new Color[] { Color.FromArgb(0, 56, 189, 248) };
                        g.FillPath(pgb1, gp1);
                    }
                }

                using (GraphicsPath gp2 = new GraphicsPath()) {
                    float r2 = Math.Max(w, h) * 0.72f;
                    gp2.AddEllipse(w - r2 * 0.65f, h - r2 * 0.65f, r2, r2);
                    using (PathGradientBrush pgb2 = new PathGradientBrush(gp2)) {
                        pgb2.CenterColor = Color.FromArgb(46, 99, 102, 241);
                        pgb2.SurroundColors = new Color[] { Color.FromArgb(0, 99, 102, 241) };
                        g.FillPath(pgb2, gp2);
                    }
                }

                int step = 48;
                using (SolidBrush dotBrush = new SolidBrush(Color.FromArgb(14, 148, 163, 184))) {
                    for (int y = step / 2; y < h; y += step) {
                        for (int x = step / 2; x < w; x += step) {
                            g.FillEllipse(dotBrush, x - 1, y - 1, 2, 2);
                        }
                    }
                }
            }
            return bg;
        }

        private static void DrawCenteredText(
            Graphics g, string text, Font font, Color color, RectangleF box, StringAlignment vAlign = StringAlignment.Near) {
            using (SolidBrush br = new SolidBrush(color))
            using (StringFormat sf = new StringFormat()) {
                sf.Alignment = StringAlignment.Center;
                sf.LineAlignment = vAlign;
                g.DrawString(text, font, br, box, sf);
            }
        }

        private static void DrawLeftText(
            Graphics g, string text, Font font, Color color, RectangleF box, StringAlignment vAlign = StringAlignment.Near) {
            using (SolidBrush br = new SolidBrush(color))
            using (StringFormat sf = new StringFormat()) {
                sf.Alignment = StringAlignment.Near;
                sf.LineAlignment = vAlign;
                g.DrawString(text, font, br, box, sf);
            }
        }

        private static void DrawPill(
            Graphics g, string text, float cx, float cy, float padX, float height,
            Font font, Color bg, Color border, Color fg, int alpha = 255) {
            alpha = Math.Max(0, Math.Min(255, alpha));
            if (alpha <= 2) return;
            SizeF sz = g.MeasureString(text, font);
            float w = sz.Width + padX * 2f;
            float x = cx - w / 2f;
            float y = cy - height / 2f;
            using (GraphicsPath path = RoundedRect(x, y, w, height, height / 2f)) {
                using (SolidBrush fill = new SolidBrush(Color.FromArgb(alpha * bg.A / 255, bg))) {
                    g.FillPath(fill, path);
                }
                using (Pen pen = new Pen(Color.FromArgb(alpha * border.A / 255, border), 1.8f)) {
                    g.DrawPath(pen, path);
                }
            }
            DrawCenteredText(g, text, font, Color.FromArgb(alpha, fg), new RectangleF(x, y, w, height), StringAlignment.Center);
        }

        private static void DrawImageWithAlpha(Graphics g, Image img, RectangleF dst, RectangleF src, float alpha) {
            if (alpha <= 0.005f) return;
            if (alpha >= 0.995f) {
                g.DrawImage(img, dst, src, GraphicsUnit.Pixel);
                return;
            }
            ColorMatrix cm = new ColorMatrix();
            cm.Matrix33 = alpha;
            using (ImageAttributes ia = new ImageAttributes()) {
                ia.SetColorMatrix(cm, ColorMatrixFlag.Default, ColorAdjustType.Bitmap);
                PointF[] pts = new PointF[] {
                    new PointF(dst.Left, dst.Top),
                    new PointF(dst.Right, dst.Top),
                    new PointF(dst.Left, dst.Bottom)
                };
                g.DrawImage(img, pts, src, GraphicsUnit.Pixel, ia);
            }
        }

        private static void DrawShadowFrame(
            Graphics g, float x, float y, float w, float h, Color borderColor, float borderAlpha, float radius = 18f) {
            for (int i = 3; i >= 1; i--) {
                using (GraphicsPath sp = RoundedRect(x - i * 3, y + i * 6, w + i * 6, h + i * 4, radius + 4))
                using (SolidBrush sb = new SolidBrush(Color.FromArgb(24, 0, 0, 0))) {
                    g.FillPath(sb, sp);
                }
            }
            using (GraphicsPath framePath = RoundedRect(x, y, w, h, radius))
            using (SolidBrush fb = new SolidBrush(Color.FromArgb(255, 11, 17, 32))) {
                g.FillPath(fb, framePath);
            }
            using (GraphicsPath borderPath = RoundedRect(x, y, w, h, radius))
            using (Pen bp = new Pen(Color.FromArgb((int)(Clamp01(borderAlpha) * 255), borderColor), 2.2f)) {
                g.DrawPath(bp, borderPath);
            }
        }

        private static void DrawBrowserFrame(
            Graphics g, float x, float y, float w, float chromeH, float contentH,
            Color borderColor, float borderAlpha, string urlText, Font urlFont) {
            float totalH = chromeH + contentH;
            DrawShadowFrame(g, x, y, w, totalH, borderColor, borderAlpha, 18f);

            using (GraphicsPath topBar = RoundedRect(x, y, w, chromeH + 14, 18)) {
                g.SetClip(topBar);
                using (SolidBrush barBg = new SolidBrush(Color.FromArgb(255, 19, 28, 49))) {
                    g.FillRectangle(barBg, x, y, w, chromeH);
                }
                g.ResetClip();
            }

            float dotY = y + (chromeH - 10) / 2f;
            using (SolidBrush rB = new SolidBrush(Color.FromArgb(220, 244, 63, 94)))
            using (SolidBrush yB = new SolidBrush(Color.FromArgb(220, 245, 158, 11)))
            using (SolidBrush gB = new SolidBrush(Color.FromArgb(220, 34, 197, 94))) {
                g.FillEllipse(rB, x + 16, dotY, 10, 10);
                g.FillEllipse(yB, x + 33, dotY, 10, 10);
                g.FillEllipse(gB, x + 50, dotY, 10, 10);
            }

            float pillW = Math.Min(430f, w * 0.48f);
            float pillX = x + (w - pillW) / 2f;
            float pillY = y + 6f;
            float pillH = chromeH - 12f;
            using (GraphicsPath up = RoundedRect(pillX, pillY, pillW, pillH, pillH / 2f))
            using (SolidBrush ub = new SolidBrush(Color.FromArgb(255, 10, 15, 29))) {
                g.FillPath(ub, up);
            }
            DrawCenteredText(g, urlText, urlFont, Color.FromArgb(200, 148, 163, 184),
                new RectangleF(pillX, pillY, pillW, pillH), StringAlignment.Center);

            using (GraphicsPath borderPath = RoundedRect(x, y, w, totalH, 18))
            using (Pen bp = new Pen(Color.FromArgb((int)(Clamp01(borderAlpha) * 255), borderColor), 2.2f)) {
                g.DrawPath(bp, borderPath);
            }
        }

        private static void DrawCursor(Graphics g, float x, float y, float scale = 1.0f) {
            PointF[] pts = new PointF[] {
                new PointF(x, y),
                new PointF(x, y + 26f * scale),
                new PointF(x + 7f * scale, y + 20f * scale),
                new PointF(x + 13f * scale, y + 31f * scale),
                new PointF(x + 17f * scale, y + 29f * scale),
                new PointF(x + 11f * scale, y + 18f * scale),
                new PointF(x + 20f * scale, y + 18f * scale)
            };
            using (SolidBrush sb = new SolidBrush(Color.FromArgb(95, 0, 0, 0))) {
                PointF[] shadowPts = new PointF[pts.Length];
                for (int i = 0; i < pts.Length; i++) shadowPts[i] = new PointF(pts[i].X + 3, pts[i].Y + 4);
                g.FillPolygon(sb, shadowPts);
            }
            using (SolidBrush wb = new SolidBrush(Color.White))
            using (Pen pen = new Pen(Color.FromArgb(255, 10, 15, 29), 2.2f)) {
                g.FillPolygon(wb, pts);
                g.DrawPolygon(pen, pts);
            }
        }

        private static void DrawClickRipple(Graphics g, float cx, float cy, float progress, Color c) {
            if (progress <= 0f || progress >= 1f) return;
            float r = 10f + 56f * EaseOutCubic(progress);
            int a = (int)(220 * (1f - progress));
            using (Pen pen = new Pen(Color.FromArgb(a, c), 3.2f * (1f - progress * 0.5f))) {
                g.DrawEllipse(pen, cx - r, cy - r, r * 2f, r * 2f);
            }
            if (progress < 0.65f) {
                float r2 = 6f + 34f * EaseOutCubic(progress / 0.65f);
                int a2 = (int)(170 * (1f - progress / 0.65f));
                using (Pen pen2 = new Pen(Color.FromArgb(a2, 255, 255, 255), 2f)) {
                    g.DrawEllipse(pen2, cx - r2, cy - r2, r2 * 2f, r2 * 2f);
                }
            }
        }

        private static void DrawKeycap(Graphics g, string label, float cx, float cy, float pressedFrac, Font font, int alpha) {
            if (alpha <= 4) return;
            SizeF sz = g.MeasureString(label, font);
            float w = sz.Width + 30f;
            float h = 42f;
            float yShift = pressedFrac * 3.5f;
            float x = cx - w / 2f;
            float y = cy - h / 2f + yShift;

            // Keycap lower bevel
            using (GraphicsPath baseP = RoundedRect(x, y + 4f - yShift * 0.4f, w, h, 10f))
            using (SolidBrush baseB = new SolidBrush(Color.FromArgb(alpha, 15, 23, 42))) {
                g.FillPath(baseB, baseP);
            }
            using (GraphicsPath topP = RoundedRect(x, y, w, h, 10f)) {
                using (SolidBrush fill = new SolidBrush(Color.FromArgb(alpha, pressedFrac > 0.2f ? 14 : 24, pressedFrac > 0.2f ? 52 : 36, pressedFrac > 0.2f ? 84 : 62))) {
                    g.FillPath(fill, topP);
                }
                using (Pen pen = new Pen(Color.FromArgb(alpha, 56, 189, 248), pressedFrac > 0.2f ? 2.4f : 1.5f)) {
                    g.DrawPath(pen, topP);
                }
            }
            DrawCenteredText(g, label, font, Color.FromArgb(alpha, 248, 250, 252), new RectangleF(x, y, w, h), StringAlignment.Center);
        }

        private static void DrawScrollHookContent(
            Graphics g, float x, float y, float w, float h, float tSec, bool isTikTok,
            Font fTurnTitle, Font fTurnBody, Font fCode) {
            // Simulate endless fast scrolling down a 38-turn thread
            float speedT = Clamp01(tSec / 4.2f);
            float scrollY = 30f + 980f * (speedT * speedT * 0.65f + speedT * 0.35f);

            using (GraphicsPath clipP = RoundedRect(x + 2, y, w - 4, h - 2, 14f)) {
                g.SetClip(clipP);
                using (SolidBrush pageBg = new SolidBrush(Color.FromArgb(255, 13, 19, 34))) {
                    g.FillRectangle(pageBg, x, y, w, h);
                }

                float cardW = w - 70f;
                float cardX = x + 28f;
                float rowH = 118f;

                for (int idx = 1; idx <= 24; idx++) {
                    float ry = y + 20f + (idx - 1) * (rowH + 14f) - scrollY;
                    if (ry + rowH < y - 20f || ry > y + h + 20f) continue;

                    bool isCodeTurn = (idx % 2 == 0);
                    using (GraphicsPath cp = RoundedRect(cardX, ry, cardW, rowH, 12f))
                    using (SolidBrush cb = new SolidBrush(isCodeTurn ? Color.FromArgb(255, 18, 28, 48) : Color.FromArgb(255, 24, 38, 66)))
                    using (Pen cpen = new Pen(isCodeTurn ? Color.FromArgb(70, 148, 163, 184) : Color.FromArgb(100, 56, 189, 248), 1.2f)) {
                        g.FillPath(cb, cp);
                        g.DrawPath(cpen, cp);
                    }

                    string tag = isCodeTurn ? string.Format("#{0} AI Response + Code Snippet", idx) : string.Format("#{0} Prompt Turn", idx);
                    DrawLeftText(g, tag, fTurnTitle, isCodeTurn ? Color.FromArgb(220, 226, 232, 240) : Color.FromArgb(255, 125, 211, 252),
                        new RectangleF(cardX + 16f, ry + 12f, cardW - 32f, 26f));

                    // Fake paragraph lines or code strip
                    using (SolidBrush lineBr = new SolidBrush(Color.FromArgb(95, 148, 163, 184))) {
                        g.FillRectangle(lineBr, cardX + 16f, ry + 44f, cardW * 0.78f, 8f);
                        g.FillRectangle(lineBr, cardX + 16f, ry + 60f, cardW * 0.56f, 8f);
                    }
                    if (isCodeTurn) {
                        using (GraphicsPath codeBox = RoundedRect(cardX + 16f, ry + 76f, cardW - 32f, 30f, 6f))
                        using (SolidBrush codeFill = new SolidBrush(Color.FromArgb(255, 8, 12, 22))) {
                            g.FillPath(codeFill, codeBox);
                        }
                        DrawLeftText(g, "SELECT * FROM events WHERE payload @> '{\"ok\":true}';", fCode,
                            Color.FromArgb(210, 52, 211, 153), new RectangleF(cardX + 24f, ry + 81f, cardW - 48f, 22f));
                    }
                }

                // Erratic vertical scrollbar thumb on the right
                float trackX = x + w - 16f;
                using (SolidBrush trackB = new SolidBrush(Color.FromArgb(55, 148, 163, 184))) {
                    g.FillRectangle(trackB, trackX, y + 10f, 7f, h - 20f);
                }
                float thumbH = 38f;
                float thumbY = y + 14f + (h - 28f - thumbH) * speedT;
                using (GraphicsPath tb = RoundedRect(trackX - 1f, thumbY, 9f, thumbH, 4.5f))
                using (SolidBrush tbr = new SolidBrush(Color.FromArgb(235, 245, 158, 11))) {
                    g.FillPath(tbr, tb);
                }

                // Top & bottom subtle gradient fades
                using (LinearGradientBrush topFade = new LinearGradientBrush(
                    new RectangleF(x, y, w, 34f), Color.FromArgb(190, 11, 17, 32), Color.FromArgb(0, 11, 17, 32), LinearGradientMode.Vertical)) {
                    g.FillRectangle(topFade, x, y, w, 34f);
                }
                using (LinearGradientBrush botFade = new LinearGradientBrush(
                    new RectangleF(x, y + h - 42f, w, 42f), Color.FromArgb(0, 11, 17, 32), Color.FromArgb(210, 11, 17, 32), LinearGradientMode.Vertical)) {
                    g.FillRectangle(botFade, x, y + h - 42f, w, 42f);
                }

                g.ResetClip();
            }
        }

        private static void DrawBentoCard(
            Graphics g, float x, float y, float w, float h, string badge, string title, string body,
            Color accent, float enter, Font fTitle, Font fBody, Font fBadge) {
            if (enter <= 0.01f) return;
            int a = (int)(255 * enter);
            float yOff = (1f - enter) * 26f;
            float cy = y + yOff;

            using (GraphicsPath path = RoundedRect(x, cy, w, h, 20f)) {
                using (SolidBrush fill = new SolidBrush(Color.FromArgb((int)(235 * enter), 15, 23, 42))) {
                    g.FillPath(fill, path);
                }
                using (Pen pen = new Pen(Color.FromArgb((int)(160 * enter), accent), 2.0f)) {
                    g.DrawPath(pen, path);
                }
            }

            // Left accent bar
            using (GraphicsPath bar = RoundedRect(x + 18f, cy + 22f, 6f, h - 44f, 3f))
            using (SolidBrush ab = new SolidBrush(Color.FromArgb(a, accent))) {
                g.FillPath(ab, bar);
            }

            // Badge chip top-left
            SizeF bSz = g.MeasureString(badge, fBadge);
            float bw = bSz.Width + 22f;
            using (GraphicsPath bp = RoundedRect(x + 38f, cy + 22f, bw, 30f, 15f))
            using (SolidBrush bf = new SolidBrush(Color.FromArgb((int)(46 * enter), accent)))
            using (Pen bpen = new Pen(Color.FromArgb((int)(145 * enter), accent), 1.4f)) {
                g.FillPath(bf, bp);
                g.DrawPath(bpen, bp);
            }
            DrawCenteredText(g, badge, fBadge, Color.FromArgb(a, accent), new RectangleF(x + 38f, cy + 22f, bw, 30f), StringAlignment.Center);

            DrawLeftText(g, title, fTitle, Color.FromArgb(a, 248, 250, 252), new RectangleF(x + 38f, cy + 62f, w - 58f, 44f));
            DrawLeftText(g, body, fBody, Color.FromArgb(a, 148, 163, 184), new RectangleF(x + 38f, cy + 108f, w - 58f, h - 122f));
        }

        public static void Render(
            string mode, string assetsDir, string iconPath, string audioPath, string outputPath, string ffmpegExe) {

            bool isTikTok = (mode == "tiktok");
            int W = isTikTok ? 1080 : 1920;
            int H = isTikTok ? 1920 : 1080;
            int fps = 30;
            float totalSec = 28.0f;
            int totalFrames = (int)(fps * totalSec);

            using (Image img01 = Image.FromFile(Path.Combine(assetsDir, "01_live_toc_outline.png")))
            using (Image img02 = Image.FromFile(Path.Combine(assetsDir, "02_local_folders_multi_ai.png")))
            using (Image img03 = Image.FromFile(Path.Combine(assetsDir, "03_markdown_pdf_export.png")))
            using (Image iconImg = Image.FromFile(iconPath))
            using (Bitmap bgCache = BuildBackground(W, H))
            using (Bitmap canvas = new Bitmap(W, H, PixelFormat.Format32bppArgb))
            using (Font fPill = new Font("Segoe UI", isTikTok ? 19f : 16f, FontStyle.Bold, GraphicsUnit.Pixel))
            using (Font fHead = new Font("Segoe UI", isTikTok ? 54f : 48f, FontStyle.Bold, GraphicsUnit.Pixel))
            using (Font fSub = new Font("Segoe UI", isTikTok ? 27f : 23f, FontStyle.Regular, GraphicsUnit.Pixel))
            using (Font fChip = new Font("Segoe UI", isTikTok ? 22f : 19f, FontStyle.Bold, GraphicsUnit.Pixel))
            using (Font fUrl = new Font("Segoe UI", 14f, FontStyle.Regular, GraphicsUnit.Pixel))
            using (Font fCardT = new Font("Segoe UI", isTikTok ? 30f : 26f, FontStyle.Bold, GraphicsUnit.Pixel))
            using (Font fCardB = new Font("Segoe UI", isTikTok ? 21f : 18f, FontStyle.Regular, GraphicsUnit.Pixel))
            using (Font fCode = new Font("Consolas", 13.5f, FontStyle.Regular, GraphicsUnit.Pixel))
            using (Font fBrand = new Font("Segoe UI", isTikTok ? 82f : 72f, FontStyle.Bold, GraphicsUnit.Pixel))
            using (Font fCta = new Font("Segoe UI", isTikTok ? 30f : 26f, FontStyle.Bold, GraphicsUnit.Pixel)) {

                string ffArgs = string.Format(
                    "-y -loglevel warning -f rawvideo -pix_fmt bgra -s {0}x{1} -r {2} -i - -i \"{3}\" -c:v libx264 -preset medium -crf 17 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart \"{4}\"",
                    W, H, fps, audioPath, outputPath);

                ProcessStartInfo psi = new ProcessStartInfo(ffmpegExe, ffArgs);
                psi.UseShellExecute = false;
                psi.RedirectStandardInput = true;
                psi.CreateNoWindow = true;

                using (Process proc = Process.Start(psi)) {
                    Stream pipe = proc.StandardInput.BaseStream;
                    byte[] rawBuf = new byte[W * H * 4];

                    for (int frame = 0; frame < totalFrames; frame++) {
                        float t = frame / (float)fps;

                        using (Graphics g = Graphics.FromImage(canvas)) {
                            g.SmoothingMode = SmoothingMode.AntiAlias;
                            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                            g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;

                            g.DrawImageUnscaled(bgCache, 0, 0);

                            float pillY = isTikTok ? 150f : 56f;
                            float headY = isTikTok ? 198f : 90f;
                            float subY = isTikTok ? 344f : 158f;
                            float bottomBadgeY = isTikTok ? 1585f : 1016f;

                            if (t < 4.2f) {
                                // SCENE 1: Endless Scroll Hook (Vector Animated)
                                float st = t;
                                float enter = EaseOutCubic(st / 0.42f);
                                int a = (int)(255 * enter);
                                float slide = (1f - enter) * 24f;

                                string pillTxt = isTikTok ? "PROBLEMA DIARIO CON IA" : "THE DAILY AI FRICTION";
                                string headTxt = isTikTok ? "¿Scroll infinito en\nChatGPT, Gemini y Claude?" : "Endless scrolling in ChatGPT, Gemini & Claude?";
                                string subTxt = isTikTok ? "Buscando esa línea de código entre 40 respuestas..." : "Hunting for that one code block buried across 40 replies...";
                                string botTxt = isTikTok ? "PIERDES MINUTOS BUSCANDO RESPUESTAS" : "WASTING MINUTES RE-READING OLD TURNS";

                                DrawPill(g, pillTxt, W / 2f, pillY + slide, 20, 38, fPill,
                                    Color.FromArgb(46, 245, 158, 11), Color.FromArgb(190, 245, 158, 11),
                                    Color.FromArgb(255, 253, 230, 138), a);
                                DrawCenteredText(g, headTxt, fHead, Color.FromArgb(a, 248, 250, 252),
                                    new RectangleF(50, headY + slide, W - 100, isTikTok ? 142 : 66));
                                DrawCenteredText(g, subTxt, fSub, Color.FromArgb(a, 148, 163, 184),
                                    new RectangleF(70, subY + slide, W - 140, 74));

                                float frameW = isTikTok ? 950f : 1180f;
                                float chromeH = 38f;
                                float contentH = isTikTok ? 760f : 650f;
                                float frameX = (W - frameW) / 2f;
                                float frameY = isTikTok ? 450f : 230f;

                                float pulse = 0.5f + 0.5f * (float)Math.Sin(st * 5.2f);
                                DrawBrowserFrame(g, frameX, frameY, frameW, chromeH, contentH,
                                    Color.FromArgb(255, 245, 158, 11), 0.35f + 0.35f * pulse,
                                    "chatgpt.com/c/long-architecture-thread", fUrl);

                                DrawScrollHookContent(g, frameX, frameY + chromeH, frameW, contentH, st, isTikTok, fCardB, fSub, fCode);

                                float chipY = isTikTok ? frameY + chromeH + contentH + 74f : bottomBadgeY;
                                DrawPill(g, botTxt, W / 2f, chipY, 24, 44, fChip,
                                    Color.FromArgb(40, 244, 63, 94), Color.FromArgb(180, 244, 63, 94),
                                    Color.FromArgb(255, 253, 164, 175), a);
                            }
                            else if (t < 9.8f) {
                                // SCENE 2: Hero Reveal - Live TOC in Native Side Panel
                                float st = t - 4.2f;
                                float enter = EaseOutCubic(st / 0.45f);
                                int a = (int)(255 * enter);
                                float slide = (1f - enter) * 24f;

                                string pillTxt = isTikTok ? "SOLUCIÓN EN 1 CLIC" : "MEET THREADDOCK";
                                string headTxt = isTikTok ? "Índice en vivo en el\nPanel Lateral de Chrome" : "Instant Table of Contents in Chrome's Side Panel";
                                string subTxt = isTikTok ? "Salta directo a cualquier turno, título o código." : "Jump straight to any prompt turn, heading, or code block in 1 click.";
                                string botTxt = isTikTok ? "FUNCIONA EN CHATGPT, GEMINI Y CLAUDE" : "SCROLL-SPY  •  FILTER BY CODE  •  STAR TURNS";

                                DrawPill(g, pillTxt, W / 2f, pillY + slide, 20, 38, fPill,
                                    Color.FromArgb(46, 56, 189, 248), Color.FromArgb(190, 56, 189, 248),
                                    Color.FromArgb(255, 186, 230, 253), a);
                                DrawCenteredText(g, headTxt, fHead, Color.FromArgb(a, 248, 250, 252),
                                    new RectangleF(50, headY + slide, W - 100, isTikTok ? 142 : 66));
                                DrawCenteredText(g, subTxt, fSub, Color.FromArgb(a, 148, 163, 184),
                                    new RectangleF(70, subY + slide, W - 140, 74));

                                float frameW = isTikTok ? 980f : 1260f;
                                float chromeH = 38f;
                                float contentH = isTikTok ? 710f : 645f;
                                float frameX = (W - frameW) / 2f;
                                float frameY = isTikTok ? 465f : 235f;

                                DrawBrowserFrame(g, frameX, frameY, frameW, chromeH, contentH,
                                    Color.FromArgb(255, 56, 189, 248), 0.72f * enter,
                                    "chatgpt.com/c/postgresql-jsonb-indexing", fUrl);

                                RectangleF src = isTikTok ? new RectangleF(225, 162, 1007, 604) : new RectangleF(48, 162, 1184, 604);
                                float zoom = 1.0f + 0.025f * Clamp01(st / 5.6f);
                                float zw = src.Width / zoom;
                                float zh = src.Height / zoom;
                                RectangleF zSrc = new RectangleF(src.X + (src.Width - zw) / 2f, src.Y + (src.Height - zh) / 2f, zw, zh);

                                RectangleF imgDst = new RectangleF(frameX + 1, frameY + chromeH, frameW - 2, contentH - 1);
                                using (GraphicsPath clipP = RoundedRect(imgDst.X, imgDst.Y, imgDst.Width, imgDst.Height, 14)) {
                                    g.SetClip(clipP);
                                    DrawImageWithAlpha(g, img01, imgDst, zSrc, enter);

                                    // Target #2 inside Side Panel
                                    float fx = isTikTok ? 0.788f : 0.822f;
                                    float fy = 0.595f;
                                    float targetX = imgDst.X + imgDst.Width * fx;
                                    float targetY = imgDst.Y + imgDst.Height * fy;

                                    // Smooth cursor arrival (0.7s..1.9s -> st 0.7..1.9, click at st=2.0 -> t=6.2s)
                                    if (st >= 0.6f && st <= 4.2f) {
                                        float moveT = EaseInOutCubic((st - 0.6f) / 1.25f);
                                        float cx = imgDst.X + imgDst.Width * 0.48f + (targetX - (imgDst.X + imgDst.Width * 0.48f)) * moveT;
                                        float cy = imgDst.Y + imgDst.Height * 0.84f + (targetY - (imgDst.Y + imgDst.Height * 0.84f)) * moveT;

                                        if (st >= 2.0f) {
                                            DrawClickRipple(g, targetX, targetY, (st - 2.0f) / 0.75f, Color.FromArgb(255, 56, 189, 248));
                                        }
                                        // Highlight sweep onto left GIN card at t>=6.45s (st>=2.25)
                                        if (st >= 2.25f && st <= 3.6f) {
                                            float hl = (st - 2.25f) / 1.35f;
                                            int hlA = (int)(180 * (float)Math.Sin(hl * Math.PI));
                                            float gx = imgDst.X + imgDst.Width * (isTikTok ? 0.015f : 0.175f);
                                            float gy = imgDst.Y + imgDst.Height * 0.27f;
                                            float gw = imgDst.Width * (isTikTok ? 0.54f : 0.45f);
                                            float gh = imgDst.Height * 0.46f;
                                            using (GraphicsPath gp = RoundedRect(gx, gy, gw, gh, 14f))
                                            using (Pen gpen = new Pen(Color.FromArgb(hlA, 56, 189, 248), 3.4f)) {
                                                g.DrawPath(gpen, gp);
                                            }
                                        }
                                        float cScale = (st >= 1.98f && st <= 2.18f) ? 0.86f : 1.0f;
                                        DrawCursor(g, cx, cy, cScale);
                                    }

                                    g.ResetClip();
                                }

                                // Keycap Alt + Shift + D pressing at 4.25s..4.55s (st 0.05..0.35)
                                float keyPress = (st >= 0.05f && st <= 0.40f) ? (float)Math.Sin(((st - 0.05f) / 0.35f) * Math.PI) : 0f;
                                float keyY = isTikTok ? frameY + chromeH + contentH + 78f : bottomBadgeY - 4f;
                                if (isTikTok) {
                                    DrawKeycap(g, "Alt + Shift + D", W / 2f, keyY, keyPress, fChip, a);
                                    DrawPill(g, botTxt, W / 2f, keyY + 78f, 24, 44, fChip,
                                        Color.FromArgb(34, 16, 185, 129), Color.FromArgb(165, 16, 185, 129),
                                        Color.FromArgb(255, 110, 231, 183), a);
                                } else {
                                    DrawKeycap(g, "Alt + Shift + D", W / 2f - 335f, bottomBadgeY, keyPress, fChip, a);
                                    DrawPill(g, botTxt, W / 2f + 160f, bottomBadgeY, 24, 42, fChip,
                                        Color.FromArgb(34, 16, 185, 129), Color.FromArgb(165, 16, 185, 129),
                                        Color.FromArgb(255, 110, 231, 183), a);
                                }
                            }
                            else if (t < 15.2f) {
                                // SCENE 3: Unified Multi-AI Folders (02_local_folders_multi_ai.png crop)
                                float st = t - 9.8f;
                                float enter = EaseOutCubic(st / 0.45f);
                                int a = (int)(255 * enter);
                                float slide = (1f - enter) * 24f;

                                string pillTxt = isTikTok ? "CARPETAS MULTI-IA" : "UNIFIED MULTI-AI FOLDERS";
                                string headTxt = isTikTok ? "ChatGPT, Gemini y Claude\nen un solo espacio local" : "Organize ChatGPT, Gemini & Claude in One Workspace";
                                string subTxt = isTikTok ? "Carpetas por color, notas y respaldo JSON portátil." : "Color-coded folders, quick notes, cross-AI search & JSON backup.";

                                DrawPill(g, pillTxt, W / 2f, pillY + slide, 20, 38, fPill,
                                    Color.FromArgb(46, 99, 102, 241), Color.FromArgb(190, 129, 140, 248),
                                    Color.FromArgb(255, 199, 210, 254), a);
                                DrawCenteredText(g, headTxt, fHead, Color.FromArgb(a, 248, 250, 252),
                                    new RectangleF(50, headY + slide, W - 100, isTikTok ? 142 : 66));
                                DrawCenteredText(g, subTxt, fSub, Color.FromArgb(a, 148, 163, 184),
                                    new RectangleF(70, subY + slide, W - 140, 74));

                                RectangleF panelSrc = new RectangleF(805, 120, 431, 648);

                                if (isTikTok) {
                                    float pw = 540f;
                                    float ph = 812f;
                                    float px = (W - pw) / 2f;
                                    float py = 460f;
                                    DrawShadowFrame(g, px, py, pw, ph, Color.FromArgb(255, 99, 102, 241), 0.75f * enter, 20f);
                                    using (GraphicsPath clipP = RoundedRect(px + 2, py + 2, pw - 4, ph - 4, 18f)) {
                                        g.SetClip(clipP);
                                        DrawImageWithAlpha(g, img02, new RectangleF(px, py, pw, ph), panelSrc, enter);
                                        g.ResetClip();
                                    }

                                    // 3 sequential docking badges at 10.6s (st=0.8), 10.9s (st=1.1), 11.2s (st=1.4)
                                    float p1 = EaseOutBack((st - 0.8f) / 0.35f);
                                    float p2 = EaseOutBack((st - 1.1f) / 0.35f);
                                    float p3 = EaseOutBack((st - 1.4f) / 0.35f);
                                    float dockY = py + ph + 78f;

                                    DrawPill(g, "ChatGPT", W / 2f - 250f, dockY + (1f - Clamp01(p1)) * 22f, 26, 46, fChip,
                                        Color.FromArgb(44, 16, 185, 129), Color.FromArgb(210, 16, 185, 129),
                                        Color.FromArgb(255, 110, 231, 183), (int)(255 * Clamp01(p1)));
                                    DrawPill(g, "Gemini", W / 2f, dockY + (1f - Clamp01(p2)) * 22f, 26, 46, fChip,
                                        Color.FromArgb(44, 56, 189, 248), Color.FromArgb(210, 56, 189, 248),
                                        Color.FromArgb(255, 125, 211, 252), (int)(255 * Clamp01(p2)));
                                    DrawPill(g, "Claude", W / 2f + 250f, dockY + (1f - Clamp01(p3)) * 22f, 26, 46, fChip,
                                        Color.FromArgb(44, 245, 158, 11), Color.FromArgb(210, 245, 158, 11),
                                        Color.FromArgb(255, 253, 211, 77), (int)(255 * Clamp01(p3)));

                                    DrawPill(g, "RESPALDO JSON 100% PRIVADO", W / 2f, dockY + 86f, 24, 42, fChip,
                                        Color.FromArgb(30, 148, 163, 184), Color.FromArgb(140, 148, 163, 184),
                                        Color.FromArgb(255, 226, 232, 240), a);
                                } else {
                                    // 16:9 2-Column balanced composition: Left staggered AI thread cards + Right full Side Panel
                                    float pw = 486f;
                                    float ph = 730f;
                                    float px = 1190f;
                                    float py = 248f;

                                    DrawShadowFrame(g, px, py, pw, ph, Color.FromArgb(255, 99, 102, 241), 0.78f * enter, 20f);
                                    using (GraphicsPath clipP = RoundedRect(px + 2, py + 2, pw - 4, ph - 4, 18f)) {
                                        g.SetClip(clipP);
                                        DrawImageWithAlpha(g, img02, new RectangleF(px, py, pw, ph), panelSrc, enter);
                                        g.ResetClip();
                                    }

                                    // Left column 3 platform cards docking sequentially at 10.6s, 10.9s, 11.2s
                                    float lx = 240f;
                                    float lw = 810f;
                                    float lh = 166f;
                                    float[] starts = new float[] { 0.8f, 1.1f, 1.4f };
                                    string[] badges = new string[] { "CHATGPT THREAD", "GEMINI THREAD", "CLAUDE THREAD" };
                                    string[] titles = new string[] {
                                        "PostgreSQL JSONB & GIN Indexing",
                                        "Distributed Systems — Raft Notes",
                                        "Elixir DynamicSupervisor Patterns"
                                    };
                                    string[] bodies = new string[] {
                                        "Docked into [Backend] folder with local notes & 8 indexed turns.",
                                        "Docked into [Study] folder — searchable from any Chrome tab.",
                                        "Docked into [Code] folder — portable JSON backup anytime."
                                    };
                                    Color[] colors = new Color[] {
                                        Color.FromArgb(255, 16, 185, 129),
                                        Color.FromArgb(255, 56, 189, 248),
                                        Color.FromArgb(255, 245, 158, 11)
                                    };

                                    for (int i = 0; i < 3; i++) {
                                        float ce = EaseOutCubic((st - starts[i]) / 0.45f);
                                        float cy = py + 20f + i * (lh + 28f);
                                        DrawBentoCard(g, lx - (1f - ce) * 30f, cy, lw, lh, badges[i], titles[i], bodies[i],
                                            colors[i], ce, fCardT, fCardB, fPill);

                                        if (ce > 0.5f) {
                                            int la = (int)(130 * ((ce - 0.5f) * 2f));
                                            using (Pen conn = new Pen(Color.FromArgb(la, colors[i]), 2.4f)) {
                                                conn.DashStyle = DashStyle.Dash;
                                                g.DrawLine(conn, lx + lw + 6f, cy + lh / 2f, px - 10f, py + 435f + i * 100f);
                                            }
                                        }
                                    }

                                    DrawPill(g, "1-CLICK JSON BACKUP & RESTORE  •  CROSS-PLATFORM SEARCH", W / 2f, bottomBadgeY, 26, 42, fChip,
                                        Color.FromArgb(34, 99, 102, 241), Color.FromArgb(160, 129, 140, 248),
                                        Color.FromArgb(255, 199, 210, 254), a);
                                }
                            }
                            else if (t < 20.6f) {
                                // SCENE 4: 1-Click Clean Markdown & PDF Export
                                float st = t - 15.2f;
                                float enter = EaseOutCubic(st / 0.45f);
                                int a = (int)(255 * enter);
                                float slide = (1f - enter) * 24f;

                                string pillTxt = isTikTok ? "EXPORTACIÓN LIMPIA" : "CLEAN MARKDOWN & PDF";
                                string headTxt = isTikTok ? "Exporta a Markdown Obsidian\no PDF listo para imprimir" : "1-Click Obsidian Markdown & Print-Ready PDF";
                                string subTxt = isTikTok ? "Conserva bloques de código, tablas y LaTeX sin ruido." : "Preserves code languages, GFM tables & math with zero UI clutter.";

                                DrawPill(g, pillTxt, W / 2f, pillY + slide, 20, 38, fPill,
                                    Color.FromArgb(46, 16, 185, 129), Color.FromArgb(190, 16, 185, 129),
                                    Color.FromArgb(255, 167, 243, 208), a);
                                DrawCenteredText(g, headTxt, fHead, Color.FromArgb(a, 248, 250, 252),
                                    new RectangleF(50, headY + slide, W - 100, isTikTok ? 142 : 66));
                                DrawCenteredText(g, subTxt, fSub, Color.FromArgb(a, 148, 163, 184),
                                    new RectangleF(70, subY + slide, W - 140, 74));

                                if (isTikTok) {
                                    float pw = 540f;
                                    float ph = 812f;
                                    float px = (W - pw) / 2f;
                                    float py = 460f;
                                    RectangleF expSrc = new RectangleF(805, 120, 431, 648);

                                    DrawShadowFrame(g, px, py, pw, ph, Color.FromArgb(255, 16, 185, 129), 0.78f * enter, 20f);
                                    using (GraphicsPath clipP = RoundedRect(px + 2, py + 2, pw - 4, ph - 4, 18f)) {
                                        g.SetClip(clipP);
                                        DrawImageWithAlpha(g, img03, new RectangleF(px, py, pw, ph), expSrc, enter);

                                        // Copy Markdown button at fx=0.50, fy=0.832 inside Export Side Panel
                                        float bx = px + pw * 0.50f;
                                        float by = py + ph * 0.832f;
                                        if (st >= 0.45f && st <= 3.6f) {
                                            float mt = EaseInOutCubic((st - 0.45f) / 1.15f);
                                            float cx = px + pw * 0.78f + (bx - (px + pw * 0.78f)) * mt;
                                            float cy = py + ph * 0.42f + (by - (py + ph * 0.42f)) * mt;
                                            if (st >= 1.70f) {
                                                DrawClickRipple(g, bx, by, (st - 1.70f) / 0.75f, Color.FromArgb(255, 16, 185, 129));
                                            }
                                            float cScale = (st >= 1.68f && st <= 1.88f) ? 0.85f : 1.0f;
                                            DrawCursor(g, cx, cy, cScale);
                                        }
                                        g.ResetClip();
                                    }

                                    // Crisp format chips
                                    DrawPill(g, "YAML Frontmatter (.md)", W / 2f - 195f, py + ph + 78f, 20, 42, fChip,
                                        Color.FromArgb(38, 56, 189, 248), Color.FromArgb(170, 56, 189, 248),
                                        Color.FromArgb(255, 186, 230, 253), a);
                                    DrawPill(g, "Imprimir / PDF", W / 2f + 195f, py + ph + 78f, 20, 42, fChip,
                                        Color.FromArgb(38, 99, 102, 241), Color.FromArgb(170, 129, 140, 248),
                                        Color.FromArgb(255, 199, 210, 254), a);

                                    // Confirmation toast after click (st >= 1.95 -> t=17.15)
                                    float toastA = EaseOutCubic((st - 1.95f) / 0.35f);
                                    if (toastA > 0.02f) {
                                        DrawPill(g, "✓ Listo para Obsidian, Notion y PDF", W / 2f, py + ph + 158f + (1f - toastA) * 14f,
                                            26, 48, fChip, Color.FromArgb(55, 16, 185, 129), Color.FromArgb(225, 16, 185, 129),
                                            Color.FromArgb(255, 167, 243, 208), (int)(255 * toastA));
                                    }
                                } else {
                                    // 16:9 Clean crop showing BOTH Markdown/PDF cards + Export Side Panel
                                    float fw = 1280f;
                                    float fh = 698f;
                                    float fx = (W - fw) / 2f;
                                    float fy = 248f;
                                    RectangleF fullSrc = new RectangleF(48, 120, 1188, 648);

                                    DrawShadowFrame(g, fx, fy, fw, fh, Color.FromArgb(255, 16, 185, 129), 0.78f * enter, 20f);
                                    using (GraphicsPath clipP = RoundedRect(fx + 2, fy + 2, fw - 4, fh - 4, 18f)) {
                                        g.SetClip(clipP);
                                        DrawImageWithAlpha(g, img03, new RectangleF(fx, fy, fw, fh), fullSrc, enter);

                                        float bx = fx + fw * 0.818f;
                                        float by = fy + fh * 0.832f;
                                        if (st >= 0.45f && st <= 3.6f) {
                                            float mt = EaseInOutCubic((st - 0.45f) / 1.15f);
                                            float cx = fx + fw * 0.62f + (bx - (fx + fw * 0.62f)) * mt;
                                            float cy = fy + fh * 0.45f + (by - (fy + fh * 0.45f)) * mt;
                                            if (st >= 1.70f) {
                                                DrawClickRipple(g, bx, by, (st - 1.70f) / 0.75f, Color.FromArgb(255, 16, 185, 129));
                                            }
                                            float cScale = (st >= 1.68f && st <= 1.88f) ? 0.85f : 1.0f;
                                            DrawCursor(g, cx, cy, cScale);
                                        }
                                        g.ResetClip();
                                    }

                                    float toastA = EaseOutCubic((st - 1.95f) / 0.35f);
                                    if (toastA > 0.02f) {
                                        DrawPill(g, "✓ Ready for Obsidian, Notion & Print PDF", W / 2f, bottomBadgeY + (1f - toastA) * 10f,
                                            26, 44, fChip, Color.FromArgb(55, 16, 185, 129), Color.FromArgb(220, 16, 185, 129),
                                            Color.FromArgb(255, 167, 243, 208), (int)(255 * toastA));
                                    } else {
                                        DrawPill(g, "OBSIDIAN YAML  •  GFM TABLES  •  STARRED-ONLY SCOPE", W / 2f, bottomBadgeY,
                                            24, 42, fChip, Color.FromArgb(34, 56, 189, 248), Color.FromArgb(145, 56, 189, 248),
                                            Color.FromArgb(255, 186, 230, 253), a);
                                    }
                                }
                            }
                            else if (t < 24.4f) {
                                // SCENE 5: 100% Local Privacy & Zero UI Breakage (2x2 Vector Bento Grid)
                                float st = t - 20.6f;
                                float enter = EaseOutCubic(st / 0.42f);
                                int a = (int)(255 * enter);
                                float slide = (1f - enter) * 20f;

                                string pillTxt = isTikTok ? "PRIVACIDAD Y ESTABILIDAD" : "PRIVACY & RELIABILITY";
                                string headTxt = isTikTok ? "100% local en Chrome.\nNunca rompe la web." : "100% Local in Chrome. Zero UI Breakage.";
                                string subTxt = isTikTok ? "Sin servidores, sin anuncios y permisos mínimos estrictos." : "Zero servers, zero ads, and Chrome's official Side Panel API.";

                                DrawPill(g, pillTxt, W / 2f, pillY + slide, 20, 38, fPill,
                                    Color.FromArgb(46, 56, 189, 248), Color.FromArgb(190, 56, 189, 248),
                                    Color.FromArgb(255, 186, 230, 253), a);
                                DrawCenteredText(g, headTxt, fHead, Color.FromArgb(a, 248, 250, 252),
                                    new RectangleF(50, headY + slide, W - 100, isTikTok ? 142 : 66));
                                DrawCenteredText(g, subTxt, fSub, Color.FromArgb(a, 148, 163, 184),
                                    new RectangleF(70, subY + slide, W - 140, 74));

                                string[] cBadges = isTikTok
                                    ? new string[] { "CERO SERVIDORES", "API DE CHROME", "PERMISOS MÍNIMOS", "BILINGÜE" }
                                    : new string[] { "ZERO SERVERS", "OFFICIAL API", "MINIMAL PERMS", "BILINGUAL" };
                                string[] cTitles = isTikTok
                                    ? new string[] { "100% Local", "Side Panel Nativo", "Solo 3 Dominios IA", "Gratis • EN / ES" }
                                    : new string[] { "100% Local Storage", "Native Side Panel", "Strictly Scoped", "Free Forever • EN/ES" };
                                string[] cBodies = isTikTok
                                    ? new string[] {
                                        "Todo queda en chrome.storage.local.\nCero cuentas, cero telemetría.",
                                        "Alt + Shift + D al lado del chat.\nSi ChatGPT actualiza su UI, no se rompe.",
                                        "Solo ChatGPT, Gemini y Claude.\nNunca lee otras pestañas ni historial.",
                                        "Todas las funciones desbloqueadas.\nSin suscripciones ni anuncios."
                                    }
                                    : new string[] {
                                        "Folders, notes & JSON backups stay on your machine.\nZero cloud lock-in.",
                                        "Runs cleanly inside Chrome's sidePanel API (Alt+Shift+D)\n— immune to DOM redesigns.",
                                        "Only requests permissions on ChatGPT, Gemini & Claude.\nZero <all_urls>.",
                                        "Auto-detects English or Spanish in 1 click.\nZero paywalls or feature locks."
                                    };
                                Color[] cColors = new Color[] {
                                    Color.FromArgb(255, 56, 189, 248),
                                    Color.FromArgb(255, 16, 185, 129),
                                    Color.FromArgb(255, 129, 140, 248),
                                    Color.FromArgb(255, 251, 191, 36)
                                };
                                float[] cDelays = new float[] { 0.10f, 0.28f, 0.46f, 0.64f };

                                if (isTikTok) {
                                    float cw = 900f;
                                    float ch = 225f;
                                    float gap = 26f;
                                    float startY = 475f;
                                    float cx = (W - cw) / 2f;
                                    for (int i = 0; i < 4; i++) {
                                        float ce = EaseOutCubic((st - cDelays[i]) / 0.45f);
                                        DrawBentoCard(g, cx, startY + i * (ch + gap), cw, ch, cBadges[i], cTitles[i], cBodies[i],
                                            cColors[i], ce, fCardT, fCardB, fPill);
                                    }
                                } else {
                                    float cw = 670f;
                                    float ch = 285f;
                                    float gapX = 48f;
                                    float gapY = 40f;
                                    float startX = (W - (cw * 2f + gapX)) / 2f;
                                    float startY = 290f;
                                    for (int i = 0; i < 4; i++) {
                                        int col = i % 2;
                                        int row = i / 2;
                                        float ce = EaseOutCubic((st - cDelays[i]) / 0.45f);
                                        DrawBentoCard(g, startX + col * (cw + gapX), startY + row * (ch + gapY),
                                            cw, ch, cBadges[i], cTitles[i], cBodies[i], cColors[i], ce, fCardT, fCardB, fPill);
                                    }
                                }
                            }
                            else {
                                // SCENE 6: Brand Finale & Chrome Web Store CTA (24.4s..28.0s)
                                float st = t - 24.4f;
                                float enter = EaseOutCubic(st / 0.55f);
                                float pop = EaseOutBack(st / 0.65f);
                                int a = (int)(255 * enter);
                                float cy = isTikTok ? 715f : 315f;

                                // Spotlight radial halo
                                float haloR = (isTikTok ? 270f : 230f) * (0.94f + 0.06f * (float)Math.Sin(st * 4.0f));
                                using (GraphicsPath hp = new GraphicsPath()) {
                                    hp.AddEllipse(W / 2f - haloR, cy - haloR, haloR * 2f, haloR * 2f);
                                    using (PathGradientBrush hbr = new PathGradientBrush(hp)) {
                                        hbr.CenterColor = Color.FromArgb((int)(95 * enter), 56, 189, 248);
                                        hbr.SurroundColors = new Color[] { Color.FromArgb(0, 56, 189, 248) };
                                        g.FillPath(hbr, hp);
                                    }
                                }

                                // Pedestal box for ThreadDock icon128.png
                                float boxSz = 144f * Clamp01(0.4f + 0.6f * pop);
                                float bx = W / 2f - boxSz / 2f;
                                float by = cy - boxSz / 2f;
                                DrawShadowFrame(g, bx, by, boxSz, boxSz, Color.FromArgb(255, 56, 189, 248), 0.9f * enter, 30f);

                                float icoPad = 20f;
                                DrawImageWithAlpha(g, iconImg,
                                    new RectangleF(bx + icoPad, by + icoPad, boxSz - icoPad * 2f, boxSz - icoPad * 2f),
                                    new RectangleF(0, 0, iconImg.Width, iconImg.Height), enter);

                                // Wordmark
                                DrawCenteredText(g, "ThreadDock", fBrand, Color.FromArgb(a, 248, 250, 252),
                                    new RectangleF(60, cy + 108f, W - 120, 100f));

                                string tagline = isTikTok
                                    ? "Carpetas, Índice en Vivo y Exportación Markdown para IA"
                                    : "AI Chat Folders, Live TOC & Clean Markdown / PDF Export";
                                DrawCenteredText(g, tagline, fSub, Color.FromArgb(a, 148, 163, 184),
                                    new RectangleF(80, cy + 216f, W - 160, 56f));

                                // 3 AI pills row
                                float rowY = cy + 298f;
                                DrawPill(g, "ChatGPT", W / 2f - 210f, rowY, 24, 42, fChip,
                                    Color.FromArgb(40, 16, 185, 129), Color.FromArgb(180, 16, 185, 129),
                                    Color.FromArgb(255, 110, 231, 183), a);
                                DrawPill(g, "Gemini", W / 2f, rowY, 24, 42, fChip,
                                    Color.FromArgb(40, 56, 189, 248), Color.FromArgb(180, 56, 189, 248),
                                    Color.FromArgb(255, 125, 211, 252), a);
                                DrawPill(g, "Claude", W / 2f + 210f, rowY, 24, 42, fChip,
                                    Color.FromArgb(40, 245, 158, 11), Color.FromArgb(180, 245, 158, 11),
                                    Color.FromArgb(255, 253, 211, 77), a);

                                // Glowing CTA button
                                string cta = isTikTok ? "Instala GRATIS en Chrome Web Store" : "Install FREE on Chrome Web Store";
                                float ctaPulse = 0.85f + 0.15f * (float)Math.Sin(st * 6.0f);
                                DrawPill(g, cta, W / 2f, rowY + 95f, 36, 62, fCta,
                                    Color.FromArgb((int)(245 * ctaPulse), 2, 132, 199),
                                    Color.FromArgb(255, 125, 211, 252),
                                    Color.FromArgb(255, 255, 255, 255), a);

                                string subHint = isTikTok
                                    ? "Busca \"ThreadDock\"  •  100% Local  •  Cero Suscripciones"
                                    : "Search \"ThreadDock\"  •  100% Local  •  Zero Subscriptions";
                                DrawCenteredText(g, subHint, fCardB, Color.FromArgb(a, 148, 163, 184),
                                    new RectangleF(80, rowY + 158f, W - 160, 42f));
                            }

                            // Subtle top-right watermark badge & sleek bottom progress bar
                            float barW = W * Clamp01(t / totalSec);
                            using (LinearGradientBrush progBr = new LinearGradientBrush(
                                new RectangleF(0, H - 4, Math.Max(4f, barW), 4),
                                Color.FromArgb(255, 56, 189, 248),
                                Color.FromArgb(255, 129, 140, 248),
                                LinearGradientMode.Horizontal)) {
                                g.FillRectangle(progBr, 0, H - 4, barW, 4);
                            }
                        }

                        BitmapData bmpData = canvas.LockBits(
                            new Rectangle(0, 0, W, H), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
                        try {
                            Marshal.Copy(bmpData.Scan0, rawBuf, 0, rawBuf.Length);
                        } finally {
                            canvas.UnlockBits(bmpData);
                        }
                        pipe.Write(rawBuf, 0, rawBuf.Length);
                    }

                    pipe.Flush();
                    pipe.Close();
                    proc.WaitForExit();
                    if (proc.ExitCode != 0) {
                        throw new Exception("FFmpeg exited with code " + proc.ExitCode);
                    }
                }
            }
        }
    }
}
"@

Add-Type -TypeDefinition $csharpCode -ReferencedAssemblies "System.Drawing"

$repoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$threadRoot = Join-Path $repoRoot "threaddock"
$assetsDir = Join-Path $threadRoot "store_assets"
$iconPath = Join-Path $threadRoot "extension\icons\icon128.png"
$ffmpegExe = (Get-Command ffmpeg -ErrorAction Stop).Source

$outDir = Split-Path -Parent $OutputPath
if ($outDir -and -not (Test-Path $outDir)) {
    New-Item -ItemType Directory -Force $outDir | Out-Null
}

[ThreadDockPromo.Renderer]::Render($Mode, $assetsDir, $iconPath, $AudioPath, $OutputPath, $ffmpegExe)
Write-Host "Rendered promo video ($Mode): $OutputPath"
