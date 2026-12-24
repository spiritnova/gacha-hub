// Silver Palace tracker: everything is worked out here from data/data.js, which gacha-hub.ps1 writes.
const ROSTER = { 5: ["Cinderella", "Red Rose", "Cynthia II", "Gratia", "Rex", "Tinsley", "Morgane", "Munin", "Hugin"],
  4: ["Alf", "Argos", "Bentham", "Captain Kaboom", "Cordelia", "Feys", "Firtho", "Grimm", "Gucia", "Lorin", "Skink", "Susan"] };
// characters the wiki has no avatar for: where the face is on their card (% from the left, % from the top)
const FACE = { skink: [50, 18], cordelia: [38, 24], feys: [52, 18.5], susan: [57, 18.5], tinsley: [48, 19.5], morgane: [54, 19] };
let D = { pools: {}, art: {} }, pools = [], allRows = [];
const kept = (() => { try { return JSON.parse(store.get("hub.sp")) || {}; } catch (e) { return {}; } })();
const state = { view: "", pool: "", recentQ: { 4: false, 5: true }, recentPer: 40, recentPage: 0, histQ: { 5: true, 4: true, 3: false }, histPer: 10, histPage: 0, histPool: "", histSearch: "", coKind: "ch", coQ: 0, coAll: false, coSearch: "", ...kept };
const keep = () => { const { recentQ, recentPer, histQ, histPer, coAll } = state; store.set("hub.sp", JSON.stringify({ recentQ, recentPer, histQ, histPer, coAll })); };
const art = (kind, n) => D.art[kind + "-" + keyOf(n)], recsOf = id => arr(D.pools[id] && D.pools[id].records), isCh = r => r.k === "Character";
const cur = () => pools.find(p => p.id === state.pool), many = (n, w) => fmt(n) + " " + w + (n === 1 ? "" : "s");
const pic = r => { const f = art(isCh(r) ? "face" : "motive", r.n), c = !f && isCh(r) && art("card", r.n); return { pic: f || c || "", crop: c ? FACE[keyOf(r.n)] || [50, 18] : null, wp: !isCh(r) }; };

function compute() {
  const ids = SP_ORDER.concat(Object.keys(D.pools).filter(k => !SP_ORDER.includes(k)));
  pools = ids.map(id => { const c = spCalc(id, recsOf(id)), at = {}; c.five.concat(c.four).forEach(x => { at[x.i] = x; });
    c.rows = recsOf(id).map((r, i) => { const q = spStars(r.l), x = at[i]; return { ...r, id, no: i + 1, q, pool: c.R.name, pity: x ? x.at : null, tier: x ? tierOf(x.at, q === 5 ? c.R.cap : 10) : "", tag: q === 5 && x.st || "" }; });
    return c; });
  allRows = pools.flatMap(p => p.rows).map((r, i) => ({ r, i })).sort((a, b) => b.r.t.localeCompare(a.r.t) || b.i - a.i).map(x => x.r);
  state.pool = pools.slice().sort((a, b) => b.last.localeCompare(a.last))[0].id;
}

// ---------- banner cards
function bannerArt(p) {
  const last = p.five.filter(isCh).sort((a, b) => a.up - b.up || a.i - b.i).pop() || p.four.filter(isCh).pop();
  if (/Monologue/.test(p.R.name)) { const m = p.five.concat(p.four).filter(x => !isCh(x)).reverse().find(x => art("motive", x.n)); if (m) return `<img class="art ph" src="${esc(art("motive", m.n))}" alt="" loading="lazy">`; }
  const src = last && (art("pose", last.n) || art("card", last.n)); return src ? `<img class="art ph" src="${esc(src)}" alt="" loading="lazy"${art("pose", last.n) ? "" : ' style="--y:12%"'}>` : "";
}
const softTxt = R => R.soft ? `The odds of ${R.feat ? "the featured" : "a"} 5${STAR} rise with every pull from pull ${R.soft}, up to ${R.top}% on pull ${R.cap - 1}.` : "";
function bannerTip(p) {
  const R = p.R, room = R.limit ? R.limit - p.n : 1e9, row = (l, v) => `<div><span>${l}</span><b>${v}</b></div>`, inn = n => n <= 1 ? "Next pull" : "Within " + n + " pulls";
  return `<div class="bt-h"><b>${esc(R.name)}</b></div><div class="bt-pity">${room <= 0 ? "" : row(`${R.feat ? "Featured 5" : "5"}${STAR} ${R.what}`, inn(R.cap - p.c5)) + (R.soft ? row("Rising odds", p.c5 >= R.soft - 1 ? "Now" : `In ${many(R.soft - p.c5, "pull")}`) : "") + row(`4${STAR} or better`, inn(10 - p.c4)) + (R.feat ? row(`Featured 4${STAR}`, inn(20 - p.f4)) : "")}
    <small>${R.soft ? softTxt(R) + " " : ""}${R.limit ? (room > 0 ? `${many(room, "pull")} left on this banner${R.cap - p.c5 > room ? ", so the guarantee won't come up again" : ""}.` : `You've used all ${R.limit} pulls of this banner.`) : R.feat ? `Only the featured 5${STAR} resets the count, and it carries over to the next banner of this type.` : "The count carries over."}${R.shot ? ` Uses ${esc(R.shot)}.` : ""}${R.src === "fan" ? ` The ${R.cap} here comes from fan guides, not from the game's own rules yet.` : ""}</small></div>`;
}
function renderBanners() {
  const b = $("banners"), y = b.scrollTop, m = b.children.length ? snapMotion(b) : null;
  b.innerHTML = `<div class="list">${pools.map(p => `<button type="button" class="bcard${p.id === state.pool ? " on" : ""}" data-t="${p.id}" aria-pressed="${p.id === state.pool}" data-tiph="${esc(bannerTip(p))}" aria-label="${esc(p.R.name)}, ${p.c5} of ${p.R.cap}">
    <div class="pity"><div class="g"><div class="big">${p.c5}/${p.R.cap}</div><div class="lbl">${p.R.feat ? "Featured 5" : "5"}${STAR} Pity</div><div class="pbar${p.c5 >= (p.R.soft ? p.R.soft - 1 : p.R.cap * .85) ? " hot" : ""}" style="--p:${(p.c5 / p.R.cap * 100).toFixed(2)}%${p.R.soft ? `;--s:${((p.R.soft - 1) / p.R.cap * 100).toFixed(2)}%` : ""}" aria-hidden="true">${p.R.soft ? '<i class="pb-soft"></i>' : ""}<i class="pb-fill"></i></div></div>
      <div class="p"><div class="big">${p.c4}/10</div><div class="lbl">4${STAR} Pity</div></div></div>
    <div class="bfoot"><div class="bname">${esc(p.R.name)}</div>${p.R.limit ? `<div class="bleft">${many(Math.max(0, p.R.limit - p.n), "pull")} left</div>` : ""}</div>${bannerArt(p)}</button>`).join("")}</div>`;
  b.scrollTop = y; if (m) playMotion(b, m); requestAnimationFrame(more);
}
const more = () => { const b = $("banners"); $("more").classList.toggle("hide", b.scrollTop + b.clientHeight >= b.scrollHeight - 4); };
$("banners").addEventListener("scroll", more, { passive: true }); addEventListener("resize", more);
$("banners").addEventListener("click", e => { const c = e.target.closest(".bcard"); if (!c) return; state.pool = state.histPool = c.dataset.t; state.recentPage = state.histPage = 0; tipHide(); renderBanners(); renderPanels(); renderRecent(); renderHistPool(); renderHist(); $("banners").querySelector(".bcard.on").focus({ preventScroll: true }); popIn($("recent").children); });

// ---------- overview + luck
function renderPanels() {
  const p = cur(), R = p.R, mO = snapMotion($("overview")), mL = snapMotion($("luck")), left = R.cap - p.c5, room = R.limit ? R.limit - p.n : 1e9, none = "Pull more to unlock";
  const kv = (l, v, c) => `<div class="kv ${c || ""}"><span>${l}</span><b>${v}</b></div>`, avgOf = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, bw = a => a.length ? `Best ${Math.min(...a)}${DOT}Worst ${Math.max(...a)}` : none;
  $("ovTitle").textContent = R.name;
  $("overview").innerHTML = kv("Total Pulls", fmt(p.n)) + kv(`5${STAR} Pulls`, p.five.length, "g") + kv(`4${STAR} Pulls`, p.four.length, "p") + kv(`Since your last 5${STAR}`, p.any5)
    + `<div class="ov-foot">${room <= 0 ? "No pulls left on this banner" : left > room ? `<b>${many(room, "pull")}</b> left on this banner` : `${R.feat ? "Featured 5" : "5"}${STAR} guaranteed ${left <= 1 ? "<b>next pull</b>" : `within <b>${left} pulls</b>`}`}</div>`;
  const src = R.src === "fan" ? "fan guides" : "the game's own rules", want = R.feat ? p.five.filter(x => x.up) : p.five, at = want.map(x => x.at), a = avgOf(at), exp = 100 / (R.feat ? R.feat5 : R.all5), f = p.won + p.lost, rate = p.n ? p.five.length / p.n * 100 : 0;
  const h = meter(R.feat ? "Average Featured Pity" : `Average 5${STAR} Pity`, a == null ? "???" : a.toFixed(2), a == null ? 0 : (1 - (a - 1) / (R.cap - 1)) * 100, bw(at), 0, "", `How many pulls ${R.feat ? `it took to get from one featured 5${STAR} to the next` : `your 5${STAR}s on this banner took`}, on average. Lower is luckier.\n\nThe average is about ${Math.round(exp)} pulls, from ${src}.`)
    + meter("Pull Ratio", p.five.length ? rate.toFixed(2) + "%" : "???", rate / (R.all5 * 1.5) * 100, p.five.length ? `${p.five.length} in ${many(p.n, "pull")}` : none, 0, "", `The share of your pulls on this banner that were 5${STAR}. Higher is luckier.\n\nThe average is ${R.all5}%, from ${src}. The bar is full at ${(R.all5 * 1.5).toFixed(1)}%.`)
    + (R.feat ? meter("50/50 Wins", f ? (p.won / f * 100).toFixed(1) + "%" : "???", f ? p.won / f * 100 : 0, f ? `${p.won} won${DOT}${p.lost} lost` : none, 0, "", `How many of your 50/50s you won: the featured 5${STAR} instead of another one. The odds are 50%.\n\nLosing one doesn't reset your count to ${R.cap}. The next 5${STAR} is a 50/50 again, not a guaranteed one. A 5${STAR} from pull ${R.cap} is guaranteed, so it isn't counted here.`) : "")
    + meter("Guarantee", `${p.c5}/${R.cap}`, p.c5 / R.cap * 100, room <= 0 ? "No pulls left on this banner" : left > room ? `Won't come up again: ${many(room, "pull")} left on this banner` : `${many(left, "pull")} until ${R.feat ? "the featured" : "a"} 5${STAR} is certain`, 1, "", R.src === "fan" ? `The ${R.cap} here comes from fan guides, not from the game's own rules yet.` : `From the game's rules: a ${R.feat ? "featured " : ""}5${STAR} ${R.what} within ${R.cap} pulls.${R.soft ? "\n\n" + softTxt(R) : ""}`);
  $("luck").innerHTML = h; if (state.drawn) { playMotion($("overview"), mO); playMotion($("luck"), mL); }
}

// ---------- recent pulls
const tagTxt = { won: "Won 50/50", lost: "Lost 50/50", guar: "Guaranteed" };
function renderRecent() {
  const p = cur(), L = p.rows.filter(r => state.recentQ[r.q]).reverse(), per = state.recentPer; state.recentPage = Math.min(state.recentPage, Math.max(0, Math.ceil(L.length / per) - 1));
  $("recent").innerHTML = L.slice(state.recentPage * per, (state.recentPage + 1) * per).map(r => `<div class="cell q${r.q}">${avatar(r.n, r.q, { ...pic(r), pity: r.pity, tier: r.tier, spark: r.tag === "won", tip: `${r.n}\n${r.t}\nPity ${r.pity}${r.tag ? DOT + tagTxt[r.tag].toLowerCase() : ""}` })}</div>`).join("") || `<div class="empty">${p.n ? "Nothing to show with this filter" : "No pulls on this banner yet"}</div>`;
  $("recentPills").querySelectorAll(".pill").forEach(b => { const on = !!state.recentQ[b.dataset.q]; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  pager($("recentPager"), L.length, state.recentPage, per, [20, 40, 80], n => { state.recentPage = n; renderRecent(); }, n => { state.recentPer = n; state.recentPage = 0; keep(); renderRecent(); }, "Items per page");
}
$("recentPills").onclick = e => { const b = e.target.closest("[data-q]"); if (!b) return; const q = b.dataset.q, Q = state.recentQ; Q[q] = !Q[q]; if (!Q[4] && !Q[5]) Q[q] = true; state.recentPage = 0; keep(); renderRecent(); };

// ---------- history
const renderHistPool = () => { $("histPool").className = "rt"; dropdown($("histPool"), [{ v: "", l: "All banners" }, ...pools.map(p => ({ v: p.id, l: p.R.name }))], state.histPool, v => { state.histPool = v; state.histPage = 0; renderHist(); }, { label: "Banner" }); };
function renderHist() {
  const s = state.histSearch.toLowerCase(), per = state.histPer, L = allRows.filter(r => (!state.histPool || r.id === state.histPool) && state.histQ[r.q] && (!s || r.n.toLowerCase().includes(s) || r.pool.toLowerCase().includes(s))); state.histPage = Math.min(state.histPage, Math.max(0, Math.ceil(L.length / per) - 1));
  $("histRows").innerHTML = L.slice(state.histPage * per, (state.histPage + 1) * per).map(r => `<tr class="q${r.q}"><td class="no">${fmt(r.no)}</td><td class="name"><div class="c">${r.q > 3 ? avatar(r.n, r.q, { ...pic(r), cls: "sm" }) : `<span class="dot"></span>`}<span>${esc(r.n)}</span>${r.tag ? `<span class="tag ${r.tag}">${tagTxt[r.tag]}</span>` : ""}</div></td><td class="muted">${esc(r.pool)}</td><td class="num ${r.pity ? "t-" + r.tier : "muted"}">${r.pity || ""}</td><td class="muted">${esc(r.t)}</td></tr>`).join("") || `<tr><td colspan="5" class="empty">No results.</td></tr>`;
  $("histPills").querySelectorAll(".pill").forEach(b => { const on = !!state.histQ[b.dataset.q]; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  pager($("histPager"), L.length, state.histPage, per, [10, 25, 50, 100], n => { state.histPage = n; renderHist(); }, n => { state.histPer = n; state.histPage = 0; keep(); renderHist(); });
}
$("histPills").onclick = e => { const b = e.target.closest("[data-q]"); if (!b) return; state.histQ[b.dataset.q] = !state.histQ[b.dataset.q]; state.histPage = 0; keep(); renderHist(); };
$("histSearch").oninput = e => { state.histSearch = e.target.value.trim(); state.histPage = 0; renderHist(); };

// ---------- collection
let coSig = "";
function renderCollection() {
  const m = new Map(); let shard = 0, grain = 0;
  pools.forEach(p => p.rows.forEach(r => { const x = m.get(r.n) || { n: r.n, k: r.k, q: r.q, c: 0 }; x.c++; m.set(r.n, x); if (r.q === 3) grain += 15; else if (isCh(r) && x.c >= 8) shard += r.q === 5 ? 40 : 8; else shard += r.q === 5 ? 15 : 3; }));
  const mo = state.coKind === "mo", got = [...m.values()].filter(x => mo ? !isCh(x) && x.q > 3 : isCh(x)), s = state.coSearch.toLowerCase();
  const all = mo ? got : got.concat([5, 4].flatMap(q => ROSTER[q].filter(n => !m.has(n)).map(n => ({ n, k: "Character", q, c: 0 }))));
  $("coChips").innerHTML = chip(got.length, mo ? "Motives" : "Characters") + chip(shard, "Mind Shards") + chip(grain, "Mind Grains");
  $("coKind").querySelectorAll(".pill").forEach(b => { const on = b.dataset.k === state.coKind; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  $("coAll").hidden = mo; $("coAll").classList.toggle("on", state.coAll); $("coAll").setAttribute("aria-pressed", state.coAll);
  $("coQ").innerHTML = [0, 5, 4].map(q => `<button class="pill${state.coQ === q ? " on" : ""}" type="button" data-q="${q}" aria-pressed="${state.coQ === q}"${q ? ` aria-label="${q} stars"` : ""}>${q ? `<span class="cf-st q${q}">${STAR.repeat(q)}</span>` : "All"}</button>`).join("");
  const card = x => { const c = mo ? art("motive", x.n) : art("card", x.n), t = Math.min(6, x.c - 1);
    return `<div class="cv q${x.q}${x.c ? "" : " off"}">${c ? `<img class="pic${mo ? " mo" : ""}" src="${esc(c)}" alt="" loading="lazy">` : `<div class="ini">${esc(x.n.replace(/^The /, "")[0])}</div>`}${x.c ? `<span class="cv-rank${!mo && t === 6 ? " max" : ""}">${mo ? "x" + x.c : "T" + t}</span>` : ""}<div class="cv-foot"><div class="cv-name">${esc(x.n)}</div>${mo ? "" : `<div class="pips" aria-hidden="true">${[1, 2, 3, 4, 5, 6].map(i => `<i class="${x.c && i <= t ? "on" : ""}"></i>`).join("")}</div>`}${!mo && x.c > 7 ? `<div class="cv-x">+${x.c - 7} extra ${x.c === 8 ? "copy" : "copies"}</div>` : ""}</div></div>`; };
  $("coList").innerHTML = [5, 4].filter(q => !state.coQ || state.coQ === q).map(q => { const A = all.filter(x => x.q === q), L = A.filter(x => (x.c || state.coAll) && (!s || x.n.toLowerCase().includes(s))).sort((a, b) => b.c - a.c || a.n.localeCompare(b.n)); return !L.length ? "" : `<div class="coll-sec"><h3>${q}${STAR} ${mo ? "Motives" : "Characters"} &middot; ${A.filter(x => x.c).length}${!mo ? " / " + A.length : ""}</h3><div class="coll big">${L.map(card).join("")}</div></div>`; }).join("") || `<div class="empty" style="text-align:center;font-size:14px">Nothing to show.</div>`;
  const sig = [state.coKind, state.coAll, state.coQ].join("|"); if (coSig && sig !== coSig) popIn($("coList").querySelectorAll(".cv")); coSig = sig;
}
$("coHelp").dataset.tip = "Counted from your pulls. Characters you got another way, like from the story or an event, aren't in the pull history, so they show as not pulled.\n\nEach duplicate gives one Trait, up to 6: T2 means two Traits.\n\nMind Shards and Mind Grains are what your pulls gave you so far, not what you have left.";
$("coKind").onclick = e => { const b = e.target.closest("[data-k]"); if (b) { state.coKind = b.dataset.k; renderCollection(); } };
$("coQ").onclick = e => { const b = e.target.closest("[data-q]"); if (b) { state.coQ = +b.dataset.q; renderCollection(); $("coQ").querySelector(".on").focus(); } };
$("coAll").onclick = () => { state.coAll = !state.coAll; keep(); renderCollection(); };
$("coSearch").oninput = e => { state.coSearch = e.target.value.trim(); renderCollection(); };

// ---------- pages
function showView() {
  const v = location.hash === "#collection" ? "collection" : "tracker", any = allRows.length > 0; if (v === state.view) return; const first = !state.view; state.view = v;
  document.querySelectorAll(".nav a").forEach(a => { const on = a.dataset.view === v; a.classList.toggle("on", on); on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); }); moveInk(first);
  document.querySelectorAll(".view").forEach(x => x.classList.toggle("on", any && x.id === "view-" + v)); $("empty").hidden = any; if (!any) return;
  if (!first) scrollTo({ top: 0 }); if (v === "tracker") more(); playMotion($("view-" + v)); popIn($("view-" + v).querySelectorAll(".bcard,#recent .cell,.cv"));
}
document.querySelectorAll("[data-upd]").forEach(b => { b.onclick = () => modalOpen("updModal"); });
addEventListener("hashchange", showView);
window.__sp = d => { document.documentElement.classList.toggle("plain", d.look === false); D = { ...d, pools: d.pools || {}, art: d.art || {} }; };
loadJs("data/data.js").then(() => {
  compute();
  if (allRows.length) {
    const n5 = allRows.filter(r => r.q === 5), top = n5.find(r => isCh(r) && r.tag === "won" && art("card", r.n)) || n5.find(r => isCh(r) && art("card", r.n));
    $("sub").textContent = [D.uid && "UID " + D.uid, D.updated && "updated " + D.updated].filter(Boolean).join("  \u00b7  "); $("chips").innerHTML = chip(allRows.length, "Pulls") + chip(n5.length, "5" + STAR, 1);
    if (D.updated) { $("updAt").hidden = false; $("updTxt").textContent = dayTxt(D.updated) + ", " + D.updated.slice(11); }
    state.histPool = state.pool; renderBanners(); renderPanels(); renderRecent(); renderHistPool(); renderHist(); renderCollection(); pageBg(top ? art("card", top.n) : ""); state.drawn = true;
  } else $("chips").innerHTML = "";
  showView(); if (D.msg && Date.now() - D.ran < 9e4) toast(D.msg, D.state === "ok");
});
