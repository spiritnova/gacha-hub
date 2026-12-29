// What you're saving for: the Inventory and the Pull Planner. For games whose TRACK.own has coins in it (see zzz/zzz.js). Comes after
// collection.js and before tracker.js.
//   off(): the server's clock, hours from UTC    coins: { id: { l, tip } }, their pictures are art i-<id>
//   price, day: what a pull costs and what the daily tasks give    pools(re): the two channels to plan for    earn(rows, copies): what pulls gave back
//   banners(id), start(id): who's featured now and next, and where your guarantees stand
const coinPic = id => { const c = OWN_T.coins[id], p = c && D.art["i-" + id]; return p ? `<i class="it"><img src="${esc(p)}" alt=""></i>` : ""; };

// ---------- the server's clock: a new day starts at 04:00 there
const srvOff = () => OWN_T.off() * 36e5, srvMs = t => Date.parse(t.replace(" ", "T") + (t.length < 17 ? ":00Z" : "Z")) - srvOff(), srvTxt = ms => new Date(ms + srvOff()).toISOString().slice(0, 16).replace("T", " ");
// the D-th new day from now; 0 = now
function pullMoment(d) { const s = new Date(Date.now() + srvOff()); let r = Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate(), 4) - srvOff(); if (r <= Date.now()) r += 864e5; return d > 0 ? r + (d - 1) * 864e5 : Date.now(); }
const daysBefore = end => Math.floor((srvMs(end) - pullMoment(1)) / 864e5) + 1;   // the most days you can save and still pull before that
const monthOf = ms => srvTxt(ms - 4 * 36e5).slice(0, 7), monthsTo = ms => { const [a, b] = [monthOf(Date.now()), monthOf(ms)].map(m => { const [y, n] = m.split("-"); return y * 12 + +n; }); return Math.max(0, b - a); };

// ================================================================== Inventory
// What you typed. The two currencies that pulls give back go up by themselves from the moment they were typed (sigAt)
const sigIds = ["res", "fad"], coinsNow = id => own.inv[id] === "" || own.inv[id] == null ? null : whole(own.inv[id]) + (sigIds.includes(id) ? sigSince()[id] : 0);
function sigSince() { const key = own.inv.sigAt + ":" + allRows.length + ":" + ownSnap(); if (sigSince.k !== key) { sigSince.k = key; sigSince.v = own.inv.sigAt ? earned(own.inv.sigAt) : { res: 0, fad: 0 }; } return sigSince.v; }
function earned(since) {   // copies added by hand count as owned before your pulls
  const have = {}; Object.entries(own.adj).forEach(([k, a]) => { if (a > 0) have[k] = a; });
  return OWN_T.earn(allRows.slice().reverse().map(r => ({ id: r.k + ":" + keyOf(r.n), k: r.k, q: r.q, on: !since || srvMs(r.t) > since })), have);
}
const pullsSince = () => own.inv.at ? allRows.filter(r => srvMs(r.t) > own.inv.at).length : 0, subLeft = () => own.inv.subEnd ? Math.max(0, Math.ceil((own.inv.subEnd - Date.now()) / 864e5)) : 0;
const boughtNow = () => own.inv.month === monthOf(Date.now()) ? own.inv.bought || 0 : 0;   // the shop restocks every month
const ago = ms => { const d = Date.now() - ms, n = (v, w) => `${v} ${w}${v === 1 ? "" : "s"} ago`; return d < 6e4 ? "just now" : d < 36e5 ? Math.floor(d / 6e4) + " min ago" : d < 864e5 ? n(Math.floor(d / 36e5), "hour") : n(Math.floor(d / 864e5), "day"); };
const pullsNow = () => whole(own.inv.tape) + Math.floor((whole(own.inv.poly) + whole(own.inv.mono)) / OWN_T.price);
function invForm(win) {
  const tile = id => { const c = OWN_T.coins[id], v = coinsNow(id); return `<label class="inv-tile">${coinPic(id)}<span class="inv-tl"><small>${esc(c.l)}${c.tip ? qi(c.tip) : ""}</small><input class="inv-in" type="number" min="0" step="1" inputmode="numeric" data-inv="${id}" value="${v == null ? "" : v}" placeholder="0" aria-label="${esc(c.l)}"></span></label>`; };
  const S = OWN_T.sub, B = OWN_T.shop;
  return `<div class="inv-tiles">${Object.keys(OWN_T.coins).map(tile).join("")}</div><div class="inv-more">
    <div><h3 class="hq">${esc(S.name)}${qi(S.tip)}</h3><div class="field"><span>Days left</span><input class="inp" type="number" min="0" step="1" data-inv="sub" value="${own.inv.subEnd ? subLeft() : ""}" placeholder="None" aria-label="Days left"><button type="button" class="sw inv-renew" role="switch" aria-checked="${!!own.inv.renew}"><i></i><span>Renew when it ends<small class="inv-subh"></small></span></button></div></div>
    <div><h3 class="hq">${esc(B.name)}${qi(B.tip)}</h3><div class="field"><span>${esc(B.what)}</span><div class="inv-bought"></div></div></div></div>
    <div class="inv-saved"><span class="inv-at" data-tip="Changes save as you type"></span>${win ? `<button class="btn-sm" type="button" data-close>Done</button>` : ""}</div>`;
}
function invStatus() {
  const n = pullsSince(), sl = subLeft(), C = planCalc(), sub = !own.inv.subEnd ? "" : (sl ? own.inv.renew ? "Renews " : "Ends " : "Ended ") + dayTxt(srvTxt(own.inv.subEnd)) + (C.subPoly ? `${DOT}+${fmt(C.subPoly)} while you save` : "");
  document.querySelectorAll(".inv-subh").forEach(x => { x.textContent = sub; }); document.querySelectorAll(".inv-renew").forEach(x => x.setAttribute("aria-checked", !!own.inv.renew));
  document.querySelectorAll(".inv-at").forEach(x => { x.classList.toggle("stale", !!n); x.innerHTML = !own.inv.at ? "" : `<i class="inv-ck"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${n ? "M12 7v5.5l3.5 2" : "m5.5 12.5 4.2 4.2 8.8-9.4"}"/></svg></i><b>Saved</b><span>${DOT}${n ? many(n, "pull") + " since you last updated it" : "updated " + ago(own.inv.at)}</span>`; });
}
function invChanged() { invSave(); renderPlanner(); invStatus(); document.querySelectorAll(".inv-at:not(.stale) .inv-ck").forEach(x => x.classList.add("hit")); }
function invBind(box) {
  dropdown(box.querySelector(".inv-bought"), Array.from({ length: OWN_T.shop.max + 1 }, (_, i) => ({ v: i, l: `${i} of ${OWN_T.shop.max}` })), boughtNow(), v => { own.inv.bought = +v; own.inv.month = monthOf(Date.now()); invChanged(); }, { label: OWN_T.shop.what });
  if (box.dataset.on) return; box.dataset.on = 1;
  box.addEventListener("input", e => {
    const k = e.target.dataset.inv, v = e.target.value; if (!k) return;
    if (k === "sub") own.inv.subEnd = v === "" ? 0 : pullMoment(1) + (whole(v) - 1) * 864e5;
    else if (sigIds.includes(k)) { const now = sigIds.map(coinsNow); sigIds.forEach((id, i) => { own.inv[id] = now[i] == null ? "" : now[i]; }); own.inv[k] = v; own.inv.sigAt = Date.now(); }   // both start counting again from now
    else { own.inv[k] = v; own.inv.at = Date.now(); }
    if (!own.inv.at) own.inv.at = Date.now(); invChanged();
  });
  box.addEventListener("click", e => { if (e.target.closest(".inv-renew")) { own.inv.renew = !own.inv.renew; invChanged(); } });
}
function invOpen() { $("invBody").innerHTML = invForm(true); invBind($("invBody")); invStatus(); modalOpen("invModal"); popIn($("invBody").querySelectorAll(".inv-tile")); $("invBody").querySelector("input").focus(); }

// ================================================================== Pull Planner
// The chance of an S-Rank on the n-th pull since the last one. The game gives the base chance, the average and the guarantee, not how the
// chance climbs in between: R.from and R.step are a climb that gives the official average.
const chanceAt = (R, n) => n >= R.cap ? 1 : (n < R.from ? R.base : Math.min(100, R.base + R.step * (n - R.from + 1))) / 100;
// out[N] = the chance of `want` featured copies within N more pulls. s: { pity, sure, first }; first = the next S-Rank is the one you picked, and
// leaves the usual guarantee as it is. States: pity k, guarantee g (0, 1, and 2, 3 = the same with the first one still to come), copies so far c
function planCurve(R, s, want, max) {
  const K = R.cap, at = (k, g, c) => (c * 4 + g) * K + k, win = (R.half || 100) / 100; let d = new Float64Array(K * 4 * want), done = 0; d[at(s.pity, (s.sure ? 1 : 0) + (s.first ? 2 : 0), 0)] = 1; const out = [0];
  for (let n = 1; n <= max; n++) {
    const e = new Float64Array(d.length);
    for (let c = 0; c < want; c++) for (let g = 0; g < 4; g++) for (let k = 0; k < K; k++) {
      const m = d[at(k, g, c)]; if (!m) continue; const p = chanceAt(R, k + 1), w = g ? p : p * win;
      if (p < 1) e[at(k + 1, g, c)] += m * (1 - p);
      if (c + 1 >= want) done += m * w; else e[at(0, g > 1 ? g - 2 : 0, c + 1)] += m * w;
      if (!g) e[at(0, 1, c)] += m * (p - w);
    }
    d = e; out.push(Math.min(1, done));
  }
  return out;
}
const worstOf = (R, s, want) => (R.cap - s.pity) + (s.sure || s.first ? 0 : R.half ? R.cap : 0) + (want - 1) * (R.half ? 2 : 1) * R.cap - (s.first && s.sure && want > 1 ? R.cap : 0);
const curves = {}, curveOf = (id, R, s, want) => { const k = [id, s.pity, s.sure, s.first, want].join(); if (!curves[k]) { const w = worstOf(R, s, want), P = planCurve(R, s, want, w); P[w] = 1; curves[k] = { w, P, avg: P.slice(0, w).reduce((a, p) => a + 1 - p, 0) }; } return curves[k]; };
const reach = (C, n) => n >= C.w ? 1 : n <= 0 ? 0 : C.P[n];
const pct = x => x >= 1 ? "100%" : x >= .9995 ? ">99.9%" : x > 0 && x < .001 ? "<0.1%" : (x * 100).toFixed(1) + "%";

// the two channels: 0 the one for characters, 1 the one for weapons
const chOf = b => { const [id, R] = OWN_T.pools(own.plan.re)[b]; return { id, R }; };
function startOf(b) { const { id, R } = chOf(b), h = OWN_T.start(id), m = own.plan["my" + b] || {}; return { ...h, ...m, pity: Math.min(R.cap - 1, whole(m.pity != null ? m.pity : h.pity)), mine: own.plan["my" + b] != null }; }
// who you're saving for: the one you chose while they're still on the list, else the first. A character's own weapon is at the same place in its list
const whoList = b => OWN_T.banners(chOf(b).id);
function whoOf(b) { const L = whoList(b), P = own.plan; if (b && !P.b) { const A = whoOf(0), i = A ? whoList(0).findIndex(x => x.n === A.n) : 0; return L[i] || null; } return L.find(x => x.n === P["who" + b]) || L[0] || null; }
const haveOf = b => { const w = whoOf(b), x = w && ownItem(OWN_T.goals[b].kind + ":" + keyOf(w.n)); return x ? x.c : 0; };
function planCalc() {
  const P = own.plan, b = P.b, A = chOf(b), goal = Math.max(1, Math.min(OWN_T.goals[b].max(haveOf(b)), P.goal | 0)), both = b ? 0 : Math.max(0, Math.min(OWN_T.goals[1].max(haveOf(1)), P.both | 0));
  const s = startOf(b), CA = curveOf(A.id, A.R, s, goal), W = chOf(1), sW = startOf(1), CW = both ? curveOf(W.id, W.R, sW, both) : null, D = whole(P.days), at = pullMoment(D);
  // the membership: so many a day, and the paid currency with every renewal
  if (own.inv.subEnd && own.inv.renew) while (own.inv.subEnd <= Date.now()) own.inv.subEnd += 30 * 864e5;
  const S = OWN_T.sub, sl = subLeft(), renewals = own.inv.subEnd && own.inv.renew && D > sl ? Math.ceil((D - sl) / 30) : 0, subPoly = own.inv.subEnd ? S.day * (own.inv.renew ? D : Math.min(D, sl)) + S.once * renewals : 0;
  const poly = whole(own.inv.poly) + whole(own.inv.mono) + (P.play !== false ? OWN_T.day * D : 0) + subPoly, tapes = whole(own.inv.tape), fromPoly = Math.floor(poly / OWN_T.price), base = tapes + fromPoly;
  // what the pulls themselves give back also buys pulls, at the rate your own history shows
  const rate = allRows.length > 100 ? (e => ({ res: e.res / allRows.length, fad: e.fad / allRows.length }))(earned()) : OWN_T.usual;
  const cap = Math.max(0, OWN_T.shop.max - boughtNow()) + OWN_T.shop.max * monthsTo(at), spend = P.spend !== false; let fad = 0, res = 0;
  for (let i = 0; i < 60; i++) { const n = base + fad + res, f = Math.min(cap, Math.floor(((coinsNow("fad") || 0) + rate.fad * n) / OWN_T.shop.price)), r = spend ? Math.floor(((coinsNow("res") || 0) + rate.res * n) / OWN_T.resPrice) : 0; if (f === fad && r === res) break; fad = f; res = r; }
  // the cheaper first ten of a rerun channel
  let have = base + fad + res, off = 0; [[s, 1], [sW, both]].forEach(([x, on]) => { if (on && x.off && have >= 8 + off * 5) off += x.off; }); have += off;
  let w = CA.w, avg = CA.avg, curve = CA.P, chance = reach(CA, have);
  if (CW) {   // both, one after the other: every way the first part can go, with what's left for the second
    w += CW.w; avg += CW.avg; const f = n => reach(CA, n) - reach(CA, n - 1); curve = new Float64Array(w + 1);
    for (let N = 1; N <= w; N++) { let c = 0; for (let n = 1; n <= Math.min(N, CA.w); n++) c += f(n) * reach(CW, N - n); curve[N] = Math.min(1, c); } curve[w] = 1; chance = have >= w ? 1 : curve[have];
  }
  return { b, goal, both, A, W, s, sW, CA, CW, D, at, poly, subPoly, tapes, fromPoly, fad, res, off, have, w, avg, curve, chance, need: Math.max(0, w - have) };
}
const goalTxt = (b, g) => { const w = whoOf(b); return OWN_T.goals[b].name(g, haveOf(b), w && w.n); };
let planT = 0; const planSoon = () => { clearTimeout(planT); planT = setTimeout(() => { planSave(); renderPlanner(); }, 180); };
function renderPlanner() {
  if (!$("plOut")) return; const P = own.plan, C = planCalc(), b = C.b, O = OWN_T, who = whoOf(b), pull = n => many(n, "pull"), put = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v; };
  $("plBanner").querySelectorAll(".pill").forEach(x => { const on = +x.dataset.b === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
  // what you have
  const n = pullsSince(), tag = (id, v) => `<span class="pl-hv">${coinPic(id)}<b>${fmt(v || 0)}</b><span>${esc(O.coins[id].l)}</span></span>`;
  $("plHave").innerHTML = `<div class="pl-hv-head"><h3 class="hq">What you have${qi("From your Inventory, which is also a tab in Collection.")}</h3><button class="btn-sm" type="button" id="plInv">Edit inventory</button></div>
    <div class="pl-hv-row"><span class="pl-hv now" tabindex="0" data-tip="${esc(`${O.coins.tape.l}s, plus ${O.price} ${O.coins.poly.l} or ${O.coins.mono.l} a pull.`)}">${coinPic("tape")}<b>${fmt(pullsNow())}</b><span>pulls now</span></span>${Object.keys(O.coins).map(id => tag(id, coinsNow(id))).join("")}${own.inv.subEnd ? `<span class="pl-hv"><b>${subLeft()}</b><span>${subLeft() === 1 ? "day" : "days"} of membership</span></span>` : ""}</div>
    <p class="pl-hv-at${n ? " t-mid" : ""}">${n ? pull(n) + " since you last updated your Inventory" : own.inv.at ? "Updated " + ago(own.inv.at) : "Nothing in your Inventory yet"}</p>`;
  $("plInv").onclick = invOpen;
  // the form
  put("plDays", P.days); put("plPity", C.s.pity); put("plPityW", C.sW.pity); $("plPity").max = C.A.R.cap - 1; $("plPityW").max = C.W.R.cap - 1; $("plPityL").textContent = `Current S-Rank pity`;
  dropdown($("plRe"), [0, 1].map(re => ({ v: re, l: O.pools(!!re)[b][1].name })), P.re ? 1 : 0, v => { P.re = v === "1"; delete P.my0; delete P.my1; planSave(); renderPlanner(); }, { label: "Channel" });
  const G = O.goals[b], now = srvTxt(Date.now()), soon = who && who.from > now, early = soon && srvMs(who.from) > C.at, late = who && srvMs(who.end) < C.at;
  $("plWhoL").textContent = G.what; dropdown($("plWho"), whoList(b).map(x => ({ v: x.n, l: x.n, ic: D.art["s-" + keyOf(x.n)] || "" })), who ? who.n : "", v => { P["who" + b] = v; planSave(); renderPlanner(); }, { label: G.what }); $("plWho").hidden = !who;
  $("plOn").textContent = !who ? "No banner on or announced" : soon ? `${dayTxt(who.from)} to ${dayTxt(who.end)}${early ? ": not on yet by then" : late ? ": over by then" : ""}` : `On now, until ${dayTxt(who.end)}${late ? ": over by then" : ""}`; $("plOn").classList.toggle("t-mid", !!(early || late));
  const left = !who ? -1 : soon ? Math.ceil((srvMs(who.from) - pullMoment(1)) / 864e5) + 1 : daysBefore(who.end); $("plDaysH").innerHTML = left > 0 ? `<button class="lnk" type="button">Until this banner ${soon ? "starts" : "ends"} (${many(left, "day").replace(" ", "\u00a0")})</button>` : "";
  const dl = $("plDaysH").firstChild; if (dl) dl.onclick = () => { P.days = String(left); $("plDays").value = left; planSave(); renderPlanner(); };
  const guar = (box, i, s) => { const R = chOf(i).R; dropdown($(box), [{ v: "0", l: `${R.half}/${100 - R.half}` }, { v: "1", l: "Guaranteed featured" }, ...(R.once ? [{ v: "2", l: "The one you pick" }] : [])], s.first ? "2" : s.sure ? "1" : "0", v => { const h = O.start(chOf(i).id); P["my" + i] = { pity: s.pity, first: v === "2", sure: v === "2" ? h.sure : v === "1" }; renderPlanner(); }, { label: "Next S-Rank" }); };
  guar("plGuar", b, C.s); $("plWF").hidden = !!b; $("plWPF").hidden = $("plWGF").hidden = !C.both; if (C.both) guar("plGuarW", 1, C.sW);
  const goals = (i, zero) => { const c = haveOf(i); return [...(zero ? [{ v: 0, l: "None" }] : []), ...Array.from({ length: O.goals[i].max(c) }, (_, g) => ({ v: g + 1, l: O.goals[i].short(g + 1, c) + (c || g ? ` (${g + 1} ${c ? "more " : ""}${g ? "copies" : "copy"})` : "") }))]; };
  const hv = haveOf(b); $("plHas").textContent = hv ? `You have ${G.kind === "a" ? G.short(0, hv) : many(hv, "copy")}` : "";
  dropdown($("plGoal"), goals(b), C.goal, v => { P.goal = +v; planSave(); renderPlanner(); }, { label: "Goal" }); if (!b) dropdown($("plBoth"), goals(1, true), C.both, v => { P.both = +v; planSave(); renderPlanner(); }, { label: "Signature W-Engine" });
  const back = (id, i) => { $(id).innerHTML = P["my" + i] && allRows.length ? '<button class="lnk" type="button">Use my pull history</button>' : ""; const k = $(id).firstChild; if (k) k.onclick = () => { delete P["my" + i]; renderPlanner(); }; }; back("plPityH", b); back("plPityWH", 1);
  $("plPlay").setAttribute("aria-checked", P.play !== false); $("plPlayH").textContent = P.play === false ? "Dailies not counted" : C.D ? `+${fmt(O.day * C.D)} ${O.coins.poly.l}` : "";
  $("plSpend").setAttribute("aria-checked", P.spend !== false); $("plSpendH").textContent = P.spend === false ? "Saving them" : C.res ? `+${many(C.res, "tape")}` : "";
  // the answer
  const cls = C.chance >= .9 ? "t-good" : C.chance >= .5 ? "t-mid" : "t-bad", what = goalTxt(b, C.goal) + (C.both ? " + " + goalTxt(1, C.both) : ""), poly = O.coins.poly.l, at = x => C.curve.findIndex(v => v >= x);
  const parts = [`${fmt(C.tapes)} ${C.tapes === 1 ? "tape" : "tapes"}`, `${fmt(C.fromPoly)} from ${fmt(C.poly)} ${poly}`, C.fad + C.res ? `${C.fad + C.res} bought with Signals` : "", C.off ? `${C.off} from the cheaper first ten` : ""].filter(Boolean);
  const T = ("Chance for " + what).split(" "), end = T.pop(); $("plTitle").innerHTML = esc(T.join(" ")) + ` <span class="nw">${esc(end)}${qi(O.about(C.A.R, C.both ? C.W.R : null))}</span>`;
  let h = `<div class="tiles"><div class="tile hero"><span class="l">Your chance</span><span class="v ${cls}">${pct(C.chance)}</span><span class="s">with ${pull(C.have)}</span></div>
    <div class="tile"><span class="l">Pulls you'll have</span><span class="v">${fmt(C.have)}</span><span class="s">${parts.join(" + ")}</span></div>
    <div class="tile"><span class="l">100% guaranteed after</span><span class="v">${fmt(C.w)} pulls</span><span class="s ${C.need ? "" : "t-good"}">${C.need ? `${fmt(C.need)} more${DOT}${fmt(C.need * O.price - C.poly % O.price)} ${poly}` : "You're covered"}</span></div>
    <div class="tile"><span class="l">On average it takes</span><span class="v">~${fmt(Math.round(C.avg))} pulls</span><span class="s">with normal luck</span></div></div><h3>Milestones</h3>`;
  [[.5, "50% chance"], [.9, "90% chance"], [1, "Guaranteed"]].forEach(([x, l]) => { const k = x === 1 ? C.w : at(x), ok = C.have >= k; h += meter(l, fmt(k) + " pulls", C.have / k * 100, ok ? "You have enough" : `${many(k - C.have, "more pull")} (${fmt((k - C.have) * O.price - C.poly % O.price)} ${poly})`, !ok); });
  const sub = (t, tip) => `<h3 class="hq" style="margin-top:24px">${t}${tip ? qi(tip) : ""}</h3>`;
  if (C.both) h += sub("Each on its own", "The chance of each one if every pull went to it. Getting both needs more than either, so your chance above is lower.") + meter(goalTxt(b, C.goal), pct(reach(C.CA, C.have)), reach(C.CA, C.have) * 100, `At most ${pull(C.CA.w)}`, 1) + meter(goalTxt(1, C.both), pct(reach(C.CW, C.have)), reach(C.CW, C.have) * 100, `At most ${pull(C.CW.w)}`, 1);
  if (C.goal > 1) h += sub(`Chance per copy with ${pull(C.have)}`) + Array.from({ length: C.goal }, (_, g) => { const c = reach(curveOf(C.A.id, C.A.R, C.s, g + 1), C.have); return meter(G.short(g + 1, hv), pct(c), c * 100, ""); }).join("");
  const box = $("plOut"), m = box.innerHTML ? snapMotion(box) : null; if (box._h !== h) { box.innerHTML = box._h = h; if (m && state.view === "planner") playMotion(box, m); }
}
$("plBanner").onclick = e => { const x = e.target.closest("[data-b]"); if (x) { own.plan.b = +x.dataset.b; planSave(); renderPlanner(); } };
$("plPlay").onclick = () => { own.plan.play = own.plan.play === false; planSave(); renderPlanner(); };
$("plDays").oninput = e => { own.plan.days = e.target.value; planSoon(); };
[["plPity", () => own.plan.b], ["plPityW", () => 1]].forEach(([id, b]) => { $(id).oninput = e => { const s = startOf(b()); own.plan["my" + b()] = { pity: whole(e.target.value), sure: s.sure, first: s.first }; planSoon(); }; });
$("plSpend").onclick = () => { own.plan.spend = own.plan.spend === false; planSave(); renderPlanner(); };
