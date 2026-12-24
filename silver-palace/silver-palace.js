// Silver Palace's part of the tracker: its banner rules in words, its pictures and its collection. The page itself is shared/tracker.js.
// Everything is worked out from data/data.js, which gacha-hub.ps1 writes.
const ROSTER = { 5: ["Cinderella", "Red Rose", "Cynthia II", "Gratia", "Rex", "Tinsley", "Morgane", "Munin", "Hugin"],
  4: ["Alf", "Argos", "Bentham", "Captain Kaboom", "Cordelia", "Feys", "Firtho", "Grimm", "Gucia", "Lorin", "Skink", "Susan"] };
// characters the wiki has no avatar for: where the face is on their card (% from the left, % from the top)
const FACE = { skink: [50, 18], cordelia: [38, 24], feys: [52, 18.5], susan: [57, 18.5], tinsley: [48, 19.5], morgane: [54, 19] };
const isCh = r => r.k === "Character", softTxt = R => R.soft ? `The odds of ${R.feat ? "the featured" : "a"} 5${STAR} rise with every pull from pull ${R.soft}, up to ${R.top}% on pull ${R.cap - 1}.` : "";
window.TRACK = {
  id: "sp", key: "hub.sp", cb: "__sp", ranks: { 5: "5" + STAR, 4: "4" + STAR, 3: "3" + STAR }, rankMark: { 5: STAR.repeat(5), 4: STAR.repeat(4) }, rankSay: { 5: "5 stars", 4: "4 stars" },
  order: SP_ORDER, calc: spCalc, q: r => spStars(r.l), isCh, tags: { won: "Won 50/50", lost: "Lost 50/50", guar: "Guaranteed" }, goal: p => `${p.R.feat ? "Featured 5" : "5"}${STAR}`,
  pic: r => { const f = art(isCh(r) ? "face" : "motive", r.n), c = !f && isCh(r) && art("card", r.n); return { pic: f || c || "", crop: c ? FACE[keyOf(r.n)] || [50, 18] : null, wp: !isCh(r) }; },
  bannerArt(p) {
    const last = p.five.filter(isCh).sort((a, b) => a.up - b.up || a.i - b.i).pop() || p.four.filter(isCh).pop();
    if (/Monologue/.test(p.R.name)) { const m = p.five.concat(p.four).filter(x => !isCh(x)).reverse().find(x => art("motive", x.n)); if (m) return `<img class="art ph" src="${esc(art("motive", m.n))}" alt="" loading="lazy">`; }
    const src = last && (art("pose", last.n) || art("card", last.n)); return src ? `<img class="art ph" src="${esc(src)}" alt="" loading="lazy"${art("pose", last.n) ? "" : ' style="--y:12%"'}>` : "";
  },
  bannerTip(p) {
    const R = p.R, room = R.limit ? R.limit - p.n : 1e9, row = (l, v) => `<div><span>${l}</span><b>${v}</b></div>`, inn = n => n <= 1 ? "Next pull" : "Within " + n + " pulls";
    return `<div class="bt-h"><b>${esc(R.name)}</b></div><div class="bt-pity">${room <= 0 ? "" : row(`${R.feat ? "Featured 5" : "5"}${STAR} ${R.what}`, inn(R.cap - p.c5)) + (R.soft ? row("Rising odds", p.c5 >= R.soft - 1 ? "Now" : `In ${many(R.soft - p.c5, "pull")}`) : "") + row(`4${STAR} or better`, inn(10 - p.c4)) + (R.feat ? row(`Featured 4${STAR}`, inn(20 - p.f4)) : "")}
    <small>${R.soft ? softTxt(R) + " " : ""}${R.limit ? (room > 0 ? `${many(room, "pull")} left on this banner${R.cap - p.c5 > room ? ", so the guarantee won't come up again" : ""}.` : `You've used all ${R.limit} pulls of this banner.`) : R.feat ? `Only the featured 5${STAR} resets the count, and it carries over to the next banner of this type.` : "The count carries over."}${R.shot ? ` Uses ${esc(R.shot)}.` : ""}${R.src === "fan" ? ` The ${R.cap} here comes from fan guides, not from the game's own rules yet.` : ""}</small></div>`;
  },
  foot(p) { const R = p.R, left = R.cap - p.c5, room = R.limit ? R.limit - p.n : 1e9; return room <= 0 ? "No pulls left on this banner" : left > room ? `<b>${many(room, "pull")}</b> left on this banner` : `${R.feat ? "Featured 5" : "5"}${STAR} guaranteed ${left <= 1 ? "<b>next pull</b>" : `within <b>${left} pulls</b>`}`; },
  meters(p) {
    const R = p.R, left = R.cap - p.c5, room = R.limit ? R.limit - p.n : 1e9, src = R.src === "fan" ? "fan guides" : "the game's own rules", want = R.feat ? p.five.filter(x => x.up) : p.five, at = want.map(x => x.at), a = avgOf(at), exp = 100 / (R.feat ? R.feat5 : R.all5), f = p.won + p.lost, rate = p.n ? p.five.length / p.n * 100 : 0;
    return meter(R.feat ? "Average Featured Pity" : `Average 5${STAR} Pity`, a == null ? "???" : a.toFixed(2), a == null ? 0 : (1 - (a - 1) / (R.cap - 1)) * 100, bestWorst(at), 0, "", `How many pulls ${R.feat ? `it took to get from one featured 5${STAR} to the next` : `your 5${STAR}s on this banner took`}, on average. Lower is luckier.\n\nThe average is about ${Math.round(exp)} pulls, from ${src}.`)
      + meter("Pull Ratio", p.five.length ? rate.toFixed(2) + "%" : "???", rate / (R.all5 * 1.5) * 100, p.five.length ? `${p.five.length} in ${many(p.n, "pull")}` : NONE, 0, "", `The share of your pulls on this banner that were 5${STAR}. Higher is luckier.\n\nThe average is ${R.all5}%, from ${src}. The bar is full at ${(R.all5 * 1.5).toFixed(1)}%.`)
      + (R.feat ? meter("50/50 Wins", f ? (p.won / f * 100).toFixed(1) + "%" : "???", f ? p.won / f * 100 : 0, f ? `${p.won} won${DOT}${p.lost} lost` : NONE, 0, "", `How many of your 50/50s you won: the featured 5${STAR} instead of another one. The odds are 50%.\n\nLosing one doesn't reset your count to ${R.cap}. The next 5${STAR} is a 50/50 again, not a guaranteed one. A 5${STAR} from pull ${R.cap} is guaranteed, so it isn't counted here.`) : "")
      + meter("Guarantee", `${p.c5}/${R.cap}`, p.c5 / R.cap * 100, room <= 0 ? "No pulls left on this banner" : left > room ? `Won't come up again: ${many(room, "pull")} left on this banner` : `${many(left, "pull")} until ${R.feat ? "the featured" : "a"} 5${STAR} is certain`, 1, "", R.src === "fan" ? `The ${R.cap} here comes from fan guides, not from the game's own rules yet.` : `From the game's rules: a ${R.feat ? "featured " : ""}5${STAR} ${R.what} within ${R.cap} pulls.${R.soft ? "\n\n" + softTxt(R) : ""}`);
  },
  kinds: {
    ch: { plural: "Characters", all: true, has: isCh, roster: m => [5, 4].flatMap(q => ROSTER[q].filter(n => !m.has(n)).map(n => ({ n, k: "Character", q, c: 0 }))), pic: x => art("card", x.n), badge: x => "T" + Math.min(6, x.c - 1), pips: x => [Math.min(6, x.c - 1), 6], extra: x => Math.max(0, x.c - 7) },
    mo: { plural: "Motives", has: x => !isCh(x) && x.q > 3, item: true, pic: x => art("motive", x.n), badge: x => "x" + x.c }
  },
  // what duplicates gave, by the game's rules
  coChips(pools) { const n = {}; let shard = 0, grain = 0; pools.forEach(p => p.rows.forEach(r => { const c = n[r.n] = (n[r.n] || 0) + 1; if (r.q === 3) grain += 15; else if (isCh(r) && c >= 8) shard += r.q === 5 ? 40 : 8; else shard += r.q === 5 ? 15 : 3; })); return chip(shard, "Mind Shards") + chip(grain, "Mind Grains"); },
  coHelp: "Counted from your pulls. Characters you got another way, like from the story or an event, aren't in the pull history, so they show as not pulled.\n\nEach duplicate gives one Trait, up to 6: T2 means two Traits.\n\nMind Shards and Mind Grains are what your pulls gave you so far, not what you have left."
};
