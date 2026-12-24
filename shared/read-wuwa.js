// How the hub reads the WuWa app's data file (see READ in hub.html)
READ.wuwa = (d, g) => {
  const pools = arr(d.accounts && d.accounts[d.player] && d.accounts[d.player].pools), B = dir(g.data), five = [], bars = []; let pulls = 0, last = "";
  const art = (n, k) => { const a = arr(d.arts).find(a => keyOf(a.name) === keyOf(n)); return a && a[k]; };
  const icon = n => (d.icons || {})[keyOf(String(n).replace(/&/g, "and"))];   // its picture names spell out "&"
  const NAME = { 1: "Featured Resonator", 2: "Featured Weapon", 3: "Standard Resonator", 4: "Standard Weapon" };
  pools.forEach(p => { let c = 0; arr(p.records).forEach(r => { c++; pulls++; if (r.t > last) last = r.t; if (r.q === 5) { five.push({ n: r.n, t: r.t, at: c, cap: p.type === 5 ? 50 : 80, w: /weapon/i.test(r.k), pic: icon(r.n) && B + icon(r.n), card: art(r.n, "po") && B + art(r.n, "po") }); c = 0; } }); if (NAME[p.type]) bars.push({ l: NAME[p.type], n: c, cap: 80 }); });
  const faces = [...new Set(pools.flatMap(p => arr(p.records)).filter(r => !/weapon/i.test(r.k)).map(r => r.n))].filter(icon).sort().map(n => ({ n, pic: B + icon(n) }));
  const splash = n => art(n, "sp"), top = five.filter(x => !x.w && splash(x.n)).sort((a, b) => b.t.localeCompare(a.t))[0];
  return { uid: d.player, faces, face: n => icon(n) && B + icon(n), pulls, five, bars, last, top, cover: top && B + splash(top.n), pos: "50% 22%", logo: `<img class="wl" src="${esc(B)}official/theme/logo.png" alt="Wuthering Waves">` };
};
window.__wuwaData = d => { OUT.wuwa = d; };
