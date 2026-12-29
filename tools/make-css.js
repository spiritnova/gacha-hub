// Makes shared/wuwa.css: the WuWa app's own styles, cut down to the parts these pages use, so both look the same.
// Run it again after the WuWa app's look changes, or after using one of its classes here for the first time:
//   node tools/make-css.js ["path to the WuWa folder"]
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..");
let W = process.argv[2]; if (!W) try { W = JSON.parse(fs.readFileSync(path.join(R, "settings.json"), "utf8").replace(/^\ufeff/, "")).games.wuwa.folder; } catch (e) { }
const dir = path.join(W || "", "src/page/css"); if (!W || !fs.existsSync(dir)) { console.error("WuWa source not found. Give its folder as the first argument."); process.exit(1); }
const css = fs.readdirSync(dir).filter(f => f.endsWith(".css")).sort().map(f => fs.readFileSync(path.join(dir, f), "utf8")).join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
// the share card is drawn by the same code everywhere: this copies the WuWa app's, without the part that's only for that app
const sc = fs.readFileSync(path.join(W, "src/page/js/20-share-card.js"), "utf8").split(/\r?\n\/\/ =+ This app's part/)[0];
fs.writeFileSync(path.join(R, "shared/share-card.js"), "// Made by tools/make-css.js from the WuWa app's src/page/js/20-share-card.js. Don't edit it here.\n" + sc + "\nshareInit();\n");
const used = new Set(["hub.html", "shared/shell.js", "shared/games-page.js", "shared/account.js", "shared/friends.js", "shared/tour.js", "shared/share-card.js", "shared/share.js", "silver-palace/index.html", "silver-palace/silver-palace.js", "shared/tracker.js", "shared/collection.js", "shared/planner.js", "zzz/index.html", "zzz/zzz.js"].flatMap(f => fs.readFileSync(path.join(R, f), "utf8").match(/[\w-]+/g))
  .concat("light bg-good bg-mid bg-bad t-good t-mid t-bad q5 q4 q3".split(" ")));   // class names the pages put together themselves
const split = (s, ch) => { const o = []; let d = 0, q = "", b = ""; for (const c of s) { if (q) { if (c === q) q = ""; } else if (c === '"' || c === "'") q = c; else if (c === "(" || c === "[") d++; else if (c === ")" || c === "]") d--; else if (c === ch && !d) { o.push(b); b = ""; continue; } b += c; } o.push(b); return o; };
// a selector stays when every class and id in it is used here; of an :is(...) list, one is enough
const ok = sel => { let s = sel.replace(/\[[^\]]*\]/g, ""), m; while ((m = s.match(/:(is|where|not|has)\(([^()]*(?:\([^()]*\)[^()]*)*)\)/))) { if (m[1] !== "not" && !split(m[2], ",").some(ok)) return false; s = s.replace(m[0], ""); } return (s.match(/[.#][A-Za-z_][\w-]*/g) || []).every(x => used.has(x.slice(1))); };
const blocks = s => { const o = []; let i = 0; while (i < s.length) { const a = s.indexOf("{", i); if (a < 0) break; let d = 1, j = a + 1, q = ""; for (; j < s.length && d; j++) { const c = s[j]; if (q) { if (c === q) q = ""; } else if (c === '"' || c === "'") q = c; else if (c === "{") d++; else if (c === "}") d--; } o.push([s.slice(i, a).trim(), s.slice(a + 1, j - 1)]); i = j; } return o; };
const frames = {}, run = s => blocks(s).map(([h, b]) => { if (/^@(-webkit-)?keyframes/.test(h)) { frames[h.split(/\s+/)[1]] = h + "{" + b.trim() + "}"; return ""; } if (h[0] === "@") { const x = run(b); return x && h + "{" + x + "}"; } const L = split(h, ",").map(x => x.trim()).filter(ok); return L.length ? L.join(",") + "{" + b.trim().replace(/\s*\n\s*/g, "") + "}" : ""; }).filter(Boolean).join("\n");
const out = run(css), kf = Object.keys(frames).filter(k => new RegExp("animation[^;}]*\\b" + k + "\\b").test(out)).map(k => frames[k]).join("\n");
fs.writeFileSync(path.join(R, "shared/wuwa.css"), "/* Made by tools/make-css.js from the WuWa app's styles. Don't edit it here: change the WuWa app or shell.css. */\n" + out + "\n" + kf + "\n");
console.log("shared/wuwa.css", Math.round((out.length + kf.length) / 1024) + " KB of " + Math.round(css.length / 1024) + " KB");
