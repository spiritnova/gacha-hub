// How the hub reads this tracker's data file (see READ in ../hub.html); lists.js and rules.js come before it
READ.zzz = (d, g) => {
  const B = dir(g.data).replace(/data\/$/, ""), art = (k, n) => d.art && d.art[k + "-" + keyOf(n)] && B + d.art[k + "-" + keyOf(n)] || "", five = [], bars = [], recs = id => arr(d.pools && d.pools[id] && d.pools[id].records); let pulls = 0, last = "";
  ZZZ_ORDER.forEach(id => { const c = zzzCalc(id, recs(id), d.region); pulls += c.n; if (c.last > last) last = c.last; if (c.n) bars.push({ l: c.R.name, n: c.c5, cap: c.R.cap });
    c.five.forEach(x => five.push({ n: x.n, t: x.t, at: x.at, cap: c.R.cap, w: x.k !== "a", rank: "S-Rank", pic: art("s", x.k === "b" && Object.values(ZZZ_LISTS.items).some(i => i[1] === "a" && i[0] === x.n) ? x.n + " boo" : x.n), card: x.k === "a" ? art("l", x.n) : "" })); });
  const faces = [...new Set(ZZZ_ORDER.flatMap(recs).filter(r => r.k === "a").map(r => r.n))].filter(n => art("s", n)).sort().map(n => ({ n, pic: art("s", n) }));
  const top = five.filter(x => x.card).sort((a, b) => b.t.localeCompare(a.t))[0];
  return { uid: d.uid, faces, face: n => art("s", n), pulls, five, bars, last, top, cover: top && top.card, pos: "50% 6%", logo: `<img class="zl" src="${esc(B)}data/look/logo.png" alt="Zenless Zone Zero">` };
};
window.__zzz = d => { OUT.zzz = d; };
