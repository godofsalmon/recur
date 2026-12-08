// RECUR Setup: a small windowed installer (no console window).
// The app files are embedded as resources named "payload/<path>". build-installer.ps1 compiles this
// with the C# compiler that ships with Windows (.NET Framework 4), so nothing extra is needed.
//
// Installs per-user (no admin prompt) to %LOCALAPPDATA%\Programs\RECUR:
//   app\..., uninstall.ps1, recur-tock.ico + shortcuts on the Desktop and in the Start menu
//   + an entry in Settings > Apps > Installed apps.
// Your saved data lives in %LOCALAPPDATA%\RECUR (Edge profile) and is never touched by Setup.
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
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
  static readonly Color Mustard = Color.FromArgb(234, 193, 25);
  static readonly Color Ink = Color.FromArgb(29, 29, 27);
  static readonly Color Paper = Color.FromArgb(248, 245, 239);

  readonly string AppId = "RECUR";
  string installDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "RECUR");
  string previousDir; // where an earlier version was installed (from Installed apps), if anywhere
  readonly string dataDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "RECUR");
  readonly string desktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
  readonly string startMenu = Environment.GetFolderPath(Environment.SpecialFolder.Programs);

  readonly Label heading = new Label(), body = new Label(), status = new Label(), folder = new Label();
  readonly Bar bar = new Bar();
  readonly ToolTip tip = new ToolTip();
  readonly CheckBox openNow = new CheckBox();
  readonly Button primary = new Button(), cancel = new Button(), change = new Button();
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
    BackColor = Paper;
    Font = new Font("Segoe UI", 9.75f);
    AutoScaleMode = AutoScaleMode.Dpi;

    using (var s = Res("recur-tock.ico")) if (s != null) Icon = new Icon(s);

    // header band: Tock + title
    var header = new Panel { Dock = DockStyle.Top, Height = 92, BackColor = Mustard };
    header.Paint += (o, e) => e.Graphics.FillRectangle(new SolidBrush(Ink), 0, header.Height - 3, header.Width, 3);
    var logo = new PictureBox { Location = new Point(22, 14), Size = new Size(62, 62), SizeMode = PictureBoxSizeMode.Zoom, BackColor = Color.Transparent };
    using (var s = Res("payload/app/icon.png")) if (s != null) logo.Image = Image.FromStream(s);
    var title = new Label { Text = "RECUR", Location = new Point(96, 18), AutoSize = true, ForeColor = Ink, Font = new Font("Segoe UI", 20f, FontStyle.Bold), BackColor = Color.Transparent };
    var tag = new Label { Text = "Recurring expense tracker", Location = new Point(99, 56), AutoSize = true, ForeColor = Ink, BackColor = Color.Transparent };
    header.Controls.AddRange(new Control[] { logo, title, tag });

    heading.SetBounds(24, 112, 472, 28); heading.Font = new Font("Segoe UI", 12.5f, FontStyle.Bold); heading.ForeColor = Ink;
    body.SetBounds(24, 144, 472, 48); body.ForeColor = Ink;
    folder.SetBounds(24, 202, 372, 22); folder.ForeColor = Color.FromArgb(92, 87, 78); folder.AutoEllipsis = true;
    StyleButton(change, false); change.Text = "Change..."; change.SetBounds(404, 196, 92, 30);
    change.Click += (o, e) => PickFolder();
    bar.SetBounds(24, 182, 472, 22); bar.Visible = false;
    status.SetBounds(24, 210, 472, 22); status.ForeColor = Color.FromArgb(92, 87, 78); status.Visible = false;
    openNow.SetBounds(24, 196, 472, 26); openNow.Text = "Open RECUR now"; openNow.Checked = true; openNow.Visible = false; openNow.ForeColor = Ink;

    var footer = new Panel { Dock = DockStyle.Bottom, Height = 62, BackColor = Color.FromArgb(234, 228, 216) };
    footer.Paint += (o, e) => e.Graphics.FillRectangle(new SolidBrush(Ink), 0, 0, footer.Width, 2);
    StyleButton(primary, true); StyleButton(cancel, false);
    primary.SetBounds(392, 14, 108, 34); cancel.SetBounds(276, 14, 108, 34);
    cancel.Text = "Cancel";
    footer.Controls.AddRange(new Control[] { primary, cancel });

    Controls.AddRange(new Control[] { header, heading, body, folder, change, bar, status, openNow, footer });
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

  static void StyleButton(Button b, bool main) {
    b.FlatStyle = FlatStyle.Flat;
    b.FlatAppearance.BorderColor = Ink;
    b.FlatAppearance.BorderSize = 2;
    b.BackColor = main ? Ink : Color.White;
    b.ForeColor = main ? Color.White : Ink;
    b.Font = new Font("Segoe UI", 9.75f, FontStyle.Bold);
    b.Cursor = Cursors.Hand;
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

    string ico = Path.Combine(installDir, "recur-tock.ico");
    using (var src = Res("recur-tock.ico")) using (var dst = File.Create(ico)) src.CopyTo(dst);
    tick("Adding the icon");

    Directory.CreateDirectory(desktop); Directory.CreateDirectory(startMenu);
    string url = "file:///" + Path.Combine(appDir, "index.html").Replace('\\', '/');
    // RECUR's own Edge profile: no sync (Edge would sign it into the Windows Microsoft account, offer to
    // sync and copy in the user's extensions) and no extensions (their pop-ups have no place in the app).
    string flags = "--app=\"" + url + "\" --user-data-dir=\"" + dataDir + "\" --window-size=1440,920 --no-first-run --no-default-browser-check --disable-sync --disable-extensions";
    foreach (var dir in new[] { desktop, startMenu }) MakeShortcut(Path.Combine(dir, "RECUR.lnk"), edgePath, flags, appDir, ico);
    tick("Creating shortcuts");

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
    var own = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "app", "uninstall.ps1", "recur-tock.ico", "recur.ico", "RECUR.lnk", "install-shortcuts.ps1", "Install RECUR.cmd", "HOW TO INSTALL.txt" };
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
  }
}

// flat progress bar in RECUR's style: ink border, mustard fill
class Bar : Control {
  int value;
  public int Value { get { return value; } set { this.value = Math.Max(0, Math.Min(100, value)); Invalidate(); } }
  public Bar() { DoubleBuffered = true; BackColor = Color.White; }
  protected override void OnPaint(PaintEventArgs e) {
    var ink = Color.FromArgb(29, 29, 27);
    int w = (Width - 4) * value / 100;
    using (var fill = new SolidBrush(Color.FromArgb(234, 193, 25))) e.Graphics.FillRectangle(fill, 2, 2, w, Height - 4);
    using (var pen = new Pen(ink, 2)) e.Graphics.DrawRectangle(pen, 1, 1, Width - 2, Height - 2);
  }
}