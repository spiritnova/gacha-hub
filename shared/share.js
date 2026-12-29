// The hub's part of the share card (shared/share-card.js draws it, and is a copy of the WuWa app's). Loaded last on a tracker's page.
// A game's TRACK.share says: look, game, half (what a lost and a won one are called), hero(r) and face(r) (which pictures), odds(p): { rate, cap, half } for the luck, or null
// Browsers don't let a page save a picture made from files on disk, so gacha-hub.ps1 keeps the ones this needs as text in data/pics.
const picGot = {}, picLoad = {}; window.__pic = (k, d) => { picGot[k] = d; };
const picImg = k => picLoad[k] = picLoad[k] || loadJs("data/pics/" + k + ".js").catch(() => { }).then(() => new Promise(ok => { if (!picGot[k]) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = picGot[k]; }));
// The share of players who'd have fewer 5-stars than you after as many pulls; the same number counts half.
// o: rate(k) = the chance on the k-th pull since the last one, cap, half = the chance in % that it's the featured one (the next one is, after a lost one)
function luckOf(o, n, want) {
  if (!n) return null; const K = o.cap, S = want + 2, win = (o.half || 100) / 100, r = Array.from({ length: K + 1 }, (_, k) => k >= K ? 1 : o.rate(k)); let d = new Float64Array(S * 2 * K); d[0] = 1;   // [copies][sure][pity]; the last row = more than you
  for (let i = 0; i < n; i++) { const e = new Float64Array(d.length);
    for (let c = 0; c < S; c++) for (let g = 0; g < 2; g++) for (let k = 0; k < K; k++) { const j = (c * 2 + g) * K + k, m = d[j]; if (!m) continue; const p = r[k + 1], w = g ? p : p * win; if (p < 1) e[j + 1] += m * (1 - p); e[Math.min(S - 1, c + 1) * 2 * K] += m * w; if (p > w) e[(c * 2 + 1) * K] += m * (p - w); }
    d = e; }
  let less = 0, same = 0; for (let j = 0; j < d.length; j++) { const c = Math.floor(j / (2 * K)); if (c < want) less += d[j]; else if (c === want) same += d[j]; } return less + same / 2;
}
{
  const G = T.share, R5 = RANK[5], hubName = () => { try { const P = JSON.parse(store.get("wuwa.profiles")) || {}, L = arr(P.list), p = L.find(x => x.id === P.cur) || L[0] || { id: "p1" }; return ((JSON.parse(store.get("hub.gp." + p.id)) || {})[T.id] || {}).name || ""; } catch (e) { return ""; } };
  SHARE.say = toast; SHARE.name = { get: () => { const v = store.get(T.key + ".share"); return v != null ? v : hubName(); }, set: v => store.set(T.key + ".share", v) };
  const fives = p => p.five.slice().reverse().map(r => ({ n: r.n, item: isCh(r) ? 0 : 1, pity: r.at, tier: tierOf(r.at, p.R.cap), st: r.st || "", up: r.up, raw: { ...r, q: 5 } }));
  const css = s => getComputedStyle(s).fontFamily, OFF = "Some pictures aren't ready yet. Press Update pulls once to get them.";
  // the big picture: the first one that's there
  const big = async r => { for (const [k, face] of G.hero(r)) { const img = D.art[k] && await picImg(k); if (img) return { img, face, item: isCh(r) ? 0 : 1, solid: !!G.solid }; } return { img: null }; };
  SHARE.get = async pick => {
    const p = cur(), R = p.R, five = fives(p), half = G.half(R), h = scHero(five, pick, R5, half ? { won: half[0], lost: half[1], guar: "Guaranteed" } : {}), at = (G.featOnly && R.feat ? p.five.filter(x => x.up) : p.five).map(x => x.at), o = G.odds(p), lp = o && luckOf(o, p.n, R.feat || R.half ? p.five.filter(x => x.up).length : p.five.length); let off = false;
    await Promise.all(five.slice(0, 39).map(async r => { for (const [k, crop] of G.face(r.raw)) { if (!D.art[k]) continue; r.img = await picImg(k); r.crop = crop; if (!r.img) off = true; break; } }));
    if (h) { Object.assign(h, await big(h.r.raw)); if (!h.img) off = true; }
    return { look: T.id, game: G.game, app: "Gacha Hub", icon: await picImg("icon"), title: R.name, rank: R5, head: css($("ovTitle")), body: css(document.body), half: half ? half[2] : "", five, hero: h, pulls: many(p.n, "pull"),
      stats: [[fmt(p.n), p.n === 1 ? "Pull" : "Pulls"], [String(p.five.length), R5 + " pulled", 1], [at.length ? avgOf(at).toFixed(1) : "-", G.featOnly && R.feat ? "Avg featured pity" : `Avg ${R5} pity`], half ? [p.won + p.lost ? `${p.won} of ${p.won + p.lost}` : "-", half[2] + "s won"] : [fmt(p.four.length), RANK[4] + " pulled"]],
      luck: lp != null ? { pct: lp } : scPity(at, five.length, R5, p.n),
      wait: p.far ? null : [p.c5, R.cap, R.cap - p.c5 === 1 ? "The next pull" : `Within ${R.cap - p.c5} pulls`],
      date: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }), note: off ? OFF : "" };
  };
  // a click on someone in Recent Pulls
  SHARE.one = async r => {
    const p = pools.find(x => x.id === r.id), R = p.R, five = r.q === 5, x = five && p.five.find(y => y.i === r.no - 1), lost = five && R.feat && !x.up, o = five && !lost && G.odds(p), h = { n: r.n, ...await big(r) }, k = five ? p.five.indexOf(x) : 0, skip = k > 0 && x.gap && x.gap !== x.at;   // lost: on a banner that counts to the featured one, it didn't end the count
    return { look: T.id, game: G.game, app: "Gacha Hub", icon: await picImg("icon"), title: R.name, head: css($("ovTitle")), body: css(document.body), hero: h,
      one: { n: r.n, q: r.q, rank: T.rankMark[r.q], tag: r.tag ? tagOf(r) : "", st: r.tag, pity: r.pity, cap: five ? R.cap : 10, half: o ? scHalf(o.rate, o.cap) : 0, soon: o ? scSoon(o.rate, o.cap, r.pity) : null, of: `${R.feat ? "featured " : ""}${R5}${T.id === "zzz" ? "s" : " pulls"}`,
        facts: [[scDay(r.t), "Pulled on"], ["#" + fmt(r.no), T.id === "zzz" ? "Channel pull" : "Banner pull"], skip && [many(x.gap, "pull"), "After " + p.five[k - 1].n], [scNth(allRows, r), "Copy pulled"]].filter(Boolean) },
      note: h.img ? "" : OFF };
  };
  $("ovShare").innerHTML = SC_SHARE + "Share"; $("ovShare").onclick = () => { const p = cur(); shareOpen(p.R.name, scPeople(fives(p))); };
  $("recent").addEventListener("click", e => { const c = e.target.closest(".cell"), r = c && cur().rows[c.dataset.i]; if (r) { tipHide(); shareOpen(r.n + DOT + r.pool, [], r); } });
}
