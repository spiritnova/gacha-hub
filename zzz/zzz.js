// Zenless Zone Zero's part of the tracker: its channels in words, its pictures and its collection. The page itself is shared/tracker.js.
// Everything is worked out from data/data.js, which gacha-hub.ps1 writes.
const isCh = r => r.k === "a", within = n => n <= 1 ? "Next pull" : `Within ${n} pulls`, odds = R => `${R.half}/${100 - R.half}`, aWhat = R => R.what === "Agent" ? "an S-Rank Agent" : R.what ? "an S-Rank " + R.what : "an S-Rank";
const softTxt = "Players see S-Ranks come much more often from about pull 74. The game itself doesn't mention it.", early = "Pulls from before your first saved one aren't counted, so the real count can be higher.";
const nowDay = new Date().toISOString().slice(0, 10), started = new Set(ZZZ_LISTS.banners.filter(b => b[1].slice(0, 10) <= nowDay).flatMap(b => b[4])), STANDARD = ["Nekomata", "Soldier 11", "Koleda", "Lycaon", "Grace", "Rina", "Pyrois"];   // S-Ranks that are never featured. Pyrois comes with the story
const STANDARD_W = ["Steel Cushion", "The Brimstone", "Hellfire Gears", "The Restrained", "Fusion Compiler", "Weeping Cradle", "Sol Exuvia"];
const itemsOf = k => Object.entries(ZZZ_LISTS.items).filter(([, x]) => x[1] === k && x[2] > 3), rosterOf = (k, always) => () => itemsOf(k).filter(([i, x]) => x[2] < 5 || !always || always.includes(x[0]) || started.has(+i)).map(([, x]) => ({ n: x[0], k, q: x[2] }));
const AGENTS = new Set(itemsOf("a").map(([, x]) => x[0])), picName = x => x.k === "b" && AGENTS.has(x.n) ? x.n + " boo" : x.n;   // one Bangboo shares its name with an Agent
window.TRACK = {
  first: { lead: "The game only keeps the last six months or so. What the hub has read once stays for good.",
    steps: ["Start Zenless Zone Zero, open Signal Search, then its history. Wait until the list shows.", "Press the button below. If your browser asks to open Windows PowerShell, allow it."],
    more: "Coming from another tracker? Export your pulls there and drop the file onto <code>Zenless Zone Zero.bat</code> in the Gacha Hub folder. It takes rng.moe and UIGF files." },
  id: "zzz", key: "hub.zzz", cb: "__zzz", ranks: { 5: "S-Rank", 4: "A-Rank", 3: "B-Rank" }, rankMark: { 5: "S-Rank", 4: "A-Rank" }, rankSay: { 5: "S-Rank", 4: "A-Rank" },
  order: ZZZ_ORDER, quiet: ["102", "103"], calc: (id, recs) => zzzCalc(id, recs, D.region), q: r => r.l, isCh, goal: () => "S-Rank",
  tagOf: r => r.tag === "guar" ? "Guaranteed" : (r.tag === "won" ? "Won " : "Lost ") + odds(ZZZ_RULES[r.id]),
  pic: r => ({ pic: art("s", picName(r)) || "", wp: !isCh(r) }),
  bannerArt(p) {
    const all = p.five.slice().reverse().sort((a, b) => b.up - a.up).concat(p.four.slice().reverse()), wantCh = p.R.what !== "W-Engine" && p.R.what !== "Bangboo", x = all.find(r => isCh(r) === wantCh && art(wantCh ? "l" : "s", picName(r)));
    return x ? `<img class="art ${wantCh ? "zc" : "zi"}" src="${esc(art(wantCh ? "l" : "s", picName(x)))}" alt="" loading="lazy">` : "";
  },
  bannerTip(p) {
    const R = p.R, left = R.cap - p.c5, row = (l, v) => `<div><span>${l}</span><b>${v}</b></div>`;
    return `<div class="bt-h"><b>${esc(R.name)}</b></div><div class="bt-pity">${row(`S-Rank${R.what ? " " + R.what : ""}`, within(left)) + (R.half ? row("Featured one", within(p.sure ? left : left + R.cap)) : "") + row("A-Rank or better", within(10 - p.c4))}
      <small>${R.half ? (p.sure ? "Your last S-Rank wasn't the featured one, so the next one is." : `Your next S-Rank is the featured one ${R.half}% of the time. If it isn't, the one after that is.`) + (R.once ? " The first S-Rank of every run is always the one you picked." : "") + " " : ""}${id5(p)}The count carries over to the next channel of this kind.${p.five.length ? "" : " " + early}</small></div>`;
  },
  foot(p) { const left = p.R.cap - p.c5; return `S-Rank guaranteed ${left <= 1 ? "<b>next pull</b>" : `within <b>${left} pulls</b>`}${p.R.half && p.sure ? `${DOT}<b>it'll be the featured one</b>` : ""}`; },
  meters(p) {
    const R = p.R, left = R.cap - p.c5, at = p.five.map(x => x.at), a = avgOf(at), f = p.won + p.lost, rate = p.n ? p.five.length / p.n * 100 : 0, exp = 100 / R.all5;
    return meter("Average S-Rank Pity", a == null ? "???" : a.toFixed(2), a == null ? 0 : (1 - (a - 1) / (R.cap - 1)) * 100, bestWorst(at), 0, "", `How many pulls your S-Ranks on this channel took, on average. Lower is luckier.\n\nThe average is about ${Math.round(exp)} pulls.`)
      + meter("Pull Ratio", p.five.length ? rate.toFixed(2) + "%" : "???", rate / (R.all5 * 1.5) * 100, p.five.length ? `${p.five.length} in ${many(p.n, "pull")}` : NONE, 0, "", `The share of your pulls on this channel that were S-Rank. Higher is luckier.\n\nThe average is ${R.all5}%, guarantee included. The bar is full at ${(R.all5 * 1.5).toFixed(1)}%.`)
      + (R.half ? meter(`${odds(R)} Wins`, f ? (p.won / f * 100).toFixed(1) + "%" : "???", f ? p.won / f * 100 : 0, f ? `${p.won} won${DOT}${p.lost} lost` : NONE, 0, "", `How often you got the featured S-Rank when it wasn't guaranteed. The odds are ${R.half}%.\n\nAfter a lost one the next S-Rank is always the featured one, so that one isn't counted here.`) : "")
      + meter("Guarantee", `${p.c5}/${R.cap}`, p.c5 / R.cap * 100, `${many(left, "pull")} until ${aWhat(R)} is certain`, 1, "", `From the game's rules: ${aWhat(R)} within ${R.cap} pulls.${p.R.half ? p.sure ? "\n\nThe next one is the featured one." : `\n\nThe featured one is certain within ${left + R.cap} pulls.` : ""}${R.soft ? "\n\n" + softTxt : ""}${p.five.length ? "" : "\n\n" + early}`);
  },
  // the share card (shared/share.js). No luck for reruns and the Stable Channel: their first S-Rank has rules of its own
  share: {
    look: "zzz", game: "Zenless Zone Zero", half: R => R.half ? [`Won ${odds(R)}`, `Lost ${odds(R)}`, odds(R)] : null,
    face: r => [["s-" + keyOf(picName(r))]], hero: r => isCh(r) ? [["l-" + keyOf(r.n), .16], ["s-" + keyOf(r.n), .4]] : [["s-" + keyOf(picName(r)), .4]],
    odds: p => p.R.once || p.id === "1" || !ZZZ_RULES[p.id] ? null : { rate: k => { const R = p.R.from ? p.R : ZZZ_RULES[3]; return Math.min(100, k < R.from ? R.base : R.base + R.step * (k - R.from + 1)) / 100; }, cap: p.R.cap, half: p.R.half }
  },
  kinds: {
    a: { plural: "Agents", all: true, has: isCh, roster: rosterOf("a", STANDARD), pic: x => art("l", x.n) || art("s", x.n), badge: x => "M" + Math.min(6, x.c - 1), pips: x => [Math.min(6, x.c - 1), 6], extra: x => Math.max(0, x.c - 7) },
    w: { plural: "W-Engines", all: true, has: x => x.k === "w" && x.q > 3, roster: rosterOf("w", STANDARD_W), item: true, pic: x => art("s", x.n), badge: x => "P" + rankOf(x), pips: x => [rankOf(x), 5], extra: x => x.c - rankOf(x) },
    b: { plural: "Bangboo", all: true, has: x => x.k === "b" && x.q > 3, roster: rosterOf("b"), item: true, pic: x => art("s", picName(x)), badge: x => "x" + x.c }
  },
  coHelp: "Counted from your pulls. Agents from the story or an event aren't in the history, and neither are pulls the game had deleted before you first saved them. Add those with Edit: click it, then a card.\n\nM2 means two Mindscape Cinemas. P1 to P5 is a W-Engine's Phase: your pulls can't tell if you overclocked it, so every copy counts apart until you set it.\n\nYour changes are kept in this browser. Backup saves them to a file.",
  // what the Collection's Edit, the Inventory and the Pull Planner need to know (shared/collection.js and planner.js)
  own: {
    off: () => ZZZ_CLOCK[D.region] == null ? -new Date().getTimezoneOffset() / 60 : ZZZ_CLOCK[D.region],
    kinds: {
      a: { type: "dup", lv: "M", what: "Mindscape Cinema", say: i => i ? "Mindscape Cinema " + i : "Owned, no Mindscape Cinema yet", tip: "Set it to what the game shows. Copies you pull after this are added on top." },
      w: { type: "rank", lv: "P", what: "Phase", say: i => i > 1 ? `Overclocked to Phase ${i} (uses ${i - 1} more ${i === 2 ? "copy" : "copies"})` : "One copy, not overclocked", tip: "How far you overclocked your main copy.", spare: "Other copies of it that you still have." },
      b: { type: "count", tip: "How many you got in all, the first one included." }
    },
    price: 160, day: 60, resPrice: 20, usual: { res: 1.2, fad: 17 },
    coins: {
      poly: { l: "Polychrome" }, mono: { l: "Monochrome", tip: "It trades 1:1 for Polychrome, so the Planner counts it the same way." },
      tape: { l: "Encrypted Master Tape", tip: "For the Exclusive and W-Engine Channels and their reruns. Normal Master Tapes don't work there, so don't add them." },
      res: { l: "Residual Signal", tip: "20 buys a tape in the Signal Shop, with no limit.\n\nIt keeps up by itself: what your new pulls give is added for you." },
      fad: { l: "Fading Signal", tip: "90 buys a tape in the Signal Shop, up to 5 a month. Every B-Rank W-Engine gives 20.\n\nIt keeps up by itself: what your new pulls give is added for you." }
    },
    sub: { name: "Inter-Knot Membership", day: 90, once: 300, tip: "It gives 90 Polychrome a day for 30 days, and 300 Monochrome each time you buy it.\n\nType the days left once: it counts down by itself. Leave it empty if you don't have one." },
    shop: { name: "Signal Shop this month", what: "Tapes bought with Fading Signal", max: 5, price: 90, tip: "The shop sells 5 Encrypted Master Tapes a month for Fading Signal, so the Planner only counts the ones still left. It goes back to 0 by itself every month." },
    // g more copies of someone you have c of
    goals: [
      { kind: "a", what: "Agent", max: c => Math.max(1, 7 - c), short: (g, c) => "M" + Math.min(6, c + g - 1), name: (g, c, who) => (who || "the featured Agent") + (c + g > 1 ? " at M" + Math.min(6, c + g - 1) : "") },
      { kind: "w", what: "W-Engine", max: c => Math.max(1, 5 - c), short: (g, c) => "P" + Math.min(5, c + g), name: (g, c, who) => (who || "the featured W-Engine") + (c + g > 1 ? " at P" + Math.min(5, c + g) : "") }
    ],
    pools: re => (re ? ["102", "103"] : ["2", "3"]).map(id => [id, ZZZ_RULES[id]]),
    // on now or announced, in the game's order. An Agent and their W-Engine are at the same place
    banners: id => ZZZ_LISTS.banners.filter(b => b[0] === +id && b[3] >= srvTxt(Date.now())).flatMap(b => b[4].map(i => ({ n: ZZZ_LISTS.items[i][0], from: zzzFrom(b, D.region), end: b[3] }))),
    // first: the S-Rank you pick is still to come in this run. off: pulls you save on this run's first ten (8 tapes instead of 10)
    start: id => {
      const R = ZZZ_RULES[id], p = pools.find(x => x.id === id), now = zzzRuns(id, srvTxt(Date.now()), D.region)[0], inRun = r => !!now && zzzRuns(id, r.t, D.region).some(b => b[1] === now[1]), rows = R.once && p ? p.rows.filter(inRun) : [], same = {}; rows.forEach(r => { same[r.t] = (same[r.t] || 0) + 1; });
      return { pity: p ? p.c5 : 0, sure: !!(p && p.sure), first: !!R.once && !rows.some(r => r.q === 5), off: R.once && !Object.values(same).some(n => n >= 10) ? 2 : 0 };
    },
    // Residual and Fading Signal by the game's rules. rows: oldest first; have: copies you already had
    earn(rows, have) {
      const n = { ...have }, o = { res: 0, fad: 0 }; rows.forEach(r => {
        if (r.k === "a") { const c = n[r.id] = (n[r.id] || 0) + 1; if (r.on && c > 1) o.res += r.q === 5 ? c > 7 ? 100 : 40 : c > 7 ? 20 : 8; }
        else if (r.k === "w" && r.on) { if (r.q === 3) o.fad += 20; else o.res += r.q === 5 ? 40 : 8; } }); return o;
    },
    about: (R, W) => `An S-Rank comes within ${R.cap} pulls. ${R.once ? "The first one of every run is the one you pick. After that it" : "It"}'s the featured one ${R.half}% of the time, and if it isn't, the next one is.${W ? ` For the W-Engine that's ${W.cap} pulls and ${W.half}%. Both use the same tapes, so the chance is for getting both with all your pulls together.` : ""}\n\nOfficial odds: ${R.base}% a pull, ${R.all5}% on average with the guarantee${W ? ` (W-Engines ${W.base}% and ${W.all5}%)` : ""}. The game doesn't say how the odds climb before the guarantee, so this uses a climb from about pull ${R.from}${W ? ` (W-Engines ${W.from})` : ""} that fits the official average.`
  }
};
function id5(p) { return p.id === "5" ? "You always get the S-Rank Bangboo you picked. " : p.id === "1" ? "Your very first S-Rank here comes within 50 pulls. " : ""; }
