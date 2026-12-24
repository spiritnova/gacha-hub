// Zenless Zone Zero's part of the tracker: its channels in words, its pictures and its collection. The page itself is shared/tracker.js.
// Everything is worked out from data/data.js, which gacha-hub.ps1 writes.
const isCh = r => r.k === "a", within = n => n <= 1 ? "Next pull" : `Within ${n} pulls`, odds = R => `${R.half}/${100 - R.half}`, aWhat = R => R.what === "Agent" ? "an S-Rank Agent" : R.what ? "an S-Rank " + R.what : "an S-Rank";
const softTxt = "Players see S-Ranks come much more often from about pull 74. The game itself doesn't mention it.", early = "Pulls from before your first saved one aren't counted, so the real count can be higher.";
const nowDay = new Date().toISOString().slice(0, 10), started = new Set(ZZZ_LISTS.banners.filter(b => b[1].slice(0, 10) <= nowDay).flatMap(b => b[4])), STANDARD = ["Nekomata", "Soldier 11", "Koleda", "Lycaon", "Grace", "Rina"];
window.TRACK = {
  id: "zzz", key: "hub.zzz", cb: "__zzz", ranks: { 5: "S-Rank", 4: "A-Rank", 3: "B-Rank" }, rankMark: { 5: "S-Rank", 4: "A-Rank" }, rankSay: { 5: "S-Rank", 4: "A-Rank" },
  order: ZZZ_ORDER, quiet: ["102", "103"], calc: (id, recs) => zzzCalc(id, recs, D.region), q: r => r.l, isCh, goal: () => "S-Rank",
  tagOf: r => r.tag === "guar" ? "Guaranteed" : (r.tag === "won" ? "Won " : "Lost ") + odds(ZZZ_RULES[r.id]),
  pic: r => ({ pic: art("s", r.n) || "", wp: !isCh(r) }),
  bannerArt(p) {
    const all = p.five.slice().reverse().sort((a, b) => b.up - a.up).concat(p.four.slice().reverse()), wantCh = p.R.what !== "W-Engine" && p.R.what !== "Bangboo", x = all.find(r => isCh(r) === wantCh && art(wantCh ? "l" : "s", r.n));
    return x ? `<img class="art ${wantCh ? "zc" : "zi"}" src="${esc(art(wantCh ? "l" : "s", x.n))}" alt="" loading="lazy">` : "";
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
  kinds: {
    a: { plural: "Agents", all: true, has: isCh, roster: m => Object.entries(ZZZ_LISTS.items).filter(([i, x]) => x[1] === "a" && !m.has(x[0]) && (x[2] < 5 || STANDARD.includes(x[0]) || started.has(+i))).map(([, x]) => ({ n: x[0], k: "a", q: x[2], c: 0 })), pic: x => art("l", x.n) || art("s", x.n), badge: x => "M" + Math.min(6, x.c - 1), pips: x => [Math.min(6, x.c - 1), 6], extra: x => Math.max(0, x.c - 7) },
    w: { plural: "W-Engines", has: x => x.k === "w" && x.q > 3, item: true, pic: x => art("s", x.n), badge: x => "x" + x.c },
    b: { plural: "Bangboo", has: x => x.k === "b" && x.q > 3, item: true, pic: x => art("s", x.n), badge: x => "x" + x.c }
  },
  coHelp: "Counted from your pulls. Agents you got another way, like from the story or an event, aren't in the history, so they show as not pulled. Neither are pulls the game had already deleted before you first saved them.\n\nEach duplicate gives one Mindscape Cinema, up to 6: M2 means two."
};
function id5(p) { return p.id === "5" ? "You always get the S-Rank Bangboo you picked. " : p.id === "1" ? "Your very first S-Rank here comes within 50 pulls. " : ""; }
