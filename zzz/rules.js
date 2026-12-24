// Zenless Zone Zero's channels, from the game's own Signal Search details as the wiki quotes them (checked 24 Dec 2026).
// cap: S-Rank guarantee. half: the chance in % that an S-Rank is a featured one; after one that isn't, the next is. all5: the game's overall S-Rank chance in %, guarantee included.
// soft: from here players see S-Ranks come much more often. The game doesn't mention it, and for the channels with 80 there's no good number.
// base, from, step: the chance of one pull in %, and a climb from pull `from` (+step% each) that gives the official all5. The game publishes base and all5, not the climb.
// once: the first S-Rank of every run is the one you picked, and doesn't touch the usual guarantee.
window.ZZZ_RULES = {
  2: { name: "Exclusive Channel", what: "Agent", cap: 90, soft: 74, half: 50, all5: 1.6, base: 0.6, from: 74, step: 6 },
  3: { name: "W-Engine Channel", what: "W-Engine", cap: 80, half: 75, all5: 2, base: 1, from: 65, step: 6 },
  102: { name: "Exclusive Rescreening", what: "Agent", cap: 90, soft: 74, half: 50, all5: 1.6, base: 0.6, from: 74, step: 6, once: true },
  103: { name: "W-Engine Reverberation", what: "W-Engine", cap: 80, half: 75, all5: 2, base: 1, from: 65, step: 6, once: true },
  1: { name: "Stable Channel", what: "", cap: 90, soft: 74, all5: 1.6 },
  5: { name: "Bangboo Channel", what: "Bangboo", cap: 80, all5: 2 }
};
window.ZZZ_ORDER = ["2", "3", "102", "103", "1", "5"];
window.ZZZ_CLOCK = { prod_gf_eu: 1, prod_gf_us: -5, prod_gf_jp: 8, prod_gf_sg: 8 };   // the servers' clocks, hours from UTC
// when a run starts (server time, like the pulls). Some start at the same moment everywhere, given in China's time
window.zzzFrom = (b, region) => b[2] ? new Date(Date.parse(b[1].replace(" ", "T") + ":00Z") + ((ZZZ_CLOCK[region] == null ? 8 : ZZZ_CLOCK[region]) - 8) * 36e5).toISOString().slice(0, 16).replace("T", " ") : b[1];
// the runs that were on at a moment
window.zzzRuns = (id, t, region) => ZZZ_LISTS.banners.filter(b => b[0] === +id && t >= zzzFrom(b, region) && t.slice(0, 16) <= b[3]);
const zzzEver = new Set(ZZZ_LISTS.banners.flatMap(b => b[4]).map(i => ZZZ_LISTS.items[i][0]));   // S-Ranks that were ever featured
// walks one channel's pulls (oldest first) and works out where its guarantees stand
window.zzzCalc = function (id, recs, region) {
  const R = ZZZ_RULES[id] || { name: "Channel " + id, what: "", cap: 90, all5: 1.6 }, five = [], four = [], did = new Set;
  let c5 = 0, c4 = 0, won = 0, lost = 0, sure = false;
  recs.forEach((r, i) => {
    c5++; c4++;
    if (r.l === 5) {
      let st = "", up = false;
      if (R.half) {
        const runs = zzzRuns(id, r.t, region); up = runs.length ? runs.some(b => b[4].some(x => ZZZ_LISTS.items[x][0] === r.n)) : zzzEver.has(r.n) || !Object.values(ZZZ_LISTS.items).some(x => x[0] === r.n);   // newer than this list: anything that isn't one of the standard ones
        const run = R.once && runs.length && runs[0][1];
        if (run && !did.has(run)) { did.add(run); st = "guar"; }
        else { st = !up ? "lost" : sure ? "guar" : "won"; sure = !up; if (st === "won") won++; else if (st === "lost") lost++; }
      }
      five.push({ ...r, i, at: c5, up, st }); c5 = 0; c4 = 0;
    } else if (r.l === 4) { four.push({ ...r, i, at: c4 }); c4 = 0; }
  });
  return { id, R, n: recs.length, c5, any5: c5, c4, five, four, won, lost, sure, last: recs.length ? recs[recs.length - 1].t : "" };
};
