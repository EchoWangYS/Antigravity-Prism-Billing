// Antigravity-Prism-Billing v1.2.0 — Modern High-DPI Screenshot Studio + Native File Picker
// Build: csc /target:winexe /optimize+ /r:System.Windows.Forms.dll /r:System.Drawing.dll /out:prism-snip.exe prism-snip.cs
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace PrismSnip
{
    static class Native
    {
        [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);
        [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
        [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
        [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);
        [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
        [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
        [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
        [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
        [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
        [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
        [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr hWnd);
        public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
        public static readonly IntPtr DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = new IntPtr(-4);
        public static readonly IntPtr HWND_TOPMOST = new IntPtr(-1);
        public const uint GW_OWNER = 4;
        public const uint SWP_SHOWWINDOW = 0x0040;
        public const int SW_SHOW = 5;
        public const int SW_MINIMIZE = 6;
        public const int SW_RESTORE = 9;

        public static void ForceForeground(IntPtr hWnd)
        {
            if (hWnd == IntPtr.Zero) return;
            try
            {
                IntPtr fg = GetForegroundWindow();
                uint fgThread = 0;
                uint pid = 0;
                if (fg != IntPtr.Zero) fgThread = GetWindowThreadProcessId(fg, out pid);
                uint myThread = GetCurrentThreadId();
                bool attached = false;
                if (fgThread != 0 && fgThread != myThread)
                {
                    attached = AttachThreadInput(myThread, fgThread, true);
                }
                ShowWindow(hWnd, SW_SHOW);
                BringWindowToTop(hWnd);
                SetForegroundWindow(hWnd);
                if (attached) AttachThreadInput(myThread, fgThread, false);
            }
            catch { try { SetForegroundWindow(hWnd); } catch { } }
        }

        public static void EnableDpi()
        {
            try { if (!SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2)) SetProcessDPIAware(); }
            catch { try { SetProcessDPIAware(); } catch { } }
        }

        public static HashSet<uint> GetAntigravityProcessIds()
        {
            var procIds = new HashSet<uint>();
            try
            {
                foreach (var p in Process.GetProcesses())
                {
                    try
                    {
                        string name = (p.ProcessName ?? "").ToLowerInvariant();
                        if (name == "antigravity" || name == "antigravity-cn") procIds.Add((uint)p.Id);
                    }
                    catch { }
                }
            }
            catch { }
            return procIds;
        }

        public static List<IntPtr> FindAntigravityWindows()
        {
            var list = new List<IntPtr>();
            var procIds = GetAntigravityProcessIds();
            if (procIds.Count == 0) return list;
            EnumWindows(delegate(IntPtr hWnd, IntPtr lParam)
            {
                if (!IsWindowVisible(hWnd) || IsIconic(hWnd)) return true;
                if (GetWindow(hWnd, GW_OWNER) != IntPtr.Zero) return true;
                uint pid;
                GetWindowThreadProcessId(hWnd, out pid);
                if (!procIds.Contains(pid)) return true;
                int len = GetWindowTextLength(hWnd);
                if (len <= 0) return true;
                var sb = new StringBuilder(len + 1);
                GetWindowText(hWnd, sb, sb.Capacity);
                if (string.IsNullOrWhiteSpace(sb.ToString())) return true;
                list.Add(hWnd);
                return true;
            }, IntPtr.Zero);
            return list;
        }
    }

    enum AnnotTool { None, Rect, Arrow, Pen, Mosaic, Text, Step }
    enum ShapeKind { Rect, Ellipse, Rounded, Star, Heart }
    enum MosaicStyle { Brush, Rect }
    enum ColorTab { Hsv, Honeycomb }

    class Annotation
    {
        public AnnotTool Tool;
        public ShapeKind Shape;
        public MosaicStyle MosaicMode;
        public Color Color;
        public float Width;
        public Point Start;
        public Point End;
        public List<Point> Points;
        public int StepNum;
        public string Text;
        public string FontFamily;
        public float FontSize;
        public int MosaicSize;
    }

    class ToolBtn
    {
        public string Id;
        public string Label;
        public string Tooltip;
        public Rectangle Rect;
        public bool IsPrimary;
        public bool IsDanger;
        public bool Active;
        public Color Swatch;
    }

    class HexCell
    {
        public float Cx;
        public float Cy;
        public float R;
        public Color Color;
    }

    class SnipForm : Form
    {
        private readonly Bitmap screenBmp;
        private readonly Rectangle virtualBounds;
        private readonly string outPath;
        private readonly string saveDir;
        private readonly float dpiScale;

        // Selection
        private Rectangle sel = Rectangle.Empty;
        private bool selecting = false;
        private bool moving = false;
        private int resizingHandle = -1;
        private Point dragStart;
        private Rectangle dragOrigSel;

        // Annotations & Markup Shape
        private ShapeKind curShape = ShapeKind.Rect;
        private AnnotTool curTool = AnnotTool.None;
        private MosaicStyle mosaicStyle = MosaicStyle.Brush;
        private Color curColor = Color.FromArgb(244, 63, 94);
        private int sizeLevel = 1; // 0=S, 1=M, 2=L
        private string curFontName = "Microsoft YaHei UI";
        private float curFontSize = 20f;
        private readonly string[] fontChoices = new string[] { "Microsoft YaHei UI", "SimHei", "SimSun", "KaiTi", "Consolas" };
        private readonly string[] fontLabels = new string[] { "\u5fae\u8f6f\u96c5\u9ed1", "\u9ed1\u4f53", "\u5b8b\u4f53", "\u6977\u4f53", "Consolas" };
        private readonly float[] fontSizes = new float[] { 15f, 20f, 28f, 38f };

        private readonly Color[] quickColors = new Color[]
        {
            Color.FromArgb(244, 63, 94),
            Color.FromArgb(59, 130, 246),
            Color.FromArgb(245, 158, 11),
            Color.FromArgb(16, 185, 129),
            Color.FromArgb(168, 85, 247),
            Color.FromArgb(248, 250, 252),
            Color.FromArgb(24, 24, 27)
        };

        private readonly List<Annotation> annots = new List<Annotation>();
        private Annotation drawingAnnot = null;
        private int stepCounter = 1;

        // Cached pixelized bitmaps for fast 120fps Mosaic Brush & Rect
        private readonly Dictionary<int, Bitmap> mosaicCache = new Dictionary<int, Bitmap>();

        // Inline Text Box
        private TextBox textEditor = null;
        private Point textAnchor = Point.Empty;

        // Toolbar & Sub-bar & Color Popover layout
        private Rectangle mainBarRect = Rectangle.Empty;
        private Rectangle subBarRect = Rectangle.Empty;
        private Rectangle colorPopRect = Rectangle.Empty;
        private readonly List<ToolBtn> mainBtns = new List<ToolBtn>();
        private readonly List<ToolBtn> subBtns = new List<ToolBtn>();
        private string hoverBtnId = null;

        // Advanced Color Picker state
        private bool colorPopOpen = false;
        private ColorTab colorTab = ColorTab.Hsv;
        private float hsvH = 350f;
        private float hsvS = 0.74f;
        private float hsvV = 0.96f;
        private Rectangle hsvSvRect = Rectangle.Empty;
        private Rectangle hsvHueRect = Rectangle.Empty;
        private Rectangle tabHsvRect = Rectangle.Empty;
        private Rectangle tabHexRect = Rectangle.Empty;
        private bool draggingSv = false;
        private bool draggingHue = false;
        private readonly List<HexCell> hexCells = new List<HexCell>();
        private int hoverHexIdx = -1;

        public string ResultAction = "cancel";
        public string SavedFilePath = "";
        public int ResultWidth = 0;
        public int ResultHeight = 0;
        private DateTime shownAtUtc = DateTime.MaxValue;
        private bool inSaveDialog = false;

        protected override CreateParams CreateParams
        {
            get
            {
                var cp = base.CreateParams;
                cp.ExStyle |= 0x00000008; // WS_EX_TOPMOST
                return cp;
            }
        }

        public SnipForm(Bitmap bmp, Rectangle bounds, string outFile, string defaultSaveDir)
        {
            screenBmp = bmp;
            virtualBounds = bounds;
            outPath = outFile;
            saveDir = defaultSaveDir;

            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.Manual;
            AutoScaleMode = AutoScaleMode.None;
            Bounds = bounds;
            TopMost = true;
            ShowInTaskbar = false;
            DoubleBuffered = true;
            KeyPreview = true;
            Cursor = Cursors.Cross;

            using (var g = CreateGraphics()) { dpiScale = Math.Max(1.0f, g.DpiX / 96.0f); }
            RgbToHsv(curColor, out hsvH, out hsvS, out hsvV);
        }

        private int S(float px) { return (int)Math.Round(px * dpiScale); }

        protected override void OnShown(EventArgs e)
        {
            base.OnShown(e);
            shownAtUtc = DateTime.UtcNow;
            try
            {
                Bounds = virtualBounds;
                Native.SetWindowPos(Handle, Native.HWND_TOPMOST, virtualBounds.Left, virtualBounds.Top, virtualBounds.Width, virtualBounds.Height, Native.SWP_SHOWWINDOW);
                Native.ForceForeground(Handle);
                Activate();
                Focus();
                Invalidate();
            }
            catch { }
        }

        protected override void OnDeactivate(EventArgs e)
        {
            base.OnDeactivate(e);
            if (!inSaveDialog && textEditor == null && shownAtUtc != DateTime.MaxValue && (DateTime.UtcNow - shownAtUtc).TotalMilliseconds > 800)
            {
                ResultAction = "cancel";
                Close();
            }
        }

        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            foreach (var kv in mosaicCache) { try { kv.Value.Dispose(); } catch { } }
            mosaicCache.Clear();
            base.OnFormClosed(e);
        }

        private Bitmap GetMosaicBitmap(int blockSize)
        {
            Bitmap cached;
            if (mosaicCache.TryGetValue(blockSize, out cached)) return cached;
            int bs = Math.Max(4, blockSize);
            int sw = Math.Max(1, screenBmp.Width / bs);
            int sh = Math.Max(1, screenBmp.Height / bs);
            var small = new Bitmap(sw, sh, PixelFormat.Format32bppArgb);
            using (var gs = Graphics.FromImage(small))
            {
                gs.InterpolationMode = InterpolationMode.Bilinear;
                gs.DrawImage(screenBmp, new Rectangle(0, 0, sw, sh), new Rectangle(0, 0, screenBmp.Width, screenBmp.Height), GraphicsUnit.Pixel);
            }
            var full = new Bitmap(screenBmp.Width, screenBmp.Height, PixelFormat.Format32bppArgb);
            using (var gf = Graphics.FromImage(full))
            {
                gf.InterpolationMode = InterpolationMode.NearestNeighbor;
                gf.PixelOffsetMode = PixelOffsetMode.Half;
                gf.DrawImage(small, new Rectangle(0, 0, screenBmp.Width, screenBmp.Height), new Rectangle(0, 0, sw, sh), GraphicsUnit.Pixel);
            }
            small.Dispose();
            mosaicCache[blockSize] = full;
            return full;
        }

        private float GetStrokeWidth()
        {
            float baseW = sizeLevel == 0 ? 2.2f : (sizeLevel == 1 ? 3.8f : 6.2f);
            return baseW * dpiScale;
        }

        private float GetMosaicBrushWidth()
        {
            float baseW = sizeLevel == 0 ? 16f : (sizeLevel == 1 ? 26f : 40f);
            return baseW * dpiScale;
        }

        private int GetMosaicBlockSize()
        {
            return S(sizeLevel == 0 ? 8f : (sizeLevel == 1 ? 12f : 17f));
        }

        private static GraphicsPath CreateRoundedRect(Rectangle r, float radius)
        {
            float d = Math.Min(radius * 2f, Math.Min(r.Width, r.Height));
            var path = new GraphicsPath();
            if (d <= 0.5f) { path.AddRectangle(r); return path; }
            path.AddArc(r.X, r.Y, d, d, 180, 90);
            path.AddArc(r.Right - d, r.Y, d, d, 270, 90);
            path.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
            path.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
            path.CloseFigure();
            return path;
        }

        private static GraphicsPath CreateShapePath(Rectangle r, ShapeKind shape)
        {
            if (r.Width < 2 || r.Height < 2)
            {
                var p0 = new GraphicsPath();
                p0.AddRectangle(r);
                return p0;
            }
            if (shape == ShapeKind.Rounded)
                return CreateRoundedRect(r, Math.Max(6f, Math.Min(r.Width, r.Height) * 0.20f));
            var path = new GraphicsPath();
            if (shape == ShapeKind.Ellipse)
            {
                path.AddEllipse(r);
                return path;
            }
            if (shape == ShapeKind.Star)
            {
                float cx = r.X + r.Width * 0.5f;
                float cy = r.Y + r.Height * 0.52f;
                float rx = r.Width * 0.5f;
                float ry = r.Height * 0.5f;
                var pts = new PointF[10];
                for (int i = 0; i < 10; i++)
                {
                    double ang = -Math.PI / 2.0 + i * Math.PI / 5.0;
                    float mult = (i % 2 == 0) ? 1.0f : 0.40f;
                    pts[i] = new PointF(cx + (float)Math.Cos(ang) * rx * mult, cy + (float)Math.Sin(ang) * ry * mult);
                }
                path.AddPolygon(pts);
                return path;
            }
            if (shape == ShapeKind.Heart)
            {
                float x = r.X, y = r.Y, w = r.Width, h = r.Height;
                float topDipY = y + h * 0.28f;
                float botY = y + h * 0.96f;
                path.StartFigure();
                path.AddBezier(
                    new PointF(x + w * 0.50f, topDipY),
                    new PointF(x + w * 0.46f, y + h * 0.02f),
                    new PointF(x + w * 0.02f, y + h * 0.02f),
                    new PointF(x + w * 0.02f, y + h * 0.36f));
                path.AddBezier(
                    new PointF(x + w * 0.02f, y + h * 0.36f),
                    new PointF(x + w * 0.02f, y + h * 0.64f),
                    new PointF(x + w * 0.32f, y + h * 0.80f),
                    new PointF(x + w * 0.50f, botY));
                path.AddBezier(
                    new PointF(x + w * 0.50f, botY),
                    new PointF(x + w * 0.68f, y + h * 0.80f),
                    new PointF(x + w * 0.98f, y + h * 0.64f),
                    new PointF(x + w * 0.98f, y + h * 0.36f));
                path.AddBezier(
                    new PointF(x + w * 0.98f, y + h * 0.36f),
                    new PointF(x + w * 0.98f, y + h * 0.02f),
                    new PointF(x + w * 0.54f, y + h * 0.02f),
                    new PointF(x + w * 0.50f, topDipY));
                path.CloseFigure();
                return path;
            }
            path.AddRectangle(r);
            return path;
        }

        private static void FillRoundedRect(Graphics g, Brush b, Rectangle r, float radius)
        {
            using (var p = CreateRoundedRect(r, radius)) g.FillPath(b, p);
        }

        private static void DrawRoundedRect(Graphics g, Pen pen, Rectangle r, float radius)
        {
            using (var p = CreateRoundedRect(r, radius)) g.DrawPath(pen, p);
        }

        private static void DrawSoftShadow(Graphics g, Rectangle r, float radius, int spread)
        {
            for (int i = spread; i >= 1; i--)
            {
                int alpha = Math.Max(4, (int)(32f * (1f - (float)i / (spread + 1f))));
                var sr = new Rectangle(r.X - i, r.Y - i / 2 + i, r.Width + i * 2, r.Height + i * 2);
                using (var sb = new SolidBrush(Color.FromArgb(alpha, 8, 12, 22)))
                    FillRoundedRect(g, sb, sr, radius + i * 0.5f);
            }
        }

        private static Color HsvToRgb(float h, float s, float v)
        {
            h = ((h % 360f) + 360f) % 360f;
            float c = v * s;
            float x = c * (1f - Math.Abs((h / 60f) % 2f - 1f));
            float m = v - c;
            float r = 0, g = 0, b = 0;
            if (h < 60) { r = c; g = x; b = 0; }
            else if (h < 120) { r = x; g = c; b = 0; }
            else if (h < 180) { r = 0; g = c; b = x; }
            else if (h < 240) { r = 0; g = x; b = c; }
            else if (h < 300) { r = x; g = 0; b = c; }
            else { r = c; g = 0; b = x; }
            return Color.FromArgb(
                Math.Max(0, Math.Min(255, (int)Math.Round((r + m) * 255f))),
                Math.Max(0, Math.Min(255, (int)Math.Round((g + m) * 255f))),
                Math.Max(0, Math.Min(255, (int)Math.Round((b + m) * 255f))));
        }

        private static void RgbToHsv(Color c, out float h, out float s, out float v)
        {
            float r = c.R / 255f, g = c.G / 255f, b = c.B / 255f;
            float max = Math.Max(r, Math.Max(g, b));
            float min = Math.Min(r, Math.Min(g, b));
            float d = max - min;
            v = max;
            s = max <= 0.0001f ? 0f : d / max;
            if (d <= 0.0001f) h = 0f;
            else if (max == r) h = 60f * (((g - b) / d) % 6f);
            else if (max == g) h = 60f * (((b - r) / d) + 2f);
            else h = 60f * (((r - g) / d) + 4f);
            if (h < 0f) h += 360f;
        }

        private Rectangle[] GetHandles()
        {
            int hs = S(8);
            int half = hs / 2;
            int x1 = sel.Left, x2 = sel.Left + sel.Width / 2, x3 = sel.Right;
            int y1 = sel.Top, y2 = sel.Top + sel.Height / 2, y3 = sel.Bottom;
            return new Rectangle[]
            {
                new Rectangle(x1 - half, y1 - half, hs, hs),
                new Rectangle(x2 - half, y1 - half, hs, hs),
                new Rectangle(x3 - half, y1 - half, hs, hs),
                new Rectangle(x3 - half, y2 - half, hs, hs),
                new Rectangle(x3 - half, y3 - half, hs, hs),
                new Rectangle(x2 - half, y3 - half, hs, hs),
                new Rectangle(x1 - half, y3 - half, hs, hs),
                new Rectangle(x1 - half, y2 - half, hs, hs)
            };
        }

        private int HitHandle(Point p)
        {
            if (sel.Width < 10 || sel.Height < 10) return -1;
            var hs = GetHandles();
            for (int i = 0; i < hs.Length; i++)
            {
                var r = hs[i]; r.Inflate(S(5), S(5));
                if (r.Contains(p)) return i;
            }
            return -1;
        }

        private void CommitTextEditor()
        {
            if (textEditor == null) return;
            string txt = (textEditor.Text ?? "").Trim();
            var anchor = textAnchor;
            var tb = textEditor;
            textEditor = null;
            Controls.Remove(tb);
            tb.Dispose();
            if (txt.Length > 0)
            {
                annots.Add(new Annotation
                {
                    Tool = AnnotTool.Text,
                    Color = curColor,
                    Start = anchor,
                    Text = txt,
                    FontFamily = curFontName,
                    FontSize = curFontSize
                });
            }
            Focus();
            Invalidate();
        }

        private void OpenTextEditorAt(Point p)
        {
            CommitTextEditor();
            textAnchor = p;
            var tb = new TextBox();
            tb.Multiline = true;
            tb.AcceptsReturn = false;
            tb.BorderStyle = BorderStyle.FixedSingle;
            tb.BackColor = Color.FromArgb(24, 27, 36);
            tb.ForeColor = curColor;
            tb.Font = new Font(curFontName, curFontSize, FontStyle.Bold, GraphicsUnit.Pixel);
            int w = Math.Max(S(140), Math.Min(S(320), sel.Right - p.X - S(6)));
            int h = Math.Max(S(34), (int)(curFontSize * 1.9f));
            int tx = Math.Max(sel.Left + S(4), Math.Min(p.X, sel.Right - w - S(4)));
            int ty = Math.Max(sel.Top + S(4), Math.Min(p.Y - h / 3, sel.Bottom - h - S(4)));
            tb.Location = new Point(tx, ty);
            tb.Size = new Size(w, h);
            tb.KeyDown += delegate(object s, KeyEventArgs ke)
            {
                if (ke.KeyCode == Keys.Escape)
                {
                    ke.SuppressKeyPress = true;
                    textEditor.Text = "";
                    CommitTextEditor();
                }
                else if (ke.KeyCode == Keys.Enter && !ke.Shift)
                {
                    ke.SuppressKeyPress = true;
                    CommitTextEditor();
                }
            };
            textEditor = tb;
            Controls.Add(tb);
            tb.Focus();
        }

        private void ComputeLayout()
        {
            mainBtns.Clear();
            subBtns.Clear();
            mainBarRect = Rectangle.Empty;
            subBarRect = Rectangle.Empty;
            colorPopRect = Rectangle.Empty;
            if (sel.Width < 12 || sel.Height < 12 || selecting) return;

            int pad = S(6);
            int gap = S(4);
            int btnH = S(32);
            int iconW = S(32);
            int sepW = S(10);

            var items = new List<ToolBtn>();
            items.Add(new ToolBtn { Id = "t_rect", Tooltip = "\u5f62\u72b6\u6807\u8bb0 (\u77e9\u5f62/\u5706\u5f62/\u4e94\u89d2\u661f/\u5fc3\u5f62)", Active = curTool == AnnotTool.Rect });
            items.Add(new ToolBtn { Id = "t_arrow", Tooltip = "\u7bad\u5934", Active = curTool == AnnotTool.Arrow });
            items.Add(new ToolBtn { Id = "t_pen", Tooltip = "\u753b\u7b14", Active = curTool == AnnotTool.Pen });
            items.Add(new ToolBtn { Id = "t_mosaic", Tooltip = "\u9a6c\u8d5b\u514b", Active = curTool == AnnotTool.Mosaic });
            items.Add(new ToolBtn { Id = "t_text", Tooltip = "\u6587\u5b57", Active = curTool == AnnotTool.Text });
            items.Add(new ToolBtn { Id = "t_step", Tooltip = "\u5e8f\u53f7", Active = curTool == AnnotTool.Step });
            items.Add(new ToolBtn { Id = "sep1" });
            items.Add(new ToolBtn { Id = "color_pop", Tooltip = "\u989c\u8272", Active = colorPopOpen, Swatch = curColor });
            items.Add(new ToolBtn { Id = "undo", Tooltip = "\u64a4\u9500 (Ctrl+Z)" });
            items.Add(new ToolBtn { Id = "sep2" });
            items.Add(new ToolBtn { Id = "save", Label = "\u4fdd\u5b58" });
            items.Add(new ToolBtn { Id = "copy", Label = "\u590d\u5236" });
            items.Add(new ToolBtn { Id = "cancel", Tooltip = "\u53d6\u6d88 (Esc)", IsDanger = true });
            items.Add(new ToolBtn { Id = "insert", Label = "\u63d2\u5165\u5bf9\u8bdd", IsPrimary = true });

            int totalW = pad * 2;
            using (var fn = new Font("Microsoft YaHei UI", 12.5f * dpiScale, FontStyle.Regular, GraphicsUnit.Pixel))
            using (var fnB = new Font("Microsoft YaHei UI", 12.5f * dpiScale, FontStyle.Bold, GraphicsUnit.Pixel))
            {
                for (int i = 0; i < items.Count; i++)
                {
                    var it = items[i];
                    int w = iconW;
                    if (it.Id.StartsWith("sep")) w = sepW;
                    else if (!string.IsNullOrEmpty(it.Label))
                    {
                        var sz = TextRenderer.MeasureText(it.Label, it.IsPrimary ? fnB : fn, Size.Empty, TextFormatFlags.NoPadding);
                        w = sz.Width + S(it.IsPrimary ? 24 : 18);
                    }
                    it.Rect = new Rectangle(totalW - pad, pad, w, btnH);
                    totalW += w + (i < items.Count - 1 ? gap : 0);
                }
            }
            int barH = btnH + pad * 2;
            bool placeBelow = (sel.Bottom + S(10) + barH + (NeedsSubBar() ? S(46) : 0) <= Height - S(8));
            int bx = Math.Max(S(10), Math.Min(sel.Right - totalW, Width - totalW - S(10)));
            int by = placeBelow ? (sel.Bottom + S(10)) : (sel.Top - barH - S(10));
            if (by < S(8)) by = Math.Max(S(8), sel.Bottom - barH - S(10));
            mainBarRect = new Rectangle(bx, by, totalW, barH);
            foreach (var it in items)
            {
                it.Rect = new Rectangle(bx + it.Rect.X, by + it.Rect.Y, it.Rect.Width, it.Rect.Height);
                mainBtns.Add(it);
            }

            // Contextual Sub-Capsule
            if (NeedsSubBar())
            {
                var subs = new List<ToolBtn>();
                if (curTool == AnnotTool.Rect)
                {
                    subs.Add(new ToolBtn { Id = "sh_rect", Label = "\u77e9\u5f62", Active = curShape == ShapeKind.Rect });
                    subs.Add(new ToolBtn { Id = "sh_ellipse", Label = "\u5706\u5f62", Active = curShape == ShapeKind.Ellipse });
                    subs.Add(new ToolBtn { Id = "sh_round", Label = "\u5706\u89d2", Active = curShape == ShapeKind.Rounded });
                    subs.Add(new ToolBtn { Id = "sh_star", Label = "\u4e94\u89d2\u661f", Active = curShape == ShapeKind.Star });
                    subs.Add(new ToolBtn { Id = "sh_heart", Label = "\u5fc3\u5f62", Active = curShape == ShapeKind.Heart });
                    subs.Add(new ToolBtn { Id = "sep_sh1" });
                    subs.Add(new ToolBtn { Id = "sz_0", Tooltip = "\u7ec6", Active = sizeLevel == 0 });
                    subs.Add(new ToolBtn { Id = "sz_1", Tooltip = "\u4e2d", Active = sizeLevel == 1 });
                    subs.Add(new ToolBtn { Id = "sz_2", Tooltip = "\u7c97", Active = sizeLevel == 2 });
                    subs.Add(new ToolBtn { Id = "sep_sh2" });
                    for (int ci = 0; ci < quickColors.Length; ci++)
                        subs.Add(new ToolBtn { Id = "qc_" + ci, Swatch = quickColors[ci], Active = curColor.ToArgb() == quickColors[ci].ToArgb() });
                    subs.Add(new ToolBtn { Id = "more_col", Tooltip = "\u81ea\u5b9a\u4e49\u8c03\u8272\u677f", Active = colorPopOpen });
                }
                else if (curTool == AnnotTool.Mosaic)
                {
                    subs.Add(new ToolBtn { Id = "m_brush", Label = "\u753b\u7b14\u6d82\u62b9", Active = mosaicStyle == MosaicStyle.Brush });
                    subs.Add(new ToolBtn { Id = "m_rect", Label = "\u77e9\u5f62\u6253\u7801", Active = mosaicStyle == MosaicStyle.Rect });
                    subs.Add(new ToolBtn { Id = "sep_m" });
                    subs.Add(new ToolBtn { Id = "sz_0", Tooltip = "\u7ec6", Active = sizeLevel == 0 });
                    subs.Add(new ToolBtn { Id = "sz_1", Tooltip = "\u4e2d", Active = sizeLevel == 1 });
                    subs.Add(new ToolBtn { Id = "sz_2", Tooltip = "\u7c97", Active = sizeLevel == 2 });
                }
                else if (curTool == AnnotTool.Text)
                {
                    for (int fi = 0; fi < fontChoices.Length; fi++)
                        subs.Add(new ToolBtn { Id = "f_" + fi, Label = fontLabels[fi], Active = curFontName == fontChoices[fi] });
                    subs.Add(new ToolBtn { Id = "sep_t1" });
                    for (int si = 0; si < fontSizes.Length; si++)
                        subs.Add(new ToolBtn { Id = "fs_" + si, Label = ((int)fontSizes[si]).ToString(), Active = Math.Abs(curFontSize - fontSizes[si]) < 0.5f });
                    subs.Add(new ToolBtn { Id = "sep_t2" });
                    for (int ci = 0; ci < quickColors.Length; ci++)
                        subs.Add(new ToolBtn { Id = "qc_" + ci, Swatch = quickColors[ci], Active = curColor.ToArgb() == quickColors[ci].ToArgb() });
                    subs.Add(new ToolBtn { Id = "more_col", Tooltip = "\u81ea\u5b9a\u4e49\u8c03\u8272\u677f", Active = colorPopOpen });
                }
                else
                {
                    subs.Add(new ToolBtn { Id = "sz_0", Tooltip = "\u7ec6", Active = sizeLevel == 0 });
                    subs.Add(new ToolBtn { Id = "sz_1", Tooltip = "\u4e2d", Active = sizeLevel == 1 });
                    subs.Add(new ToolBtn { Id = "sz_2", Tooltip = "\u7c97", Active = sizeLevel == 2 });
                    subs.Add(new ToolBtn { Id = "sep_c" });
                    for (int ci = 0; ci < quickColors.Length; ci++)
                        subs.Add(new ToolBtn { Id = "qc_" + ci, Swatch = quickColors[ci], Active = curColor.ToArgb() == quickColors[ci].ToArgb() });
                    subs.Add(new ToolBtn { Id = "more_col", Tooltip = "\u81ea\u5b9a\u4e49\u8c03\u8272\u677f", Active = colorPopOpen });
                }

                int sPad = S(6);
                int sGap = S(4);
                int sBtnH = S(26);
                int sW = sPad * 2;
                using (var fnS = new Font("Microsoft YaHei UI", 11.5f * dpiScale, FontStyle.Regular, GraphicsUnit.Pixel))
                {
                    for (int i = 0; i < subs.Count; i++)
                    {
                        var sb = subs[i];
                        int w = S(24);
                        if (sb.Id.StartsWith("sep")) w = S(8);
                        else if (!string.IsNullOrEmpty(sb.Label))
                        {
                            var sz = TextRenderer.MeasureText(sb.Label, fnS, Size.Empty, TextFormatFlags.NoPadding);
                            w = sz.Width + S(14);
                        }
                        sb.Rect = new Rectangle(sW - sPad, sPad, w, sBtnH);
                        sW += w + (i < subs.Count - 1 ? sGap : 0);
                    }
                }
                int sH = sBtnH + sPad * 2;
                int sx = Math.Max(S(10), Math.Min(mainBarRect.Left, Width - sW - S(10)));
                int sy = placeBelow ? (mainBarRect.Bottom + S(6)) : (mainBarRect.Top - sH - S(6));
                if (sy + sH > Height - S(8)) sy = mainBarRect.Top - sH - S(6);
                if (sy < S(8)) sy = mainBarRect.Bottom + S(6);
                subBarRect = new Rectangle(sx, sy, sW, sH);
                foreach (var sb in subs)
                {
                    sb.Rect = new Rectangle(sx + sb.Rect.X, sy + sb.Rect.Y, sb.Rect.Width, sb.Rect.Height);
                    subBtns.Add(sb);
                }
            }

            // Advanced Color Picker Popover (HSV + Honeycomb)
            if (colorPopOpen)
            {
                int pw = S(246);
                int ph = S(238);
                Rectangle anchorBar = subBarRect.IsEmpty ? mainBarRect : subBarRect;
                int px = Math.Max(S(10), Math.Min(anchorBar.Left + S(40), Width - pw - S(10)));
                int py = (anchorBar.Bottom + S(8) + ph <= Height - S(8)) ? (anchorBar.Bottom + S(8)) : (Math.Max(S(8), mainBarRect.Top - ph - S(8)));
                colorPopRect = new Rectangle(px, py, pw, ph);
                tabHsvRect = new Rectangle(px + S(10), py + S(10), S(110), S(26));
                tabHexRect = new Rectangle(px + S(126), py + S(10), S(110), S(26));
                hsvSvRect = new Rectangle(px + S(12), py + S(46), pw - S(24), S(132));
                hsvHueRect = new Rectangle(px + S(12), py + S(188), pw - S(24), S(16));
                BuildHoneycomb(new Rectangle(px + S(12), py + S(44), pw - S(24), S(162)));
            }
        }

        private bool NeedsSubBar()
        {
            return curTool != AnnotTool.None;
        }

        private void BuildHoneycomb(Rectangle area)
        {
            hexCells.Clear();
            float r = S(9.2f);
            float dx = r * 2.08f;
            float dy = r * 1.82f;
            float cx0 = area.Left + area.Width * 0.5f;
            float cy0 = area.Top + area.Height * 0.5f - S(2);
            int rings = 4;
            for (int q = -rings; q <= rings; q++)
            {
                int r1 = Math.Max(-rings, -q - rings);
                int r2 = Math.Min(rings, -q + rings);
                for (int rr = r1; rr <= r2; rr++)
                {
                    float x = cx0 + dx * (q + rr * 0.5f);
                    float y = cy0 + dy * rr;
                    float dist = (float)Math.Sqrt((x - cx0) * (x - cx0) + (y - cy0) * (y - cy0));
                    float maxDist = rings * dx;
                    Color col;
                    if (q == 0 && rr == 0) col = Color.White;
                    else
                    {
                        float angle = (float)(Math.Atan2(y - cy0, x - cx0) * 180.0 / Math.PI);
                        if (angle < 0) angle += 360f;
                        float frac = Math.Min(1f, dist / maxDist);
                        float sat = Math.Min(1f, 0.25f + frac * 0.85f);
                        float val = frac > 0.78f ? (1f - (frac - 0.78f) * 0.9f) : 1f;
                        col = HsvToRgb(angle, sat, Math.Max(0.45f, val));
                    }
                    hexCells.Add(new HexCell { Cx = x, Cy = y, R = r, Color = col });
                }
            }
            // Add bottom grayscale row
            int grayCount = 7;
            float gr = S(7.5f);
            float gSpan = area.Width - S(30);
            for (int i = 0; i < grayCount; i++)
            {
                int v = (int)Math.Round(255.0 * i / (grayCount - 1));
                float gx = area.Left + S(15) + gSpan * i / (grayCount - 1);
                float gy = area.Bottom - S(6);
                hexCells.Add(new HexCell { Cx = gx, Cy = gy, R = gr, Color = Color.FromArgb(v, v, v) });
            }
        }

        private void DrawVectorIcon(Graphics g, string id, Rectangle r, Color fg, bool active)
        {
            float cx = r.Left + r.Width * 0.5f;
            float cy = r.Top + r.Height * 0.5f;
            float u = S(1);
            using (var pen = new Pen(fg, 1.7f * u))
            {
                pen.StartCap = LineCap.Round;
                pen.EndCap = LineCap.Round;
                pen.LineJoin = LineJoin.Round;
                if (id == "t_rect")
                {
                    var rr = curShape == ShapeKind.Rect
                        ? new Rectangle((int)(cx - 7 * u), (int)(cy - 5.5f * u), (int)(14 * u), (int)(11 * u))
                        : new Rectangle((int)(cx - 7 * u), (int)(cy - 7 * u), (int)(14 * u), (int)(14 * u));
                    using (var sp = CreateShapePath(rr, curShape)) g.DrawPath(pen, sp);
                }
                else if (id == "t_arrow")
                {
                    g.DrawLine(pen, cx - 6 * u, cy + 5.5f * u, cx + 6 * u, cy - 5.5f * u);
                    g.DrawLine(pen, cx + 6 * u, cy - 5.5f * u, cx + 0.5f * u, cy - 5.5f * u);
                    g.DrawLine(pen, cx + 6 * u, cy - 5.5f * u, cx + 6 * u, cy);
                }
                else if (id == "t_pen")
                {
                    var pts = new PointF[]
                    {
                        new PointF(cx - 6.5f * u, cy + 5.5f * u),
                        new PointF(cx - 2.5f * u, cy - 2.5f * u),
                        new PointF(cx + 2.5f * u, cy + 2.5f * u),
                        new PointF(cx + 6.5f * u, cy - 5.5f * u)
                    };
                    g.DrawBezier(pen, pts[0], pts[1], pts[2], pts[3]);
                }
                else if (id == "t_mosaic")
                {
                    int cell = (int)Math.Max(2, Math.Round(4.2f * u));
                    int ox = (int)(cx - cell * 1.5f);
                    int oy = (int)(cy - cell * 1.5f);
                    using (var b1 = new SolidBrush(fg))
                    using (var b2 = new SolidBrush(Color.FromArgb(110, fg)))
                    {
                        for (int gy = 0; gy < 3; gy++)
                            for (int gx = 0; gx < 3; gx++)
                                g.FillRectangle(((gx + gy) % 2 == 0) ? b1 : b2, ox + gx * cell, oy + gy * cell, cell - 1, cell - 1);
                    }
                }
                else if (id == "t_text")
                {
                    using (var fn = new Font("Segoe UI", 14.5f * u, FontStyle.Bold, GraphicsUnit.Pixel))
                    using (var br = new SolidBrush(fg))
                    {
                        var sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center };
                        g.DrawString("T", fn, br, new RectangleF(r.X, r.Y, r.Width, r.Height), sf);
                    }
                }
                else if (id == "t_step")
                {
                    float rad = 6.8f * u;
                    g.DrawEllipse(pen, cx - rad, cy - rad, rad * 2, rad * 2);
                    using (var fn = new Font("Segoe UI", 9.5f * u, FontStyle.Bold, GraphicsUnit.Pixel))
                    using (var br = new SolidBrush(fg))
                    {
                        var sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center };
                        g.DrawString("1", fn, br, new RectangleF(r.X, r.Y + 0.5f * u, r.Width, r.Height), sf);
                    }
                }
                else if (id == "undo")
                {
                    g.DrawArc(pen, cx - 5.5f * u, cy - 4.5f * u, 11 * u, 9.5f * u, -145, 225);
                    g.DrawLine(pen, cx - 5.5f * u, cy - 2.5f * u, cx - 5.5f * u, cy - 6.2f * u);
                    g.DrawLine(pen, cx - 5.5f * u, cy - 2.5f * u, cx - 1.5f * u, cy - 2.5f * u);
                }
                else if (id == "cancel")
                {
                    g.DrawLine(pen, cx - 4.8f * u, cy - 4.8f * u, cx + 4.8f * u, cy + 4.8f * u);
                    g.DrawLine(pen, cx + 4.8f * u, cy - 4.8f * u, cx - 4.8f * u, cy + 4.8f * u);
                }
                else if (id == "color_pop" || id == "more_col")
                {
                    float rad = 7.2f * u;
                    for (int a = 0; a < 12; a++)
                    {
                        using (var p2 = new Pen(HsvToRgb(a * 30f, 0.9f, 1f), 2.3f * u))
                            g.DrawArc(p2, cx - rad, cy - rad, rad * 2, rad * 2, a * 30f, 32f);
                    }
                    if (id == "color_pop")
                    {
                        using (var sb = new SolidBrush(curColor))
                            g.FillEllipse(sb, cx - 4.2f * u, cy - 4.2f * u, 8.4f * u, 8.4f * u);
                    }
                }
                else if (id.StartsWith("sz_"))
                {
                    int lv = int.Parse(id.Substring(3));
                    float rad = (lv == 0 ? 2.6f : (lv == 1 ? 4.2f : 6.0f)) * u;
                    using (var sb = new SolidBrush(active ? Color.FromArgb(96, 165, 250) : fg))
                        g.FillEllipse(sb, cx - rad, cy - rad, rad * 2, rad * 2);
                }
            }
        }

        private void DrawAnnotation(Graphics g, Annotation a, Point offset)
        {
            if (a == null) return;
            if (a.Tool == AnnotTool.Mosaic)
            {
                var mbmp = GetMosaicBitmap(a.MosaicSize > 0 ? a.MosaicSize : GetMosaicBlockSize());
                if (a.MosaicMode == MosaicStyle.Rect)
                {
                    int x1 = Math.Min(a.Start.X, a.End.X);
                    int y1 = Math.Min(a.Start.Y, a.End.Y);
                    int w = Math.Abs(a.End.X - a.Start.X);
                    int h = Math.Abs(a.End.Y - a.Start.Y);
                    if (w > 2 && h > 2)
                    {
                        var srcR = new Rectangle(x1, y1, w, h);
                        srcR.Intersect(new Rectangle(0, 0, screenBmp.Width, screenBmp.Height));
                        if (srcR.Width > 0 && srcR.Height > 0)
                        {
                            var dstR = new Rectangle(srcR.X - offset.X, srcR.Y - offset.Y, srcR.Width, srcR.Height);
                            g.DrawImage(mbmp, dstR, srcR, GraphicsUnit.Pixel);
                        }
                    }
                }
                else if (a.Points != null && a.Points.Count > 0)
                {
                    using (var tb = new TextureBrush(mbmp))
                    {
                        tb.TranslateTransform(-offset.X, -offset.Y);
                        if (a.Points.Count == 1)
                        {
                            float r = a.Width * 0.5f;
                            g.FillEllipse(tb, a.Points[0].X - offset.X - r, a.Points[0].Y - offset.Y - r, a.Width, a.Width);
                        }
                        else
                        {
                            using (var pen = new Pen(tb, a.Width))
                            {
                                pen.StartCap = LineCap.Round;
                                pen.EndCap = LineCap.Round;
                                pen.LineJoin = LineJoin.Round;
                                var pts = new PointF[a.Points.Count];
                                for (int i = 0; i < a.Points.Count; i++)
                                    pts[i] = new PointF(a.Points[i].X - offset.X, a.Points[i].Y - offset.Y);
                                g.DrawLines(pen, pts);
                            }
                        }
                    }
                }
                return;
            }

            if (a.Tool == AnnotTool.Text && !string.IsNullOrEmpty(a.Text))
            {
                using (var fn = new Font(a.FontFamily ?? curFontName, Math.Max(12f, a.FontSize), FontStyle.Bold, GraphicsUnit.Pixel))
                {
                    float tx = a.Start.X - offset.X;
                    float ty = a.Start.Y - offset.Y;
                    using (var sh = new SolidBrush(Color.FromArgb(145, 0, 0, 0)))
                        g.DrawString(a.Text, fn, sh, tx + S(1), ty + S(1));
                    using (var br = new SolidBrush(a.Color))
                        g.DrawString(a.Text, fn, br, tx, ty);
                }
                return;
            }

            if (a.Tool == AnnotTool.Rect)
            {
                int x1 = Math.Min(a.Start.X, a.End.X) - offset.X;
                int y1 = Math.Min(a.Start.Y, a.End.Y) - offset.Y;
                int w = Math.Abs(a.End.X - a.Start.X);
                int h = Math.Abs(a.End.Y - a.Start.Y);
                if (w > 2 && h > 2)
                {
                    using (var pen = new Pen(a.Color, a.Width))
                    using (var sp = CreateShapePath(new Rectangle(x1, y1, w, h), a.Shape))
                    {
                        pen.LineJoin = LineJoin.Round;
                        g.DrawPath(pen, sp);
                    }
                }
            }
            else if (a.Tool == AnnotTool.Arrow)
            {
                float x1 = a.Start.X - offset.X, y1 = a.Start.Y - offset.Y;
                float x2 = a.End.X - offset.X, y2 = a.End.Y - offset.Y;
                float dx = x2 - x1, dy = y2 - y1;
                float len = (float)Math.Sqrt(dx * dx + dy * dy);
                if (len < 4) return;
                float ang = (float)Math.Atan2(dy, dx);
                float headLen = Math.Max(S(14), a.Width * 4.2f);
                float headW = headLen * 0.52f;
                float baseX = x2 - (float)Math.Cos(ang) * headLen * 0.72f;
                float baseY = y2 - (float)Math.Sin(ang) * headLen * 0.72f;
                using (var pen = new Pen(a.Color, a.Width))
                {
                    pen.StartCap = LineCap.Round;
                    pen.EndCap = LineCap.Flat;
                    g.DrawLine(pen, x1, y1, baseX, baseY);
                }
                var pts = new PointF[]
                {
                    new PointF(x2, y2),
                    new PointF(x2 - (float)Math.Cos(ang - 0.45f) * headLen, y2 - (float)Math.Sin(ang - 0.45f) * headLen),
                    new PointF(x2 - (float)Math.Cos(ang) * headLen * 0.68f, y2 - (float)Math.Sin(ang) * headLen * 0.68f),
                    new PointF(x2 - (float)Math.Cos(ang + 0.45f) * headLen, y2 - (float)Math.Sin(ang + 0.45f) * headLen)
                };
                using (var br = new SolidBrush(a.Color)) g.FillPolygon(br, pts);
            }
            else if (a.Tool == AnnotTool.Pen && a.Points != null && a.Points.Count >= 2)
            {
                using (var pen = new Pen(a.Color, a.Width))
                {
                    pen.StartCap = LineCap.Round;
                    pen.EndCap = LineCap.Round;
                    pen.LineJoin = LineJoin.Round;
                    var pts = new PointF[a.Points.Count];
                    for (int i = 0; i < a.Points.Count; i++)
                        pts[i] = new PointF(a.Points[i].X - offset.X, a.Points[i].Y - offset.Y);
                    g.DrawLines(pen, pts);
                }
            }
            else if (a.Tool == AnnotTool.Step)
            {
                float rad = S(12 + sizeLevel * 2);
                float cx = a.Start.X - offset.X, cy = a.Start.Y - offset.Y;
                using (var sh = new SolidBrush(Color.FromArgb(90, 0, 0, 0)))
                    g.FillEllipse(sh, cx - rad, cy - rad + S(2), rad * 2, rad * 2);
                using (var br = new SolidBrush(a.Color))
                    g.FillEllipse(br, cx - rad, cy - rad, rad * 2, rad * 2);
                using (var wp = new Pen(Color.White, Math.Max(1.5f, S(2))))
                    g.DrawEllipse(wp, cx - rad, cy - rad, rad * 2, rad * 2);
                using (var fn = new Font("Segoe UI", rad * 1.05f, FontStyle.Bold, GraphicsUnit.Pixel))
                using (var tb = new SolidBrush(Color.White))
                {
                    var sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center };
                    g.DrawString(a.StepNum.ToString(), fn, tb, new RectangleF(cx - rad, cy - rad, rad * 2, rad * 2), sf);
                }
            }
        }

        private void PaintCapsuleBar(Graphics g, Rectangle barRect, List<ToolBtn> btns, float fontSize)
        {
            if (barRect.IsEmpty) return;
            float rad = S(11);
            DrawSoftShadow(g, barRect, rad, S(7));
            using (var bg = new SolidBrush(Color.FromArgb(242, 22, 26, 35)))
                FillRoundedRect(g, bg, barRect, rad);
            using (var bd = new Pen(Color.FromArgb(46, 255, 255, 255), 1f))
                DrawRoundedRect(g, bd, barRect, rad);

            using (var fn = new Font("Microsoft YaHei UI", fontSize * dpiScale, FontStyle.Regular, GraphicsUnit.Pixel))
            using (var fnB = new Font("Microsoft YaHei UI", fontSize * dpiScale, FontStyle.Bold, GraphicsUnit.Pixel))
            {
                foreach (var b in btns)
                {
                    if (b.Id.StartsWith("sep"))
                    {
                        int lx = b.Rect.Left + b.Rect.Width / 2;
                        using (var sp = new Pen(Color.FromArgb(45, 255, 255, 255), 1f))
                            g.DrawLine(sp, lx, b.Rect.Top + S(5), lx, b.Rect.Bottom - S(5));
                        continue;
                    }
                    bool hov = hoverBtnId == b.Id;
                    float br = S(7);
                    if (b.IsPrimary)
                    {
                        using (var lg = new LinearGradientBrush(b.Rect, hov ? Color.FromArgb(59, 130, 246) : Color.FromArgb(37, 99, 235), hov ? Color.FromArgb(99, 102, 241) : Color.FromArgb(79, 70, 229), 0f))
                            FillRoundedRect(g, lg, b.Rect, br);
                    }
                    else if (b.Active)
                    {
                        using (var ab = new SolidBrush(Color.FromArgb(54, 59, 130, 246)))
                            FillRoundedRect(g, ab, b.Rect, br);
                        using (var ap = new Pen(Color.FromArgb(140, 96, 165, 250), 1f))
                            DrawRoundedRect(g, ap, b.Rect, br);
                    }
                    else if (hov)
                    {
                        using (var hb = new SolidBrush(b.IsDanger ? Color.FromArgb(55, 239, 68, 68) : Color.FromArgb(32, 255, 255, 255)))
                            FillRoundedRect(g, hb, b.Rect, br);
                    }

                    if (b.Id.StartsWith("qc_"))
                    {
                        int d = S(14);
                        int ox = b.Rect.Left + (b.Rect.Width - d) / 2;
                        int oy = b.Rect.Top + (b.Rect.Height - d) / 2;
                        using (var sb = new SolidBrush(b.Swatch)) g.FillEllipse(sb, ox, oy, d, d);
                        using (var rp = new Pen(b.Active ? Color.White : Color.FromArgb(80, 255, 255, 255), b.Active ? S(2) : 1f))
                            g.DrawEllipse(rp, ox - 1, oy - 1, d + 2, d + 2);
                    }
                    else if (!string.IsNullOrEmpty(b.Label))
                    {
                        Color fg = b.IsPrimary ? Color.White : (b.Active ? Color.FromArgb(147, 197, 253) : Color.FromArgb(236, 240, 248));
                        TextRenderer.DrawText(g, b.Label, b.IsPrimary ? fnB : fn, b.Rect, fg, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding);
                    }
                    else
                    {
                        Color fg = b.Active ? Color.FromArgb(125, 195, 255) : (b.IsDanger && hov ? Color.FromArgb(248, 113, 113) : Color.FromArgb(226, 232, 240));
                        DrawVectorIcon(g, b.Id, b.Rect, fg, b.Active);
                    }
                }
            }
        }

        private void PaintColorPopover(Graphics g)
        {
            if (!colorPopOpen || colorPopRect.IsEmpty) return;
            float rad = S(12);
            DrawSoftShadow(g, colorPopRect, rad, S(8));
            using (var bg = new SolidBrush(Color.FromArgb(248, 22, 26, 36)))
                FillRoundedRect(g, bg, colorPopRect, rad);
            using (var bd = new Pen(Color.FromArgb(52, 255, 255, 255), 1f))
                DrawRoundedRect(g, bd, colorPopRect, rad);

            // Tabs
            using (var fn = new Font("Microsoft YaHei UI", 11.5f * dpiScale, FontStyle.Bold, GraphicsUnit.Pixel))
            {
                bool isHsv = colorTab == ColorTab.Hsv;
                using (var bA = new SolidBrush(Color.FromArgb(46, 59, 130, 246)))
                using (var bI = new SolidBrush(Color.FromArgb(16, 255, 255, 255)))
                {
                    FillRoundedRect(g, isHsv ? bA : bI, tabHsvRect, S(7));
                    FillRoundedRect(g, !isHsv ? bA : bI, tabHexRect, S(7));
                }
                TextRenderer.DrawText(g, "\u8fde\u7eed\u8272\u8c31", fn, tabHsvRect, isHsv ? Color.FromArgb(147, 197, 253) : Color.FromArgb(180, 190, 208), TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter);
                TextRenderer.DrawText(g, "\u8702\u7a9d\u8272\u76d8", fn, tabHexRect, !isHsv ? Color.FromArgb(147, 197, 253) : Color.FromArgb(180, 190, 208), TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter);
            }

            if (colorTab == ColorTab.Hsv)
            {
                // Draw SV gradient box
                using (var svClip = CreateRoundedRect(hsvSvRect, S(6)))
                {
                    var st = g.Save();
                    g.SetClip(svClip);
                    using (var hb = new LinearGradientBrush(hsvSvRect, Color.White, HsvToRgb(hsvH, 1f, 1f), 0f))
                        g.FillRectangle(hb, hsvSvRect);
                    using (var vb = new LinearGradientBrush(hsvSvRect, Color.FromArgb(0, 0, 0, 0), Color.FromArgb(255, 0, 0, 0), 90f))
                        g.FillRectangle(vb, hsvSvRect);
                    g.Restore(st);
                }
                using (var p = new Pen(Color.FromArgb(60, 255, 255, 255), 1f))
                    DrawRoundedRect(g, p, hsvSvRect, S(6));

                // SV cursor
                float cx = hsvSvRect.Left + hsvS * hsvSvRect.Width;
                float cy = hsvSvRect.Top + (1f - hsvV) * hsvSvRect.Height;
                float cr = S(6);
                using (var p1 = new Pen(Color.Black, S(2.5f))) g.DrawEllipse(p1, cx - cr, cy - cr, cr * 2, cr * 2);
                using (var p2 = new Pen(Color.White, S(1.6f))) g.DrawEllipse(p2, cx - cr, cy - cr, cr * 2, cr * 2);

                // Hue bar
                using (var hClip = CreateRoundedRect(hsvHueRect, S(6)))
                {
                    var st = g.Save();
                    g.SetClip(hClip);
                    using (var lg = new LinearGradientBrush(hsvHueRect, Color.Red, Color.Red, 0f))
                    {
                        var cb = new ColorBlend();
                        cb.Positions = new float[] { 0f, 1f / 6f, 2f / 6f, 3f / 6f, 4f / 6f, 5f / 6f, 1f };
                        cb.Colors = new Color[] { Color.Red, Color.Yellow, Color.Lime, Color.Cyan, Color.Blue, Color.Magenta, Color.Red };
                        lg.InterpolationColors = cb;
                        g.FillRectangle(lg, hsvHueRect);
                    }
                    g.Restore(st);
                }
                float hx = hsvHueRect.Left + (hsvH / 360f) * hsvHueRect.Width;
                float hy = hsvHueRect.Top + hsvHueRect.Height * 0.5f;
                float hr = S(7);
                using (var sb = new SolidBrush(HsvToRgb(hsvH, 1f, 1f))) g.FillEllipse(sb, hx - hr, hy - hr, hr * 2, hr * 2);
                using (var wp = new Pen(Color.White, S(2))) g.DrawEllipse(wp, hx - hr, hy - hr, hr * 2, hr * 2);
            }
            else
            {
                // Honeycomb circular cluster
                for (int i = 0; i < hexCells.Count; i++)
                {
                    var c = hexCells[i];
                    bool isSel = curColor.ToArgb() == c.Color.ToArgb();
                    bool isHov = hoverHexIdx == i;
                    float rad2 = c.R * (isHov ? 1.16f : 1f);
                    using (var sb = new SolidBrush(c.Color))
                        g.FillEllipse(sb, c.Cx - rad2, c.Cy - rad2, rad2 * 2, rad2 * 2);
                    if (isSel || isHov)
                    {
                        using (var wp = new Pen(Color.White, S(2)))
                            g.DrawEllipse(wp, c.Cx - rad2 - 1, c.Cy - rad2 - 1, rad2 * 2 + 2, rad2 * 2 + 2);
                    }
                }
            }

            // Bottom live hex preview bar
            var prevR = new Rectangle(colorPopRect.Left + S(12), colorPopRect.Bottom - S(26), S(20), S(16));
            using (var sb = new SolidBrush(curColor)) FillRoundedRect(g, sb, prevR, S(4));
            using (var bp = new Pen(Color.FromArgb(90, 255, 255, 255), 1f)) DrawRoundedRect(g, bp, prevR, S(4));
            string hexTxt = string.Format("#{0:X2}{1:X2}{2:X2}", curColor.R, curColor.G, curColor.B);
            using (var fnM = new Font("Consolas", 11.5f * dpiScale, FontStyle.Bold, GraphicsUnit.Pixel))
                TextRenderer.DrawText(g, hexTxt, fnM, new Rectangle(prevR.Right + S(8), prevR.Top - S(2), S(120), S(20)), Color.FromArgb(220, 228, 242), TextFormatFlags.Left | TextFormatFlags.VerticalCenter);
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.DrawImageUnscaled(screenBmp, 0, 0);

            using (var dimBrush = new SolidBrush(Color.FromArgb(118, 6, 10, 18)))
            {
                if (sel.Width <= 0 || sel.Height <= 0)
                {
                    g.FillRectangle(dimBrush, 0, 0, Width, Height);
                    string hint = "\u62d6\u52a8\u9f20\u6807\u6846\u9009\u622a\u56fe\u533a\u57df \u00b7 \u53cc\u51fb / Enter \u63d2\u5165\u5bf9\u8bdd \u00b7 Esc \u53d6\u6d88";
                    using (var f = new Font("Microsoft YaHei UI", 13.5f * dpiScale, FontStyle.Regular, GraphicsUnit.Pixel))
                    {
                        var sz = TextRenderer.MeasureText(hint, f, Size.Empty, TextFormatFlags.NoPadding);
                        var box = new Rectangle((Width - sz.Width) / 2 - S(18), S(28), sz.Width + S(36), sz.Height + S(18));
                        DrawSoftShadow(g, box, S(10), S(6));
                        using (var bg = new SolidBrush(Color.FromArgb(236, 22, 26, 36))) FillRoundedRect(g, bg, box, S(10));
                        using (var bd = new Pen(Color.FromArgb(46, 255, 255, 255), 1f)) DrawRoundedRect(g, bd, box, S(10));
                        TextRenderer.DrawText(g, hint, f, box, Color.FromArgb(241, 245, 249), TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding);
                    }
                    return;
                }
                g.FillRectangle(dimBrush, 0, 0, Width, sel.Top);
                g.FillRectangle(dimBrush, 0, sel.Bottom, Width, Height - sel.Bottom);
                g.FillRectangle(dimBrush, 0, sel.Top, sel.Left, sel.Height);
                g.FillRectangle(dimBrush, sel.Right, sel.Top, Width - sel.Right, sel.Height);
            }

            // Draw annotations clipped to selection
            var clipState = g.Save();
            g.SetClip(sel);
            foreach (var a in annots) DrawAnnotation(g, a, Point.Empty);
            if (drawingAnnot != null) DrawAnnotation(g, drawingAnnot, Point.Empty);
            g.Restore(clipState);

            // Selection border & circular handles
            using (var pen = new Pen(Color.FromArgb(59, 130, 246), Math.Max(1.5f, S(1.6f))))
                g.DrawRectangle(pen, sel);

            if (curTool == AnnotTool.None)
            {
                using (var wb = new SolidBrush(Color.White))
                using (var bp = new Pen(Color.FromArgb(59, 130, 246), Math.Max(1.5f, S(1.5f))))
                {
                    foreach (var h in GetHandles())
                    {
                        g.FillEllipse(wb, h);
                        g.DrawEllipse(bp, h);
                    }
                }
            }

            // Modern rounded dimension badge
            string dimTxt = string.Format("{0} \u00d7 {1}", sel.Width, sel.Height);
            using (var df = new Font("Segoe UI", 11.5f * dpiScale, FontStyle.Bold, GraphicsUnit.Pixel))
            {
                var dsz = TextRenderer.MeasureText(dimTxt, df, Size.Empty, TextFormatFlags.NoPadding);
                int bw = dsz.Width + S(16);
                int bh = dsz.Height + S(8);
                int bx = sel.Left;
                int by = sel.Top - bh - S(8);
                if (by < S(6)) by = sel.Top + S(8);
                var badge = new Rectangle(bx, by, bw, bh);
                using (var bg = new SolidBrush(Color.FromArgb(228, 22, 26, 36))) FillRoundedRect(g, bg, badge, S(6));
                using (var bd = new Pen(Color.FromArgb(44, 255, 255, 255), 1f)) DrawRoundedRect(g, bd, badge, S(6));
                TextRenderer.DrawText(g, dimTxt, df, badge, Color.White, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding);
            }

            ComputeLayout();
            PaintCapsuleBar(g, mainBarRect, mainBtns, 12.5f);
            PaintCapsuleBar(g, subBarRect, subBtns, 11.5f);
            PaintColorPopover(g);
        }

        private bool HandleColorPopMouse(Point p, bool isDown)
        {
            if (!colorPopOpen || !colorPopRect.Contains(p)) return false;
            if (isDown)
            {
                if (tabHsvRect.Contains(p)) { colorTab = ColorTab.Hsv; Invalidate(); return true; }
                if (tabHexRect.Contains(p)) { colorTab = ColorTab.Honeycomb; Invalidate(); return true; }
            }
            if (colorTab == ColorTab.Hsv)
            {
                if (hsvSvRect.Contains(p) || draggingSv)
                {
                    if (isDown) draggingSv = true;
                    hsvS = Math.Max(0f, Math.Min(1f, (float)(p.X - hsvSvRect.Left) / Math.Max(1, hsvSvRect.Width)));
                    hsvV = Math.Max(0f, Math.Min(1f, 1f - (float)(p.Y - hsvSvRect.Top) / Math.Max(1, hsvSvRect.Height)));
                    curColor = HsvToRgb(hsvH, hsvS, hsvV);
                    if (textEditor != null) textEditor.ForeColor = curColor;
                    Invalidate();
                    return true;
                }
                if (hsvHueRect.Contains(p) || draggingHue)
                {
                    if (isDown) draggingHue = true;
                    hsvH = Math.Max(0f, Math.Min(359.5f, 360f * (float)(p.X - hsvHueRect.Left) / Math.Max(1, hsvHueRect.Width)));
                    curColor = HsvToRgb(hsvH, hsvS, hsvV);
                    if (textEditor != null) textEditor.ForeColor = curColor;
                    Invalidate();
                    return true;
                }
            }
            else if (isDown)
            {
                for (int i = 0; i < hexCells.Count; i++)
                {
                    var c = hexCells[i];
                    float dx = p.X - c.Cx, dy = p.Y - c.Cy;
                    if (dx * dx + dy * dy <= (c.R + S(2)) * (c.R + S(2)))
                    {
                        curColor = c.Color;
                        RgbToHsv(curColor, out hsvH, out hsvS, out hsvV);
                        if (textEditor != null) textEditor.ForeColor = curColor;
                        Invalidate();
                        return true;
                    }
                }
            }
            return true;
        }

        private bool ClickBarBtns(List<ToolBtn> btns, Point p)
        {
            foreach (var b in btns)
            {
                if (b.Id.StartsWith("sep") || !b.Rect.Contains(p)) continue;
                string id = b.Id;
                if (id == "sh_rect") { curShape = ShapeKind.Rect; curTool = AnnotTool.Rect; }
                else if (id == "sh_ellipse") { curShape = ShapeKind.Ellipse; curTool = AnnotTool.Rect; }
                else if (id == "sh_round") { curShape = ShapeKind.Rounded; curTool = AnnotTool.Rect; }
                else if (id == "sh_star") { curShape = ShapeKind.Star; curTool = AnnotTool.Rect; }
                else if (id == "sh_heart") { curShape = ShapeKind.Heart; curTool = AnnotTool.Rect; }
                else if (id == "t_rect") { CommitTextEditor(); curTool = (curTool == AnnotTool.Rect) ? AnnotTool.None : AnnotTool.Rect; colorPopOpen = false; }
                else if (id == "t_arrow") { CommitTextEditor(); curTool = (curTool == AnnotTool.Arrow) ? AnnotTool.None : AnnotTool.Arrow; colorPopOpen = false; }
                else if (id == "t_pen") { CommitTextEditor(); curTool = (curTool == AnnotTool.Pen) ? AnnotTool.None : AnnotTool.Pen; colorPopOpen = false; }
                else if (id == "t_mosaic") { CommitTextEditor(); curTool = (curTool == AnnotTool.Mosaic) ? AnnotTool.None : AnnotTool.Mosaic; colorPopOpen = false; }
                else if (id == "t_text") { CommitTextEditor(); curTool = (curTool == AnnotTool.Text) ? AnnotTool.None : AnnotTool.Text; colorPopOpen = false; }
                else if (id == "t_step") { CommitTextEditor(); curTool = (curTool == AnnotTool.Step) ? AnnotTool.None : AnnotTool.Step; colorPopOpen = false; }
                else if (id == "color_pop" || id == "more_col") { colorPopOpen = !colorPopOpen; }
                else if (id == "m_brush") { mosaicStyle = MosaicStyle.Brush; }
                else if (id == "m_rect") { mosaicStyle = MosaicStyle.Rect; }
                else if (id.StartsWith("sz_")) { sizeLevel = int.Parse(id.Substring(3)); }
                else if (id.StartsWith("f_"))
                {
                    int idx = int.Parse(id.Substring(2));
                    if (idx >= 0 && idx < fontChoices.Length) curFontName = fontChoices[idx];
                    if (textEditor != null) textEditor.Font = new Font(curFontName, curFontSize, FontStyle.Bold, GraphicsUnit.Pixel);
                }
                else if (id.StartsWith("fs_"))
                {
                    int idx = int.Parse(id.Substring(3));
                    if (idx >= 0 && idx < fontSizes.Length) curFontSize = fontSizes[idx];
                    if (textEditor != null) textEditor.Font = new Font(curFontName, curFontSize, FontStyle.Bold, GraphicsUnit.Pixel);
                }
                else if (id.StartsWith("qc_"))
                {
                    int idx = int.Parse(id.Substring(3));
                    if (idx >= 0 && idx < quickColors.Length)
                    {
                        curColor = quickColors[idx];
                        RgbToHsv(curColor, out hsvH, out hsvS, out hsvV);
                        if (textEditor != null) textEditor.ForeColor = curColor;
                    }
                }
                else if (id == "undo") { CommitTextEditor(); UndoAnnot(); }
                else if (id == "cancel") { CommitTextEditor(); ResultAction = "cancel"; Close(); return true; }
                else if (id == "copy") { CommitTextEditor(); FinishWithAction("copy"); return true; }
                else if (id == "save") { CommitTextEditor(); FinishWithAction("save"); return true; }
                else if (id == "insert") { CommitTextEditor(); FinishWithAction("insert"); return true; }
                Invalidate();
                return true;
            }
            return false;
        }

        protected override void OnMouseDown(MouseEventArgs e)
        {
            if (e.Button == MouseButtons.Right)
            {
                if (textEditor != null) { textEditor.Text = ""; CommitTextEditor(); return; }
                if (colorPopOpen) { colorPopOpen = false; Invalidate(); return; }
                if (annots.Count > 0) { UndoAnnot(); return; }
                if (curTool != AnnotTool.None) { curTool = AnnotTool.None; Invalidate(); return; }
                if (sel.Width > 0) { sel = Rectangle.Empty; Invalidate(); return; }
                ResultAction = "cancel"; Close(); return;
            }
            if (e.Button != MouseButtons.Left) return;

            if (HandleColorPopMouse(e.Location, true)) return;
            if (ClickBarBtns(mainBtns, e.Location)) return;
            if (ClickBarBtns(subBtns, e.Location)) return;

            if (colorPopOpen && !colorPopRect.Contains(e.Location))
            {
                colorPopOpen = false;
                Invalidate();
            }

            if (textEditor != null)
            {
                CommitTextEditor();
                if (curTool == AnnotTool.Text && sel.Contains(e.Location))
                {
                    OpenTextEditorAt(e.Location);
                    return;
                }
            }

            // Annotation drawing inside selection
            if (curTool != AnnotTool.None && sel.Contains(e.Location))
            {
                if (curTool == AnnotTool.Text)
                {
                    OpenTextEditorAt(e.Location);
                    return;
                }
                if (curTool == AnnotTool.Step)
                {
                    annots.Add(new Annotation { Tool = AnnotTool.Step, Color = curColor, Width = GetStrokeWidth(), Start = e.Location, StepNum = stepCounter++ });
                    Invalidate();
                    return;
                }
                drawingAnnot = new Annotation
                {
                    Tool = curTool,
                    Shape = curShape,
                    MosaicMode = mosaicStyle,
                    MosaicSize = GetMosaicBlockSize(),
                    Color = curColor,
                    Width = curTool == AnnotTool.Mosaic ? GetMosaicBrushWidth() : GetStrokeWidth(),
                    Start = e.Location,
                    End = e.Location,
                    Points = (curTool == AnnotTool.Pen || (curTool == AnnotTool.Mosaic && mosaicStyle == MosaicStyle.Brush)) ? new List<Point> { e.Location } : null
                };
                Invalidate();
                return;
            }

            if (curTool == AnnotTool.None)
            {
                int h = HitHandle(e.Location);
                if (h >= 0) { resizingHandle = h; dragStart = e.Location; dragOrigSel = sel; return; }
                if (sel.Contains(e.Location)) { moving = true; dragStart = e.Location; dragOrigSel = sel; return; }
            }

            annots.Clear();
            stepCounter = 1;
            curTool = AnnotTool.None;
            colorPopOpen = false;
            selecting = true;
            dragStart = e.Location;
            sel = new Rectangle(e.Location, Size.Empty);
            Invalidate();
        }

        protected override void OnMouseMove(MouseEventArgs e)
        {
            if (draggingSv || draggingHue) { HandleColorPopMouse(e.Location, false); return; }

            if (drawingAnnot != null)
            {
                var pt = new Point(Math.Max(sel.Left, Math.Min(sel.Right, e.X)), Math.Max(sel.Top, Math.Min(sel.Bottom, e.Y)));
                if (drawingAnnot.Tool == AnnotTool.Rect && (Control.ModifierKeys & Keys.Shift) == Keys.Shift)
                {
                    int dx = pt.X - drawingAnnot.Start.X;
                    int dy = pt.Y - drawingAnnot.Start.Y;
                    int side = Math.Max(Math.Abs(dx), Math.Abs(dy));
                    pt = new Point(
                        Math.Max(sel.Left, Math.Min(sel.Right, drawingAnnot.Start.X + (dx >= 0 ? side : -side))),
                        Math.Max(sel.Top, Math.Min(sel.Bottom, drawingAnnot.Start.Y + (dy >= 0 ? side : -side))));
                }
                drawingAnnot.End = pt;
                if (drawingAnnot.Points != null)
                {
                    var last = drawingAnnot.Points[drawingAnnot.Points.Count - 1];
                    if (Math.Abs(pt.X - last.X) + Math.Abs(pt.Y - last.Y) >= 2) drawingAnnot.Points.Add(pt);
                }
                Invalidate();
                return;
            }
            if (selecting)
            {
                int x = Math.Min(dragStart.X, e.X), y = Math.Min(dragStart.Y, e.Y);
                sel = new Rectangle(x, y, Math.Abs(e.X - dragStart.X), Math.Abs(e.Y - dragStart.Y));
                Invalidate();
                return;
            }
            if (moving)
            {
                int nx = Math.Max(0, Math.Min(Width - dragOrigSel.Width, dragOrigSel.X + (e.X - dragStart.X)));
                int ny = Math.Max(0, Math.Min(Height - dragOrigSel.Height, dragOrigSel.Y + (e.Y - dragStart.Y)));
                sel = new Rectangle(nx, ny, dragOrigSel.Width, dragOrigSel.Height);
                Invalidate();
                return;
            }
            if (resizingHandle >= 0)
            {
                int l = dragOrigSel.Left, t = dragOrigSel.Top, r = dragOrigSel.Right, b = dragOrigSel.Bottom;
                int dx = e.X - dragStart.X, dy = e.Y - dragStart.Y;
                if (resizingHandle == 0 || resizingHandle == 6 || resizingHandle == 7) l += dx;
                if (resizingHandle == 2 || resizingHandle == 3 || resizingHandle == 4) r += dx;
                if (resizingHandle == 0 || resizingHandle == 1 || resizingHandle == 2) t += dy;
                if (resizingHandle == 4 || resizingHandle == 5 || resizingHandle == 6) b += dy;
                sel = new Rectangle(Math.Max(0, Math.Min(l, r)), Math.Max(0, Math.Min(t, b)), Math.Max(4, Math.Abs(r - l)), Math.Max(4, Math.Abs(b - t)));
                Invalidate();
                return;
            }

            // Hover feedback
            string newHover = null;
            foreach (var b in mainBtns) if (!b.Id.StartsWith("sep") && b.Rect.Contains(e.Location)) { newHover = b.Id; break; }
            if (newHover == null)
                foreach (var b in subBtns) if (!b.Id.StartsWith("sep") && b.Rect.Contains(e.Location)) { newHover = b.Id; break; }

            int newHex = -1;
            if (colorPopOpen && colorTab == ColorTab.Honeycomb && colorPopRect.Contains(e.Location))
            {
                for (int i = 0; i < hexCells.Count; i++)
                {
                    var c = hexCells[i];
                    float dx = e.X - c.Cx, dy = e.Y - c.Cy;
                    if (dx * dx + dy * dy <= c.R * c.R) { newHex = i; break; }
                }
            }

            if (newHover != hoverBtnId || newHex != hoverHexIdx)
            {
                hoverBtnId = newHover;
                hoverHexIdx = newHex;
                Invalidate();
            }

            if (colorPopOpen && colorPopRect.Contains(e.Location)) { Cursor = Cursors.Hand; return; }
            if (newHover != null) { Cursor = Cursors.Hand; return; }
            if (curTool != AnnotTool.None && sel.Contains(e.Location)) { Cursor = (curTool == AnnotTool.Text) ? Cursors.IBeam : Cursors.Cross; return; }
            int h = HitHandle(e.Location);
            if (h == 0 || h == 4) Cursor = Cursors.SizeNWSE;
            else if (h == 2 || h == 6) Cursor = Cursors.SizeNESW;
            else if (h == 1 || h == 5) Cursor = Cursors.SizeNS;
            else if (h == 3 || h == 7) Cursor = Cursors.SizeWE;
            else if (sel.Contains(e.Location)) Cursor = Cursors.SizeAll;
            else Cursor = Cursors.Cross;
        }

        protected override void OnMouseUp(MouseEventArgs e)
        {
            if (draggingSv || draggingHue) { draggingSv = false; draggingHue = false; return; }
            if (drawingAnnot != null)
            {
                bool valid = drawingAnnot.Points != null
                    ? drawingAnnot.Points.Count >= 1
                    : (Math.Abs(drawingAnnot.End.X - drawingAnnot.Start.X) + Math.Abs(drawingAnnot.End.Y - drawingAnnot.Start.Y) >= 4);
                if (valid) annots.Add(drawingAnnot);
                drawingAnnot = null;
                Invalidate();
                return;
            }
            if (selecting) { selecting = false; if (sel.Width < 8 || sel.Height < 8) sel = Rectangle.Empty; Invalidate(); }
            moving = false;
            resizingHandle = -1;
        }

        protected override void OnMouseDoubleClick(MouseEventArgs e)
        {
            if (e.Button == MouseButtons.Left && curTool == AnnotTool.None && sel.Width >= 10 && sel.Height >= 10 && sel.Contains(e.Location))
                FinishWithAction("insert");
        }

        private void UndoAnnot()
        {
            if (annots.Count == 0) return;
            var last = annots[annots.Count - 1];
            annots.RemoveAt(annots.Count - 1);
            if (last.Tool == AnnotTool.Step && stepCounter > 1) stepCounter--;
            Invalidate();
        }

        protected override void OnKeyDown(KeyEventArgs e)
        {
            if (textEditor != null) return;
            if (e.KeyCode == Keys.Escape)
            {
                if (colorPopOpen) { colorPopOpen = false; Invalidate(); return; }
                ResultAction = "cancel"; Close();
            }
            else if (e.KeyCode == Keys.Z && e.Control) UndoAnnot();
            else if (e.KeyCode == Keys.Enter && sel.Width >= 10 && sel.Height >= 10) FinishWithAction("insert");
            else if (e.KeyCode == Keys.C && e.Control && sel.Width >= 10 && sel.Height >= 10) FinishWithAction("copy");
        }

        private Bitmap RenderCropped()
        {
            var crop = new Rectangle(sel.X, sel.Y, sel.Width, sel.Height);
            crop.Intersect(new Rectangle(0, 0, screenBmp.Width, screenBmp.Height));
            var outBmp = new Bitmap(crop.Width, crop.Height, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(outBmp))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.CompositingQuality = CompositingQuality.HighQuality;
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
                g.DrawImage(screenBmp, new Rectangle(0, 0, crop.Width, crop.Height), crop, GraphicsUnit.Pixel);
                foreach (var a in annots) DrawAnnotation(g, a, new Point(crop.X, crop.Y));
            }
            ResultWidth = crop.Width;
            ResultHeight = crop.Height;
            return outBmp;
        }

        private void FinishWithAction(string action)
        {
            if (sel.Width < 4 || sel.Height < 4) { ResultAction = "cancel"; Close(); return; }
            using (var cropped = RenderCropped())
            {
                try { Clipboard.SetImage(cropped); } catch { }
                if (action == "save")
                {
                    inSaveDialog = true;
                    TopMost = false;
                    using (var dlg = new SaveFileDialog())
                    {
                        dlg.Title = "\u4fdd\u5b58\u622a\u56fe";
                        dlg.Filter = "PNG \u56fe\u7247 (*.png)|*.png|JPEG \u56fe\u7247 (*.jpg)|*.jpg";
                        dlg.FileName = "Snip_" + DateTime.Now.ToString("yyyyMMdd_HHmmss") + ".png";
                        if (!string.IsNullOrEmpty(saveDir) && Directory.Exists(saveDir)) dlg.InitialDirectory = saveDir;
                        if (dlg.ShowDialog(this) == DialogResult.OK)
                        {
                            var fmt = dlg.FileName.EndsWith(".jpg", StringComparison.OrdinalIgnoreCase) ? ImageFormat.Jpeg : ImageFormat.Png;
                            cropped.Save(dlg.FileName, fmt);
                            SavedFilePath = dlg.FileName;
                        }
                    }
                }
                else if (action == "insert" && !string.IsNullOrEmpty(outPath))
                {
                    string dir = Path.GetDirectoryName(outPath);
                    if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir)) Directory.CreateDirectory(dir);
                    cropped.Save(outPath, ImageFormat.Png);
                    SavedFilePath = outPath;
                }
            }
            ResultAction = action;
            Close();
        }
    }

    static class Program
    {
        private static void SafeWriteLine(string s)
        {
            try { Console.Out.WriteLine(s); } catch { }
        }

        private static int RunPickFile(string title, string filter, bool useBase64)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            string selected = "";
            using (var owner = new Form())
            {
                owner.FormBorderStyle = FormBorderStyle.None;
                owner.StartPosition = FormStartPosition.Manual;
                owner.Location = new Point(-32000, -32000);
                owner.Size = new Size(1, 1);
                owner.ShowInTaskbar = false;
                owner.TopMost = true;
                owner.Show();
                try { Native.SetForegroundWindow(owner.Handle); } catch { }
                using (var dlg = new OpenFileDialog())
                {
                    dlg.Title = string.IsNullOrEmpty(title) ? "Select File" : title;
                    dlg.Filter = string.IsNullOrEmpty(filter) ? "All Files (*.*)|*.*" : filter;
                    dlg.CheckFileExists = true;
                    dlg.RestoreDirectory = true;
                    try
                    {
                        string picDir = Environment.GetFolderPath(Environment.SpecialFolder.MyPictures);
                        if (!string.IsNullOrEmpty(picDir) && Directory.Exists(picDir)) dlg.InitialDirectory = picDir;
                    }
                    catch { }
                    if (dlg.ShowDialog(owner) == DialogResult.OK)
                        selected = dlg.FileName ?? "";
                }
            }
            if (!string.IsNullOrEmpty(selected))
            {
                if (useBase64)
                {
                    string b64 = Convert.ToBase64String(Encoding.UTF8.GetBytes(selected));
                    SafeWriteLine(b64);
                }
                else SafeWriteLine(selected);
            }
            return 0;
        }

        [STAThread]
        static int Main(string[] args)
        {
            try { Console.OutputEncoding = Encoding.UTF8; } catch { }
            Native.EnableDpi();

            bool pickFile = false;
            bool useBase64 = false;
            string pickTitle = "";
            string pickFilter = "";
            bool hideAgy = false;
            bool selfTest = false;
            string outPath = "";
            string saveDir = "";
            string resultFile = "";
            int delayMs = 280;

            for (int i = 0; i < args.Length; i++)
            {
                string a = args[i];
                if (a == "--pick-file") pickFile = true;
                else if (a == "--base64") useBase64 = true;
                else if (a == "--title" && i + 1 < args.Length) pickTitle = args[++i];
                else if (a == "--filter" && i + 1 < args.Length) pickFilter = args[++i];
                else if (a == "--hide-agy" || a == "--hide-window") hideAgy = true;
                else if (a == "--self-test") selfTest = true;
                else if (a == "--out" && i + 1 < args.Length) outPath = args[++i];
                else if (a == "--save-dir" && i + 1 < args.Length) saveDir = args[++i];
                else if (a == "--result-file" && i + 1 < args.Length) resultFile = args[++i];
                else if (a == "--delay" && i + 1 < args.Length) int.TryParse(args[++i], out delayMs);
            }

            if (pickFile) return RunPickFile(pickTitle, pickFilter, useBase64);

            if (selfTest)
            {
                var b0 = SystemInformation.VirtualScreen;
                var ws = Native.FindAntigravityWindows();
                SafeWriteLine(string.Format("{{\"ok\":true,\"selfTest\":true,\"version\":\"1.3.3\",\"width\":{0},\"height\":{1},\"agyWindows\":{2}}}", b0.Width, b0.Height, ws.Count));
                return 0;
            }

            IntPtr prevFg = Native.GetForegroundWindow();
            List<IntPtr> hiddenWins = new List<IntPtr>();
            if (hideAgy)
            {
                hiddenWins = Native.FindAntigravityWindows();
                if (hiddenWins.Count == 0 && prevFg != IntPtr.Zero && Native.IsWindowVisible(prevFg))
                {
                    uint fgPid;
                    Native.GetWindowThreadProcessId(prevFg, out fgPid);
                    if (Native.GetAntigravityProcessIds().Contains(fgPid))
                    {
                        hiddenWins.Add(prevFg);
                    }
                }
                foreach (var h in hiddenWins) Native.ShowWindow(h, Native.SW_MINIMIZE);
                Thread.Sleep(Math.Max(340, delayMs));
            }
            else Thread.Sleep(40);

            Rectangle bounds = SystemInformation.VirtualScreen;
            Bitmap screenBmp = new Bitmap(bounds.Width, bounds.Height, PixelFormat.Format32bppArgb);
            using (Graphics g = Graphics.FromImage(screenBmp))
            {
                g.CopyFromScreen(bounds.Left, bounds.Top, 0, 0, bounds.Size, CopyPixelOperation.SourceCopy);
            }

            string action = "cancel";
            string saved = "";
            int resW = 0;
            int resH = 0;
            try
            {
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                using (var form = new SnipForm(screenBmp, bounds, outPath, saveDir))
                {
                    Application.Run(form);
                    action = form.ResultAction;
                    saved = form.SavedFilePath;
                    resW = form.ResultWidth;
                    resH = form.ResultHeight;
                }
            }
            finally
            {
                screenBmp.Dispose();
                if (hiddenWins.Count > 0)
                {
                    foreach (var h in hiddenWins) Native.ShowWindow(h, Native.SW_RESTORE);
                    if (prevFg != IntPtr.Zero) Native.SetForegroundWindow(prevFg);
                    else Native.SetForegroundWindow(hiddenWins[0]);
                }
            }

            bool isCancelled = (action == "cancel" || string.IsNullOrEmpty(action));
            string escSaved = (saved ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"");
            string json = string.Format(
                "{{\"ok\":true,\"cancelled\":{0},\"action\":\"{1}\",\"path\":\"{2}\",\"width\":{3},\"height\":{4}}}",
                isCancelled ? "true" : "false", action, escSaved, resW, resH);
            if (!string.IsNullOrEmpty(resultFile))
            {
                try
                {
                    string rdir = Path.GetDirectoryName(resultFile);
                    if (!string.IsNullOrEmpty(rdir) && !Directory.Exists(rdir)) Directory.CreateDirectory(rdir);
                    File.WriteAllText(resultFile, json, new UTF8Encoding(false));
                }
                catch { }
            }
            SafeWriteLine(json);
            return 0;
        }
    }
}
