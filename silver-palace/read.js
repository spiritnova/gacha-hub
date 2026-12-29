// How the hub reads this tracker's data file (see READ in ../hub.html); rules.js comes before it
READ.sp = (d, g) => {
  const B = dir(g.data).replace(/data\/$/, ""), five = [], bars = []; let pulls = 0, last = "";
  SP_ORDER.forEach(id => { const p = d.pools && d.pools[id], c = spCalc(id, arr(p && p.records)); pulls += c.n; if (c.last > last) last = c.last; if ((c.n || id !== "1002") && !(c.R.limit && c.R.cap - c.c5 > c.R.limit - c.n)) bars.push({ l: c.R.name, n: c.c5, cap: c.R.cap });
    c.five.forEach(x => { const k = keyOf(x.n), a = d.art && (d.art["face-" + k] || d.art["motive-" + k]); five.push({ n: x.n, t: x.t, at: x.at, cap: c.R.cap, w: x.k !== "Character", pic: a && B + a, card: d.art && d.art["card-" + k] && B + d.art["card-" + k] }); }); });
  const faces = [...new Set(five.concat(...SP_ORDER.map(id => arr(d.pools && d.pools[id] && d.pools[id].records))).filter(r => r.k === "Character" || r.w === false).map(r => r.n).concat(store.get("hub.sp.me") === "Hugin" ? "Hugin" : "Munin"))]   /* and the Detective you play */.filter(n => d.art && d.art["face-" + keyOf(n)]).sort().map(n => ({ n, pic: B + d.art["face-" + keyOf(n)] }));
  const top = five.filter(x => !x.w && d.art && d.art["card-" + keyOf(x.n)]).sort((a, b) => b.t.localeCompare(a.t))[0];
  return { uid: d.uid, faces, face: n => d.art && d.art["face-" + keyOf(n)] && B + d.art["face-" + keyOf(n)], pulls, five, bars, last, top, cover: top && B + d.art["card-" + keyOf(top.n)], pos: "50% 30%;--w:112%", logo: `<img src="${esc(B)}data/look/logo.svg" alt="Silver Palace">` };
};
window.__sp = d => { OUT.sp = d; };
