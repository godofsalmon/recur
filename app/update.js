// Update check: asks GitHub for the latest published release of RECUR_REPO (see version.js) and,
// if it is newer than this copy, RECUR shows a banner with a download link.
// Only a version number is fetched; none of your data is sent. At most one check every 6 hours.
const Updater = (() => {
  const KEY = 'recur-update', HIDE = 'recur-update-hidden', EVERY = 6 * 3600e3;
  const repo = (window.RECUR_REPO || '').trim();
  const current = window.RECUR_VERSION || '0.0.0';
  let info = null;      // { version, exe, page, notes }
  let status = '';      // '', 'checking', 'error', 'latest'
  try { info = JSON.parse(localStorage.getItem(KEY))?.info || null; } catch { /* ignore */ }

  // "v1.10.2" → [1,10,2]; compares part by part, so 1.10 > 1.9
  const parts = v => String(v).replace(/^v/i, '').split(/[.-]/).slice(0, 3).map(n => parseInt(n) || 0);
  const newer = (a, b) => { const x = parts(a), y = parts(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };

  // 1st choice: GitHub's list of published releases
  async function fromReleases() {
    const r = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error(r.status);
    const rel = await r.json();
    const exe = (rel.assets || []).find(a => /\.exe$/i.test(a.name)) || (rel.assets || []).find(a => /\.zip$/i.test(a.name));
    return { version: String(rel.tag_name || '').replace(/^v/i, ''), exe: exe?.browser_download_url || '', page: rel.html_url || `https://github.com/${repo}/releases/latest` };
  }
  // fallback: GitHub allows only 60 API calls an hour per internet address, and many homes share one address.
  // latest.json in the repo (written by installer\release.ps1) is served from GitHub's file CDN, which has no such limit.
  async function fromFile() {
    const r = await fetch(`https://raw.githubusercontent.com/${repo}/HEAD/latest.json`, { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    if (!/^\d+\.\d+\.\d+$/.test(j.version || '')) throw new Error('bad latest.json');
    return { version: j.version, exe: /^https:\/\/github\.com\//.test(j.exe || '') ? j.exe : '', page: `https://github.com/${repo}/releases/latest` };
  }

  async function check(force = false, onDone = () => {}) {
    if (!repo) return;
    let last = 0;
    try { last = JSON.parse(localStorage.getItem(KEY))?.checked || 0; } catch { /* ignore */ }
    if (!force && Date.now() - last < EVERY) return;
    status = 'checking'; onDone();
    try {
      info = await fromReleases().catch(fromFile);
      status = available() ? '' : 'latest';
      localStorage.setItem(KEY, JSON.stringify({ checked: Date.now(), info }));
    } catch { status = 'error'; }
    onDone();
  }

  const available = () => !!(info && info.version && newer(info.version, current));
  const hidden = () => localStorage.getItem(HIDE) === info?.version;
  const hide = () => { if (info) localStorage.setItem(HIDE, info.version); };

  return { repo, current, check, available, hidden, hide, get info() { return info; }, get status() { return status; }, newer };
})();
