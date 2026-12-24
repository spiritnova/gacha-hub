// Silver Palace banner rules, from the in-game "View Details" pages (checked 24 Dec 2026) and the
// developers' letter of 19 Dec 2026: https://silverpalace.elementagames.com/en-us/newsDetail?id=376
// soft: the pull from which the odds rise, top: the chance in % on the last pull before the guarantee (featured one on limited banners).
// The letter doesn't say how much they rise per pull. It names no rise for the Debut banner.
// cap: 5-star guarantee. feat: the guarantee is for the featured one, and only the featured one resets it.
// On those banners a 5-star is a 50/50 (0.8% base chance, 0.4% for the featured one). The rules mention no guarantee after a lost one.
// avg: 1 / the game's overall chance (guarantees included). src "fan" = not checked against the game (only a banner this file doesn't know).
window.SP_RULES = {
  2001: { name: "Limited-Time Repertoire", what: "character", shot: "Judgement Shots", cap: 100, soft: 66, top: 30, feat: true, all5: 1.63, feat5: 1.4 },
  3001: { name: "Limited-Time Monologue", what: "Motive", shot: "Deduction Shots", cap: 80, soft: 66, top: 14.4, feat: true, all5: 1.75, feat5: 1.5 },
  4001: { name: "Debut Performance", what: "character", shot: "Simulation Shots", cap: 50, limit: 50, all5: 2.4 },
  1001: { name: "Standard Repertoire", what: "character", shot: "Simulation Shots", cap: 80, soft: 66, top: 35.8, all5: 1.8 },
  1002: { name: "Standard Monologue", what: "Motive", shot: "Simulation Shots", cap: 80, soft: 66, top: 35.8, all5: 1.8 }
};
window.SP_ORDER = ["2001", "3001", "4001", "1001", "1002"];
// level: 0 = 3-star, 1 = 4-star, 2 = featured 4-star, 3 = 5-star, 4 = featured 5-star
window.spStars = l => l >= 3 ? 5 : l >= 1 ? 4 : 3;
// walks one banner's pulls (oldest first) and works out where every guarantee stands
window.spCalc = function (id, recs) {
  const R = window.SP_RULES[id] || { name: "Banner " + id, what: "item", cap: 80, src: "fan" }, five = [], four = [];
  let c5 = 0, any5 = 0, c4 = 0, f4 = 0, won = 0, lost = 0;
  recs.forEach((r, i) => {
    c5++; any5++; c4++; f4++;
    const s = window.spStars(r.l);
    if (s === 5) { const up = r.l === 4; five.push({ ...r, i, at: c5, gap: any5, up }); any5 = 0; c4 = 0; const st = !R.feat ? "" : !up ? "lost" : c5 >= R.cap ? "guar" : "won"; five[five.length - 1].st = st; if (st === "won") won++; else if (st === "lost") lost++; if (up || !R.feat) c5 = 0; }
    else if (s === 4) { four.push({ ...r, i, at: c4, up: r.l === 2 }); c4 = 0; if (r.l === 2) f4 = 0; }
  });
  return { id, R, n: recs.length, c5, any5, c4, f4, five, four, won, lost, last: recs.length ? recs[recs.length - 1].t : "" };
};
