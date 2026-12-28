# Publishing RECUR on GitHub

RECUR checks GitHub for a newer version when it opens, and again every few hours while it stays open.
If there is one, a blue banner appears with a **Download** button. Settings → Preferences also shows
the version, with a **Check now** button. Only the version number is fetched. No data leaves the computer.

## One-time setup

1. Create a free account at github.com and a **public** repository, for example `recur`.
   (A private repository's releases can't be downloaded or checked without signing in.)
2. Upload the project. With git: `git init`, `git add .`, `git commit -m "RECUR 1.0.0"`, then push.
   Or use the **Add file → Upload files** button on the website. `.gitignore` already leaves out
   the built installer and the video and social media renders.
3. Tell RECUR where its releases live. Run this once, with your own names:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\installer\release.ps1 -Version 1.0.0 -Repo yourname/recur
   ```

   This puts the repo name into `app\version.js` and builds an installer that checks for updates.
   Publish it as your first release (steps 3–4 below), and give people **that** installer.
   Copies installed from an older build have no repo set, so they never check.

## Each new version

1. Make your changes to the app.
2. Pick a higher version number. Use 1.0.1 for fixes and 1.1.0 for new features. Then run:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\installer\release.ps1 -Version 1.1.0
   ```

3. Follow the steps it prints: open GitHub's *new release* page, use the tag `1.1.0` (no "v"),
   attach `dist\release\RECUR-Setup.exe` and `dist\release\RECUR.zip`, then click **Publish release**.
   Drafts and pre-releases are ignored by the update check.
4. **After** publishing, commit and push the changed `app\version.js` and `latest.json`.
   `latest.json` is a backup copy of the version number. GitHub only answers 60 update checks an hour
   per internet address, and many homes share an address. When that limit is hit, RECUR reads this file instead.
   If you push it before the release exists, the Download button briefly leads to a missing file.

   If you install the GitHub CLI and run `gh auth login`, you can add `-Publish` to the release
   command and it uploads the files for you. You still push in step 4.

## What people see

- RECUR shows the banner within 6 hours of the next time it opens (straight away if Settings → **Check now** is clicked).
- **Download** gets the new `RECUR-Setup.exe`. Running it says *Update RECUR to 1.1.0*,
  replaces the program files and keeps every expense, note and setting.
- **Later** hides the banner for that version. The next version brings it back.
- Anyone with a GitHub account can also click **Watch → Custom → Releases** on the repo to get an email for each release.

## The Windows warning

`RECUR Setup.exe` is not code-signed, so Windows shows **"Windows protected your PC"** the first time a
downloaded copy runs. Click **More info → Run anyway**. Removing the warning requires a paid
code-signing certificate.
