// RECUR Setup: a small windowed installer (no console window).
// The app files are embedded as resources named "payload/<path>". build-installer.ps1 compiles this
// with the C# compiler that ships with Windows (.NET Framework 4), so nothing extra is needed.
//
// Installs per-user (no admin prompt) to %LOCALAPPDATA%\Programs\RECUR:
//   app\..., uninstall.ps1, recur-tock-soft.ico + shortcuts on the Desktop and in the Start menu
//   + an entry in Settings > Apps > Installed apps.
// Your saved data lives in %LOCALAPPDATA%\RECUR (Edge profile) and is never touched by Setup.
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("RECUR Setup")]
[assembly: AssemblyProduct("RECUR - Recurring Expense Tracker")]
[assembly: AssemblyDescription("Installs RECUR for the current Windows user")]
// AssemblyVersion and BuildInfo.Version come from app\version.js, via a file build-installer.ps1 generates

static class Program {
  [STAThread]
  static void Main(string[] argv) {
    Application.EnableVisualStyles();
    Application.SetCompatibleTextRenderingDefault(false);
    // test-only options (/dir= /desktop= /startmenu= /appid= /snap=<folder>) so builds can be checked
    // without touching the real install; a normal double-click passes none of them
    var opt = argv.Where(a => a.StartsWith("/") && a.Contains("="))
                  .ToDictionary(a => a.Substring(1, a.IndexOf('=') - 1).ToLowerInvariant(), a => a.Substring(a.IndexOf('=') + 1));
    var form = new SetupForm(opt);
    if (opt.ContainsKey("snap")) form.Snapshot(opt["snap"]);
    else Application.Run(form);
  }
}

class SetupForm : Form {
  // the app's own colours (see the top of app\app.css)
  static readonly Color Ink = Color.FromArgb(26, 26, 26);
  static readonly Color Muted = Color.FromArgb(95, 95, 95);
  static readonly Color Page = Color.FromArgb(237, 237, 237);

  readonly string AppId = "RECUR";
  string installDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "RECUR");
  string previousDir; // where an earlier version was installed (from Installed apps), if anywhere
  readonly string dataDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "RECUR");
  readonly string desktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
  readonly string startMenu = Environment.GetFolderPath(Environment.SpecialFolder.Programs);

  readonly Label heading = new Label(), body = new Label(), status = new Label(), folder = new Label();
  readonly Card card = new Card();
  readonly Bar bar = new Bar();
  readonly ToolTip tip = new ToolTip();
  readonly CheckBox openNow = new CheckBox();
  readonly LipButton primary = new LipButton(true), cancel = new LipButton(false), change = new LipButton(false);
  readonly BackgroundWorker worker = new BackgroundWorker { WorkerReportsProgress = true };
  string edgePath;
  enum Step { Welcome, Installing, Done, Failed }
  Step step = Step.Welcome;

  public SetupForm(Dictionary<string, string> opt) {
    string v;
    if (opt.TryGetValue("dir", out v)) installDir = v;
    if (opt.TryGetValue("desktop", out v)) desktop = v;
    if (opt.TryGetValue("startmenu", out v)) startMenu = v;
    if (opt.TryGetValue("appid", out v)) AppId = v;
    if (opt.TryGetValue("data", out v)) dataDir = v;
    // an update goes where the last install went, unless a folder was given
    previousDir = Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Uninstall\" + AppId, "InstallLocation", null) as string;
    if (!opt.ContainsKey("dir") && previousDir != null && File.Exists(Path.Combine(previousDir, "app", "index.html"))) installDir = previousDir;
    Text = "RECUR Setup";
    FormBorderStyle = FormBorderStyle.FixedDialog;
    MaximizeBox = false;
    StartPosition = FormStartPosition.CenterScreen;
    ClientSize = new Size(520, 330);
    BackColor = Page;
    Font = new Font("Segoe UI", 9.75f);
    AutoScaleMode = AutoScaleMode.Dpi;

    using (var s = Res("recur-tock-soft.ico")) if (s != null) Icon = new Icon(s);

    // Tock + title on the grey page, then everything else on one white card, with the buttons below it
    var logo = new PictureBox { Location = new Point(24, 14), Size = new Size(60, 60), SizeMode = PictureBoxSizeMode.Zoom };
    using (var s = Res("payload/app/icon.png")) if (s != null) logo.Image = Image.FromStream(s);
    var title = new Label { Text = "RECUR", Location = new Point(94, 14), AutoSize = true, ForeColor = Ink, Font = new Font("Segoe UI", 20f, FontStyle.Bold) };
    var tag = new Label { Text = "Recurring expense tracker", Location = new Point(97, 52), AutoSize = true, ForeColor = Muted };

    card.SetBounds(20, 88, 480, 166);
    heading.SetBounds(20, 14, 440, 28); heading.Font = new Font("Segoe UI", 12.5f, FontStyle.Bold); heading.ForeColor = Ink;
    body.SetBounds(20, 46, 440, 44); body.ForeColor = Muted;
    folder.SetBounds(20, 112, 336, 22); folder.ForeColor = Muted; folder.AutoEllipsis = true;
    change.Text = "Change..."; change.SetBounds(364, 104, 96, 36);
    change.Click += (o, e) => PickFolder();
    bar.SetBounds(23, 88, 434, 14); bar.Visible = false;
    status.SetBounds(20, 112, 440, 22); status.ForeColor = Muted; status.Visible = false;
    openNow.SetBounds(24, 104, 436, 26); openNow.Text = "Open RECUR now"; openNow.Checked = true; openNow.Visible = false; openNow.ForeColor = Ink;
    card.Controls.AddRange(new Control[] { heading, body, folder, change, bar, status, openNow });

    primary.SetBounds(392, 272, 108, 40); cancel.SetBounds(274, 272, 108, 40);
    cancel.Text = "Cancel";

    Controls.AddRange(new Control[] { logo, title, tag, card, primary, cancel });
    AcceptButton = primary; CancelButton = cancel;

    primary.Click += (o, e) => OnPrimary();
    cancel.Click += (o, e) => Close();
    worker.DoWork += (o, e) => Install();
    worker.ProgressChanged += (o, e) => {
      bar.Value = Math.Min(100, e.ProgressPercentage);
      status.Text = (e.UserState as string ?? "") + "   " + e.ProgressPercentage + "%";
    };
    worker.RunWorkerCompleted += (o, e) => { if (e.Error != null) ShowFailed(e.Error.Message); else ShowDone(); };
    FormClosing += (o, e) => { if (step == Step.Installing) e.Cancel = true; };

    ShowWelcome();
  }

  static Stream Res(string name) { return Assembly.GetExecutingAssembly().GetManifestResourceStream(name); }

  bool AlreadyInstalled { get { return File.Exists(Path.Combine(installDir, "app", "index.html")); } }

  void ShowWelcome() {
    step = Step.Welcome;
    heading.Text = (AlreadyInstalled ? "Update RECUR to " : "Install RECUR ") + BuildInfo.Version;
    body.Text = (AlreadyInstalled
        ? "RECUR is already on this computer. Setup will replace it with this version. Your saved expenses, notes and settings are kept."
        : "RECUR will be installed for you on this computer, with shortcuts on your Desktop and in the Start menu. No admin rights needed.")
      ; folder.Text = "Install folder:  " + installDir; folder.Visible = true; change.Visible = true;
    tip.SetToolTip(folder, installDir); // full path when it's too long to show
    primary.Text = AlreadyInstalled ? "Update" : "Install";
  }

  void OnPrimary() {
    if (step == Step.Welcome) {
      edgePath = FindEdge();
      if (edgePath == null) { ShowFailed("Microsoft Edge was not found. RECUR needs Edge, which comes with Windows 10 and 11."); return; }
      if (!CanWriteTo(installDir)) return;
      step = Step.Installing;
      heading.Text = AlreadyInstalled ? "Updating RECUR..." : "Installing RECUR...";
      body.Text = "This only takes a moment.";
      bar.Visible = true; status.Visible = true; bar.Value = 0; folder.Visible = false; change.Visible = false;
      primary.Visible = false; cancel.Visible = false;
      worker.RunWorkerAsync();
    } else if (step == Step.Done) {
      if (openNow.Checked) LaunchApp();
      Close();
    } else Close();
  }

  void ShowDone() {
    step = Step.Done;
    heading.Text = "RECUR is ready";
    body.Text = "RECUR was installed. Open it any time from the shortcut on your Desktop or from the Start menu.";
    bar.Visible = false; status.Visible = false;
    openNow.Visible = true;
    primary.Text = "Finish"; primary.Visible = true;
    cancel.Visible = false;
  }

  void ShowFailed(string message) {
    step = Step.Failed;
    body.Height = card.Height - body.Top - 14; // room for a longer message
    heading.Text = "Setup couldn't finish";
    body.Text = message + "\n\nClose any open RECUR window and try again.";
    bar.Visible = false; status.Visible = false;
    primary.Text = "Close"; primary.Visible = true; folder.Visible = false; change.Visible = false;
    cancel.Visible = false;
  }

  // ---------------------------------------------------------------- the actual install
  void Install() {
    var asm = Assembly.GetExecutingAssembly();
    var files = asm.GetManifestResourceNames().Where(n => n.StartsWith("payload/")).OrderBy(n => n).ToList();
    int total = files.Count + 3; // + icon, shortcuts, Installed apps entry
    int done = 0;
    Action<string> tick = label => { done++; worker.ReportProgress(done * 100 / total, label); Thread.Sleep(60); };

    CloseRunningApp();

    // fresh copy of the program files (never the data folder)
    string appDir = Path.Combine(installDir, "app");
    if (Directory.Exists(appDir)) {
      // only ever replace RECUR's own app folder
      if (!File.Exists(Path.Combine(appDir, "index.html")) || !File.Exists(Path.Combine(appDir, "app.js")))
        throw new Exception("The folder " + installDir + " already has an \"app\" folder that isn't RECUR. Please choose another folder.");
      Directory.Delete(appDir, true);
    }
    Directory.CreateDirectory(installDir);
    foreach (var name in files) {
      string rel = name.Substring("payload/".Length).Replace('/', Path.DirectorySeparatorChar);
      string dest = Path.Combine(installDir, rel);
      Directory.CreateDirectory(Path.GetDirectoryName(dest));
      using (var src = asm.GetManifestResourceStream(name)) using (var dst = File.Create(dest)) src.CopyTo(dst);
      tick("Copying " + Path.GetFileName(rel));
    }

    string ico = Path.Combine(installDir, "recur-tock-soft.ico");
    using (var src = Res("recur-tock-soft.ico")) using (var dst = File.Create(ico)) src.CopyTo(dst);
    tick("Adding the icon");

    Directory.CreateDirectory(desktop); Directory.CreateDirectory(startMenu);
    string url = "file:///" + Path.Combine(appDir, "index.html").Replace('\\', '/');
    // RECUR's own Edge profile: no sync (Edge would sign it into the Windows Microsoft account, offer to
    // sync and copy in the user's extensions) and no extensions (their pop-ups have no place in the app).
    string flags = "--app=\"" + url + "\" --user-data-dir=\"" + dataDir + "\" --window-size=1440,920 --no-first-run --no-default-browser-check --disable-sync --disable-extensions";
    foreach (var dir in new[] { desktop, startMenu }) MakeShortcut(Path.Combine(dir, "RECUR.lnk"), edgePath, flags, appDir, ico);
    tick("Creating shortcuts");
    try { Reminders.Allow(dataDir); } catch { } // not worth failing the install: Settings says when reminders are blocked

    string uninstaller = Path.Combine(installDir, "uninstall.ps1");
    string ps = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"" + uninstaller + "\" -AppId \"" + AppId +
                "\" -Desktop \"" + desktop.TrimEnd('\\') + "\" -StartMenu \"" + startMenu.TrimEnd('\\') + "\"";
    long bytes = new DirectoryInfo(installDir).EnumerateFiles("*", SearchOption.AllDirectories).Sum(f => f.Length);
    using (var key = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\" + AppId)) {
      key.SetValue("DisplayName", "RECUR - Recurring Expense Tracker");
      key.SetValue("DisplayVersion", BuildInfo.Version);
      key.SetValue("Publisher", "RECUR");
      key.SetValue("DisplayIcon", ico + ",0");
      key.SetValue("InstallLocation", installDir);
      key.SetValue("InstallDate", DateTime.Now.ToString("yyyyMMdd"));
      key.SetValue("UninstallString", ps);
      key.SetValue("QuietUninstallString", ps + " -Quiet");
      key.SetValue("NoModify", 1, RegistryValueKind.DWord);
      key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
      key.SetValue("EstimatedSize", (int)(bytes / 1024), RegistryValueKind.DWord);
    }
    tick("Adding to Installed apps");

    RemoveOldCopy();
  }

  // moved to a new folder: tidy up the previous copy, but only if that folder holds nothing but RECUR's own files
  void RemoveOldCopy() {
    if (previousDir == null || !Directory.Exists(previousDir)) return;
    if (string.Equals(Path.GetFullPath(previousDir).TrimEnd('\\'), Path.GetFullPath(installDir).TrimEnd('\\'), StringComparison.OrdinalIgnoreCase)) return;
    var own = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "app", "uninstall.ps1", "recur-tock-soft.ico", "recur-tock-wide.ico", "recur-tock-red.ico", "recur-tock.ico", "recur.ico", "RECUR.lnk", "install-shortcuts.ps1", "Install RECUR.cmd", "HOW TO INSTALL.txt" };
    if (new DirectoryInfo(previousDir).EnumerateFileSystemInfos().All(f => own.Contains(f.Name)))
      try { Directory.Delete(previousDir, true); } catch { }
  }

  void PickFolder() {
    using (var dlg = new FolderBrowserDialog()) {
      dlg.Description = "Choose where to install RECUR. A RECUR folder is created inside the folder you pick.";
      dlg.ShowNewFolderButton = true;
      var parent = Path.GetDirectoryName(installDir);
      if (Directory.Exists(parent)) dlg.SelectedPath = parent;
      if (dlg.ShowDialog(this) != DialogResult.OK) return;
      string pick = dlg.SelectedPath;
      installDir = string.Equals(Path.GetFileName(pick.TrimEnd('\\')), "RECUR", StringComparison.OrdinalIgnoreCase) ? pick : Path.Combine(pick, "RECUR");
      ShowWelcome();
    }
  }

  // RECUR installs without admin rights, so folders like Program Files can't be used
  bool CanWriteTo(string dir) {
    try {
      Directory.CreateDirectory(dir);
      string probe = Path.Combine(dir, ".recur-write-test");
      File.WriteAllText(probe, ""); File.Delete(probe);
      return true;
    } catch (Exception ex) {
      MessageBox.Show(this, "RECUR can't be installed in\n" + dir + "\n\n" +
        (ex is UnauthorizedAccessException ? "That folder needs admin rights. Pick a folder inside your own user folder, such as Documents." : ex.Message),
        "RECUR Setup", MessageBoxButtons.OK, MessageBoxIcon.Warning);
      return false;
    }
  }

  // an open RECUR window keeps files in use; it's an Edge process using RECUR's own profile folder
  void CloseRunningApp() {
    bool killed = false;
    try {
      var q = new System.Management.ManagementObjectSearcher("SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name = 'msedge.exe'");
      foreach (System.Management.ManagementObject p in q.Get()) {
        var cmd = p["CommandLine"] as string;
        if (cmd != null && cmd.IndexOf("--user-data-dir=\"" + dataDir + "\"", StringComparison.OrdinalIgnoreCase) >= 0)
          try { Process.GetProcessById(Convert.ToInt32(p["ProcessId"])).Kill(); killed = true; } catch { }
      }
    } catch { }
    if (killed) Thread.Sleep(1000); // let Windows release the files
  }

  static void MakeShortcut(string path, string target, string args, string workDir, string icon) {
    Type t = Type.GetTypeFromProgID("WScript.Shell");
    dynamic shell = Activator.CreateInstance(t);
    dynamic lnk = shell.CreateShortcut(path);
    lnk.TargetPath = target;
    lnk.Arguments = args;
    lnk.WorkingDirectory = workDir;
    lnk.IconLocation = icon + ",0";
    lnk.Description = "RECUR - recurring expense tracker";
    lnk.Save();
  }

  static string FindEdge() {
    foreach (var root in new[] { Environment.GetEnvironmentVariable("ProgramFiles(x86)"), Environment.GetEnvironmentVariable("ProgramFiles") }) {
      if (string.IsNullOrEmpty(root)) continue;
      string p = Path.Combine(root, @"Microsoft\Edge\Application\msedge.exe");
      if (File.Exists(p)) return p;
    }
    return null;
  }

  void LaunchApp() {
    string lnk = Path.Combine(startMenu, "RECUR.lnk");
    try { Process.Start(new ProcessStartInfo(lnk) { UseShellExecute = true }); } catch { }
  }

  // test-only: save a picture of each screen and run the install without showing a window
  public void Snapshot(string outDir) {
    Directory.CreateDirectory(outDir);
    StartPosition = FormStartPosition.Manual; Location = new Point(-4000, -4000); ShowInTaskbar = false;
    Show(); Application.DoEvents();
    Action<string> shot = name => { Application.DoEvents(); using (var b = new Bitmap(Width, Height)) { DrawToBitmap(b, new Rectangle(0, 0, Width, Height)); b.Save(Path.Combine(outDir, name + ".png")); } };
    shot("1-welcome");
    edgePath = FindEdge();
    step = Step.Installing;
    heading.Text = "Installing RECUR..."; body.Text = "This only takes a moment.";
    bar.Visible = true; status.Visible = true; bar.Value = 45; status.Text = "Copying app.js   45%"; folder.Visible = false; change.Visible = false;
    primary.Visible = false; cancel.Visible = false;
    shot("2-progress");
    try { Install(); ShowDone(); } catch (Exception ex) { ShowFailed(ex.Message); }
    shot("3-done");
    openNow.Visible = false; ShowFailed("The folder C:\\Example already has an \"app\" folder that isn't RECUR. Please choose another folder.");
    shot("4-failed");
  }
}

// ---------------------------------------------------------------- the app's look: rounded shapes with a solid lip along the bottom
static class Draw {
  public static void Round(Graphics g, Color color, float x, float y, float w, float h, float r) {
    if (w <= 0 || h <= 0) return;
    float d = Math.Min(r * 2, Math.Min(w, h));
    using (var path = new GraphicsPath()) using (var brush = new SolidBrush(color)) {
      path.AddArc(x, y, d, d, 180, 90); path.AddArc(x + w - d, y, d, d, 270, 90);
      path.AddArc(x + w - d, y + h - d, d, d, 0, 90); path.AddArc(x, y + h - d, d, d, 90, 90);
      path.CloseFigure();
      g.SmoothingMode = SmoothingMode.AntiAlias; g.PixelOffsetMode = PixelOffsetMode.HighQuality;
      g.FillPath(brush, path);
    }
  }
}

// white card; the controls on it are white too
class Card : Panel {
  const int Lip = 5;
  public Card() { DoubleBuffered = true; }
  protected override void OnControlAdded(ControlEventArgs e) { e.Control.BackColor = Color.White; base.OnControlAdded(e); }
  protected override void OnPaint(PaintEventArgs e) {
    Draw.Round(e.Graphics, Color.FromArgb(207, 207, 207), 0, Lip, Width, Height - Lip, 18);
    Draw.Round(e.Graphics, Color.White, 0, 0, Width, Height - Lip, 18);
  }
}

// button that sinks onto its lip while it's pressed
class LipButton : Button {
  const int Lip = 4;
  readonly Color face, lip, text;
  bool down;
  public LipButton(bool main) {
    face = main ? Color.FromArgb(43, 43, 43) : Color.FromArgb(226, 226, 226);
    lip = main ? Color.Black : Color.FromArgb(184, 184, 184);
    text = main ? Color.White : Color.FromArgb(26, 26, 26);
    Font = new Font("Segoe UI", 9.75f, FontStyle.Bold);
    Cursor = Cursors.Hand;
    SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer, true);
  }
  void Press(bool on) { if (down != on) { down = on; Invalidate(); } }
  protected override void OnMouseDown(MouseEventArgs e) { if (e.Button == MouseButtons.Left) Press(true); base.OnMouseDown(e); }
  protected override void OnMouseUp(MouseEventArgs e) { Press(false); base.OnMouseUp(e); }
  protected override void OnMouseLeave(EventArgs e) { Press(false); base.OnMouseLeave(e); }
  protected override void OnKeyDown(KeyEventArgs e) { if (e.KeyCode == Keys.Space) Press(true); base.OnKeyDown(e); }
  protected override void OnKeyUp(KeyEventArgs e) { Press(false); base.OnKeyUp(e); }
  protected override void OnLostFocus(EventArgs e) { Press(false); base.OnLostFocus(e); }
  protected override void OnPaint(PaintEventArgs e) {
    e.Graphics.Clear(BackColor); // whatever it sits on: the grey page or the white card
    int top = down ? Lip : 0, h = Height - Lip;
    if (!down) Draw.Round(e.Graphics, lip, 0, Lip, Width, h, 11);
    Draw.Round(e.Graphics, face, 0, top, Width, h, 11);
    var r = new Rectangle(0, top, Width, h);
    TextRenderer.DrawText(e.Graphics, Text, Font, r, text, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter);
    if (Focused && ShowFocusCues) { r.Inflate(-6, -5); ControlPaint.DrawFocusRectangle(e.Graphics, r, text, face); }
  }
}

// rounded progress bar
class Bar : Control {
  int value;
  public int Value { get { return value; } set { this.value = Math.Max(0, Math.Min(100, value)); Invalidate(); } }
  public Bar() { DoubleBuffered = true; }
  protected override void OnPaint(PaintEventArgs e) {
    Draw.Round(e.Graphics, Color.FromArgb(232, 232, 232), 0, 0, Width, Height, Height / 2f);
    if (value > 0) Draw.Round(e.Graphics, Color.FromArgb(255, 201, 60), 0, 0, Math.Max(Height, Width * value / 100f), Height, Height / 2f);
  }
}
