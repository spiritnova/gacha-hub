// Makes zzz/lists.js: every agent, W-Engine and Bangboo (number, name, rank, its pictures on the wiki) and which ones were featured when.
//   node tools/zzz-lists.js      GitHub runs it twice a week (.github/workflows/lists.yml), and every hub gets the new lists from there
// Pulls only say what you got, so the banner list is what tells a won 50/50 from a lost one.
const fs = require("fs"), path = require("path"), OUT = path.join(__dirname, "../zzz/lists.js");
const get = async u => { const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0 Gacha-Hub" } }); if (!r.ok) throw new Error(r.status + " " + u); return r.json(); };
const W = "https://zenless-zone-zero.fandom.com/api.php?format=json&", wiki = q => get(W + q), E = "https://raw.githubusercontent.com/EnkaNetwork/API-docs/master/store/zzz/";
const members = async (c, extra = "") => { const o = []; let k = ""; do { const j = await wiki(`action=query&list=categorymembers&cmlimit=500&cmtitle=${encodeURIComponent("Category:" + c)}${extra}${k}`); o.push(...j.query.categorymembers.map(x => x.title)); k = j.continue ? "&cmcontinue=" + encodeURIComponent(j.continue.cmcontinue) : ""; } while (k); return o; };
const key = s => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, ""), chunk = (a, n) => a.length ? [a.slice(0, n), ...chunk(a.slice(n), n)] : [];
// which of these pictures the wiki has
async function have(files) { const S = new Set; for (const c of chunk(files, 50)) { const j = await wiki("action=query&titles=" + encodeURIComponent(c.map(f => "File:" + f).join("|"))); Object.values(j.query.pages).forEach(p => { if (!("missing" in p)) S.add(key(p.title.slice(5))); }); } return f => S.has(key(f)); }

(async () => {
  const [av, wp, loc, man] = await Promise.all([get(E + "avatars.json"), get(E + "weapons.json"), get(E + "locs.json"), get("https://static.nanoka.cc/manifest.json")]);
  const boo = await get(`https://static.nanoka.cc/zzz/${man.zzz.live}/bangboo.json`), en = loc.en, agents = (await members("Agents")).filter(t => !/[/:]/.test(t));
  // the game's short name ("Lycaon") -> the wiki's full one ("Von Lycaon")
  const BY = { Nekomata: "Nekomiya Mana", Rina: "Alexandrina Sebastiane", Lucy: "Luciana de Montefio", "Orphie & Magus": "Orphie Magnusson & Magus" };
  const full = n => BY[n] || agents.find(t => key(t) === key(n)) || agents.find(t => t.split(" ").some(w => key(w) === key(n))) || agents.find(t => key(t).startsWith(key(n))) || agents.find(t => key(n).split(/\s/).every(w => key(t).includes(w)));
  const items = {}, wikiName = {}, lost = [];
  for (const [id, a] of Object.entries(av)) { const n = en[a.Name], f = full(n); if (!f) { lost.push(n); continue; } if (wikiName[key(f)]) throw new Error("two agents are " + f); wikiName[key(f)] = +id; items[id] = { n, k: "a", q: a.Rarity + 1, w: f }; }
  for (const [id, w] of Object.entries(wp)) { const n = en[w.ItemName]; items[id] = { n, k: "w", q: w.Rarity + 1, w: n.replace(/^\[(.+?)\]/, "($1)") }; wikiName[key(n)] = +id; }
  for (const [id, b] of Object.entries(boo)) items[id] = { n: b.en, k: "b", q: b.rank + 1, w: b.en };
  console.log("not on the wiki, left out:", lost.join(", ") || "none", "| on the wiki but without a number:", agents.filter(t => !wikiName[key(t)]).join(", ") || "none");

  // pictures: [small, large]
  const cand = x => x.k === "a" ? [[`Agent ${x.w} Icon.png`], [`Agent ${x.w} Portrait.png`]] : x.k === "w" ? [[`W-Engine ${x.w}.png`, `W-Engine ${x.w} Icon.png`, `Item ${x.w}.png`, `Item Model ${x.w}.png`]] : [[`Bangboo ${x.w} Icon.png`], [`Bangboo ${x.w} Portrait.png`, `Bangboo ${x.w}.png`, `${x.w}.png`]];
  const has = await have([...new Set(Object.values(items).flatMap(cand).flat())]);
  for (const x of Object.values(items)) x.p = cand(x).map(c => c.find(has) || "");
  const none = Object.values(items).filter(x => !x.p[0]); console.log("no picture:", none.map(x => x.n).join(", ") || "none");

  const when = t => { const m = /^(\d{4})-(\d\d?)-(\d\d?) (\d\d?):(\d\d)/.exec(t); if (!m) throw new Error("A banner time that can't be read: " + t); return m[1] + "-" + m[2].padStart(2, "0") + "-" + m[3].padStart(2, "0") + " " + m[4].padStart(2, "0") + ":" + m[5]; };
  // banners: [channel, start, end (UTC minutes), featured numbers]. Some start everywhere at once, the rest at the server's own time.
  const pages = (await members("Signal Searches")).filter(t => /\/\d{4}-\d\d-\d\d$/.test(t)), B = [];
  for (const c of chunk(pages, 40)) {
    const j = await wiki("action=query&prop=revisions&rvprop=content&rvslots=main&titles=" + encodeURIComponent(c.join("|")));
    for (const p of Object.values(j.query.pages)) {
      const t = p.revisions[0].slots.main["*"], v = k => (t.match(new RegExp("\\|\\s*" + k + "\\s*=[ \\t]*([^\\n|]*)")) || [, ""])[1].trim();
      const eng = v("w-engine_S_F"), F = (v("agent_S_F") || eng).split(";").map(s => s.trim()).filter(Boolean); if (!F.length) continue;   // Bangboo
      const ids = F.map(f => wikiName[key(f)] || (eng ? 0 : wikiName[key(full(f) || "")]) || 0); if (ids.includes(0)) { console.log("  unknown on", p.title, F.filter((f, i) => !ids[i])); continue; }
      const re = /^(Exclusive Rescreening|W-Engine Reverberation)/.test(p.title); B.push([eng ? (re ? 103 : 3) : re ? 102 : 2, when(v("time_start")), v("time_start_offset") ? 1 : 0, when(v("time_end")), ids]);
    }
  }
  B.sort((a, b) => a[1].localeCompare(b[1]) || a[0] - b[0]);
  // the same as before: leave the file alone. Much shorter than before: something is wrong with the sources, so keep the old one
  const old = (() => { try { return new Function("window", fs.readFileSync(OUT, "utf8") + ";return window.ZZZ_LISTS")({}); } catch (e) { return null; } })(), all = Object.fromEntries(Object.entries(items).map(([id, x]) => [id, [x.n, x.k, x.q, ...x.p]]));
  if (old && JSON.stringify([old.items, old.banners]) === JSON.stringify([all, B])) return console.log("nothing new");
  if (old && (Object.keys(all).length < Object.keys(old.items).length || B.length < old.banners.length - 2)) throw new Error("fewer items or banners than before");
  const js = `// Made by tools/zzz-lists.js, from the Zenless Zone Zero wiki and Enka.Network. Don't edit by hand.
// items: number: [name, kind (a agent, w W-Engine, b Bangboo), rank (5 = S, 4 = A, 3 = B), small picture, large picture]
// banners: [channel, start, 1 when that start is China time everywhere (else the server's own time), end (server's own time), featured S-Ranks]
window.ZZZ_LISTS=${JSON.stringify({ made: new Date().toISOString().slice(0, 16).replace("T", " "), items: all, banners: B }).replace(/("\d+":\[")/g, "\n$1").replace(/(\[\d+,"2)/g, "\n$1")};\n`;
  fs.writeFileSync(OUT, js); console.log(Object.keys(items).length, "items,", B.length, "banners,", Math.round(js.length / 1024) + " KB; newest banner", B.at(-1)[1]);
})().catch(e => { console.error("STOPPED:", e.message); process.exit(1); });
