// Lets RECUR's card reminders appear. Edge asks for permission but doesn't remember the answer for pages opened
// from a file, so it is saved here, in RECUR's own Edge profile only. Used by Setup.cs and install-shortcuts.ps1.
// RECUR must be closed: Edge writes this file again when it closes.
using System.IO;
using System.Text;

public static class Reminders {
  const string Site = "file:///*,*";

  // Returns true when the permission was added. An answer that's already there is left as it is.
  public static bool Allow(string dataDir) {
    string file = Path.Combine(dataDir, "Default", "Preferences");
    string json = File.Exists(file) ? File.ReadAllText(file) : "{}";
    string changed = Add(json);
    if (changed == null) return false;
    Directory.CreateDirectory(Path.GetDirectoryName(file));
    string tmp = file + ".recur-new"; // written in full first, so a crash can't leave half a file
    File.WriteAllText(tmp, changed, new UTF8Encoding(false));
    if (File.Exists(file)) File.Replace(tmp, file, null); else File.Move(tmp, file);
    return true;
  }

  // Adds the permission as text and leaves everything else exactly as Edge wrote it. Null = nothing to do.
  public static string Add(string json) {
    int at = Skip(json, 0);
    if (at >= json.Length || json[at] != '{' || Skip(json, End(json, at)) != json.Length) return null; // not a whole JSON object
    string[] path = { "profile", "content_settings", "exceptions", "notifications" };
    int depth = 0;
    for (; depth < path.Length; depth++) {
      int v = Find(json, at, path[depth]);
      if (v < 0) break;
      if (json[v] != '{') return null;
      at = v;
    }
    if (depth == path.Length && Find(json, at, Site) >= 0) return null;
    string add = "\"" + Site + "\":{\"last_modified\":\"13400000000000000\",\"setting\":1}"; // 1 = allow
    for (int i = path.Length - 1; i >= depth; i--) add = "\"" + path[i] + "\":{" + add + "}";
    bool empty = json[Skip(json, at + 1)] == '}';
    return json.Insert(at + 1, add + (empty ? "" : ","));
  }

  // where the value of a key starts, inside the object that opens at `open`; -1 when it isn't there
  static int Find(string s, int open, string key) {
    int i = Skip(s, open + 1);
    while (i < s.Length && s[i] == '"') {
      int end = End(s, i), v = Skip(s, end);
      if (v >= s.Length || s[v] != ':') return -1;
      v = Skip(s, v + 1);
      if (s.Substring(i + 1, end - i - 2) == key) return v;
      i = Skip(s, End(s, v));
      if (i >= s.Length || s[i] != ',') return -1;
      i = Skip(s, i + 1);
    }
    return -1;
  }

  static int Skip(string s, int i) { while (i < s.Length && char.IsWhiteSpace(s[i])) i++; return i; }

  // the position just after the value that starts at i; past the end when it's cut off
  static int End(string s, int i) {
    int depth = 0; bool text = false;
    for (; i < s.Length; i++) {
      char c = s[i];
      if (text) { if (c == '\\') i++; else if (c == '"') { text = false; if (depth == 0) return i + 1; } continue; }
      if (c == '"') text = true;
      else if (c == '{' || c == '[') depth++;
      else if (c == '}' || c == ']') { if (depth == 0) return i; if (--depth == 0) return i + 1; }
      else if (c == ',' && depth == 0) return i;
    }
    return s.Length + 1;
  }
}
