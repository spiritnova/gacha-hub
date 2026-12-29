// Silver Palace's part of the tracker: its banner rules in words, its pictures and its collection. The page itself is shared/tracker.js.
// Everything is worked out from data/data.js, which gacha-hub.ps1 writes.
const ROSTER = { 5: ["Cinderella", "Red Rose", "Cynthia II", "Gratia", "Rex", "Tinsley", "Morgane"],
  4: ["Alf", "Argos", "Bentham", "Captain Kaboom", "Cordelia", "Feys", "Firtho", "Grimm", "Gucia", "Lorin", "Skink", "Susan"] };
const MOTIVES = { 5: ["Burning Stone", "Daydream", "Chivalry", "Ordinance", "Unrecognized Gear", "Love and Death"],
  4: ["Office", "Duplicity", "Heart Rate", "Curiosity", "Formalism", "Ivory Tower", "Flashbulb", "Would-Be Adult", "Silent Rain", "Scaled Sojourner", "Adolescence", "Clever Tricks", "Wild Ones", "Withering Violets", "Prosperity", "Fine Stitches", "Hatching Fledgling", "Rite of Awakening", "Primordial Mother", "Mechanical Creations", "Festival Drinks", "Conjuring", "Buried Coffin", "Hunting Eye"] };
// the Detective is yours from the start and never comes from a pull. Which of the two you play isn't in the pull history either, so you pick on the card
const ME = ["Munin", "Hugin"], myself = () => store.get("hub.sp.me") === ME[1] ? ME[1] : ME[0], meOther = () => ME.find(n => n !== myself());
// characters the wiki has no avatar for: where the face is on their card (% from the left, % from the top)
const FACE = { skink: [50, 18], cordelia: [38, 24], feys: [52, 18.5], susan: [57, 18.5], tinsley: [48, 19.5], morgane: [54, 19] };
const isCh = r => r.k === "Character", softTxt = R => R.soft ? `The odds of ${R.feat ? "the featured" : "a"} 5${STAR} rise with every pull from pull ${R.soft}, up to ${R.top}% on pull ${R.cap - 1}.` : "";
// the chance on the k-th pull since the last one (the featured one on limited banners)
const spClimbs = {};
function spClimb(R) {
  const b = (R.feat ? .4 : .8) / 100, want = (R.feat ? R.feat5 : R.all5) / 100, at = g => k => !R.soft || k < R.soft ? b : b + (R.top / 100 - b) * ((k - R.soft + 1) / (R.cap - R.soft)) ** g; if (spClimbs[R.name]) return spClimbs[R.name];
  const avg = f => { let s = 1, e = 0; for (let k = 1; k <= R.cap; k++) { e += s; s *= k >= R.cap ? 0 : 1 - f(k); } return 1 / e; }; let lo = .2, hi = 6; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (avg(at(m)) > want) lo = m; else hi = m; } return spClimbs[R.name] = at(lo);
}
window.TRACK = {
  first: { how: "start", lead: "You do this once. After that, Update pulls gets your new ones until the link expires.", tip: "The game doesn't save its link anywhere, so a small window reads it while the game loads that page. Windows only allows that with a certificate. It works for the game's history page only, and it's removed at the end, so don't close the window early.",
    steps: ["Open Silver Palace and log in. Keep Revelation Records closed, and turn off any VPN.", "Press the button below. A window opens. When Windows asks about a certificate, press Yes.", "In the game, open Revelation Records and click each banner. Wait for each one to load.", "Go back to the window and press Enter. Press Yes if Windows asks to remove the certificate."] },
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
    <small>${R.soft ? softTxt(R) + " " : ""}${R.limit ? (room > 0 ? `${many(room, "pull")} left on this banner${R.cap - p.c5 > room ? ", so the guarantee won't come up again" : ""}.` : `You've used all ${R.limit} pulls, so this banner is finished.${p.five.length ? ` Your 5${STAR}: ${p.five.map(x => `${esc(x.n)} on pull ${x.i + 1}`).join(", ")}.` : ""}`) : R.feat ? `Only the featured 5${STAR} resets the count, and it carries over to the next banner of this type.` : "The count carries over."}${R.shot && room > 0 ? ` Uses ${esc(R.shot)}.` : ""}${R.src === "fan" ? ` The ${R.cap} here comes from fan guides, not from the game's own rules yet.` : ""}</small></div>`;
  },
  foot(p) { const R = p.R, left = R.cap - p.c5, room = R.limit ? R.limit - p.n : 1e9; return room <= 0 ? `Finished: all ${R.limit} pulls used` : left > room ? `<b>${many(room, "pull")}</b> left on this banner` : `${R.feat ? "Featured 5" : "5"}${STAR} guaranteed ${left <= 1 ? "<b>next pull</b>" : `within <b>${left} pulls</b>`}`; },
  meters(p) {
    const R = p.R, left = R.cap - p.c5, room = R.limit ? R.limit - p.n : 1e9, src = R.src === "fan" ? "fan guides" : "the game's own rules", want = R.feat ? p.five.filter(x => x.up) : p.five, at = want.map(x => x.at), a = avgOf(at), exp = 100 / (R.feat ? R.feat5 : R.all5), f = p.won + p.lost, rate = p.n ? p.five.length / p.n * 100 : 0;
    return meter(R.feat ? "Average Featured Pity" : `Average 5${STAR} Pity`, a == null ? "???" : a.toFixed(2), a == null ? 0 : (1 - (a - 1) / (R.cap - 1)) * 100, bestWorst(at), 0, "", `How many pulls ${R.feat ? `it took to get from one featured 5${STAR} to the next` : `your 5${STAR}s on this banner took`}, on average. Lower is luckier.\n\nThe average is about ${Math.round(exp)} pulls, from ${src}.`)
      + meter("Pull Ratio", p.five.length ? rate.toFixed(2) + "%" : "???", rate / (R.all5 * 1.5) * 100, p.five.length ? `${p.five.length} in ${many(p.n, "pull")}` : NONE, 0, "", `The share of your pulls on this banner that were 5${STAR}. Higher is luckier.\n\nThe average is ${R.all5}%, from ${src}. The bar is full at ${(R.all5 * 1.5).toFixed(1)}%.`)
      + (R.feat ? meter("50/50 Wins", f ? (p.won / f * 100).toFixed(1) + "%" : "???", f ? p.won / f * 100 : 0, f ? `${p.won} won${DOT}${p.lost} lost` : NONE, 0, "", `How many of your 50/50s you won: the featured 5${STAR} instead of another one. The odds are 50%.\n\nLosing one doesn't reset your count to ${R.cap}. The next 5${STAR} is a 50/50 again, not a guaranteed one. A 5${STAR} from pull ${R.cap} is guaranteed, so it isn't counted here.`) : "")
      + (left > room ? meter("Pulls used", `${p.n}/${R.limit}`, p.n / R.limit * 100, room <= 0 ? "Finished" : `${many(room, "pull")} left on this banner`, 1, "", `This banner has ${R.limit} pulls in all. Its 5${STAR} guarantee is on pull ${R.cap}, so it can't come up again after you got a 5${STAR}.`) : meter("Guarantee", `${p.c5}/${R.cap}`, p.c5 / R.cap * 100, `${many(left, "pull")} until ${R.feat ? "the featured" : "a"} 5${STAR} is certain`, 1, "", R.src === "fan" ? `The ${R.cap} here comes from fan guides, not from the game's own rules yet.` : `From the game's rules: a ${R.feat ? "featured " : ""}5${STAR} ${R.what} within ${R.cap} pulls.${R.soft ? "\n\n" + softTxt(R) : ""}`));
  },
  // the share card (shared/share.js). The climb starts and ends where the developers' letter says, and is as steep as the official average needs
  share: {
    look: "sp", game: "Silver Palace", featOnly: true, solid: true, half: R => R.feat ? ["Won 50/50", "Lost 50/50", "50/50"] : null,
    face: r => isCh(r) ? [["face-" + keyOf(r.n)], ["card-" + keyOf(r.n), FACE[keyOf(r.n)] || [50, 18]]] : [["motive-" + keyOf(r.n)]],
    hero: r => isCh(r) ? [["pose-" + keyOf(r.n), .14], ["card-" + keyOf(r.n), .2]] : [["motive-" + keyOf(r.n), .3]],
    odds: p => p.R.src === "fan" ? null : { rate: spClimb(p.R), cap: p.R.cap }
  },
  kinds: {
    ch: { plural: "Characters", all: true, has: isCh, roster: () => [{ n: myself(), same: "Detective", k: "Character", q: 5, free: true }, ...[5, 4].flatMap(q => ROSTER[q].map(n => ({ n, k: "Character", q })))],
      tool: x => x.free ? `<button class="cv-me" type="button" data-me data-tip="Your Detective. Click to switch to ${meOther()}, the ${meOther() === ME[0] ? "female" : "male"} one." aria-label="Switch to ${meOther()}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h15l-4-4"/><path d="M20 15H5l4 4"/></svg></button>` : "", pic: x => art("card", x.n), badge: x => x.free && x.c < 2 ? "" : "T" + Math.min(6, x.c - 1), pips: x => [Math.min(6, x.c - 1), 6], extra: x => Math.max(0, x.c - 7) },
    mo: { plural: "Motives", all: true, has: x => !isCh(x) && x.q > 3, roster: () => [5, 4].flatMap(q => MOTIVES[q].map(n => ({ n: `The ${n} Mystery`, k: "Motive", q }))), item: true, pic: x => art("motive", x.n), badge: x => "x" + x.c }
  },
  // what duplicates gave, by the game's rules
  coChips(pools) { const n = {}; let shard = 0, grain = 0; coItems().forEach(x => { n[x.n] = Math.max(0, x.c - x.p + (x.f || 0)); });   // the ones you didn't pull
     pools.forEach(p => p.rows.forEach(r => { const c = n[r.n] = (n[r.n] || 0) + 1; if (r.q === 3) grain += 15; else if (isCh(r) && c >= 8) shard += r.q === 5 ? 40 : 8; else shard += r.q === 5 ? 15 : 3; })); return chip(shard, "Mind Shards") + chip(grain, "Mind Grains"); },
  coHelp: "Counted from your pulls and the free copies you've got: Free copies lists those. Anything else you got without pulling you can add with Edit: click it, then a card.\n\nYour Detective is always here. Switch between Munin and Hugin on the card. The history doesn't show their Traits, so set those with Edit.\n\nEach duplicate gives one Trait, up to 6: T2 means two Traits.\n\nMind Shards and Mind Grains are what your pulls gave you so far, not what you have left.\n\nYour changes are kept in this browser. Backup saves them to a file.",
  // what the Collection's Edit and the free copies need to know (shared/collection.js)
  own: {
    me: ME, more: x => x.free ? `<h3 class="hq">Who you play</h3><div class="ch-seg" role="radiogroup" aria-label="Who you play">${ME.map(n => `<button type="button" role="radio" class="ch-s${n === myself() ? " on" : ""}" aria-checked="${n === myself()}" tabindex="${n === myself() ? 0 : -1}" data-me="${n}">${n}</button>`).join("")}</div>` : "",
    kinds: {
      Character: { type: "dup", lv: "T", what: "Traits", say: i => i ? many(i, "Trait") : "Owned, no Trait yet", tip: "Set it to what the game shows. Copies you pull after this are added on top." },
      Motive: { type: "count", tip: "How many you got in all, the ones you used up for Attunement included." }
    },
    // on: most players have it early on. The login ones depend on how many days you've logged in
    gifts: [
      { id: "lorin", n: "Lorin", k: "Character", q: 4, on: true, from: "Story: finish The Return" },
      { id: "firtho", n: "Firtho", k: "Character", q: 4, on: true, from: "Story: finish All Becomes Clear" },
      { id: "cordelia", n: "Cordelia", k: "Character", q: 4, on: true, from: "Mail: pre-registration reward" },
      { id: "bentham", n: "Bentham", k: "Character", q: 4, from: "Fortnight of Deduction: day 2" },
      { id: "cynthia", n: "Cynthia II", k: "Character", q: 5, from: "Fortnight of Deduction: day 3" },
      { id: "daydream", n: "The Daydream Mystery", k: "Motive", q: 5, from: "Fortnight of Deduction: day 14" }
    ]
  }
};
document.getElementById("coList").addEventListener("click", e => { if (!e.target.closest("[data-me]")) return; store.set("hub.sp.me", meOther()); tipHide(); renderCollection(); const b = document.querySelector("[data-me]"); popIn([b.closest(".cv")]); b.focus({ preventScroll: true }); });
