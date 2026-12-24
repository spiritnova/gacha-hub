// The tracker page every game in the hub shares: banner cards, overview, luck rating, recent pulls, history and collection.
// A game's own script sets window.TRACK first, with its banner rules and its words (see silver-palace/silver-palace.js or zzz/zzz.js):
//   key: where this page's settings are kept   cb: the function its data file calls   ranks: { 5, 4, 3 } what the ranks are called
//   order, quiet: banners from top to bottom, and those that only show once they have pulls   calc(id, recs): one banner, worked out
//   q(r): 5, 4 or 3   isCh(r): a character?   pic(r): how to draw it   tags, or tagOf(r): words for a 5-star's tag
//   goal(p), bannerArt(p), bannerTip(p), foot(p), meters(p): what a banner's card and panels say
//   kinds: { id: { plural, all, has(x), roster(), pic(x), badge(x), pips(x), extra(x) } }   coChips(pools)   own: see planner.js
const T = window.TRACK, RANK = T.ranks, tagOf = r => T.tagOf ? T.tagOf(r) : T.tags[r.tag];
let D = { pools: {}, art: {} }, pools = [], allRows = [];
const kept = (() => { try { return JSON.parse(store.get(T.key)) || {}; } catch (e) { return {}; } })();
const state = { view: "", pool: "", recentQ: { 4: false, 5: true }, recentPer: 40, recentPage: 0, histQ: { 5: true, 4: true, 3: false }, histPer: 10, histPage: 0, histPool: "", histSearch: "", coKind: Object.keys(T.kinds)[0], coQ: 0, coAll: false, coSearch: "", ...kept };
const keep = () => { const { recentQ, recentPer, histQ, histPer, coAll } = state; store.set(T.key, JSON.stringify({ recentQ, recentPer, histQ, histPer, coAll })); };
const art = (kind, n) => D.art[kind + "-" + keyOf(n)], recsOf = id => arr(D.pools[id] && D.pools[id].records);
const cur = () => pools.find(p => p.id === state.pool), many = (n, w) => fmt(n) + " " + (n === 1 ? w : w === "copy" ? "copies" : w + "s");
const avgOf = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, NONE = "Pull more to unlock", bestWorst = a => a.length ? `Best ${Math.min(...a)}${DOT}Worst ${Math.max(...a)}` : NONE;

function compute() {
  const ids = T.order.filter(id => !arr(T.quiet).includes(id) || recsOf(id).length).concat(Object.keys(D.pools).filter(k => !T.order.includes(k)));
  pools = ids.map(id => { const c = T.calc(id, recsOf(id)), at = {}; c.five.concat(c.four).forEach(x => { at[x.i] = x; });
    c.rows = recsOf(id).map((r, i) => { const q = T.q(r), x = at[i]; return { ...r, id, no: i + 1, q, pool: c.R.name, pity: x ? x.at : null, tier: x ? tierOf(x.at, q === 5 ? c.R.cap : 10) : "", tag: q === 5 && x.st || "" }; });
    return c; });
  allRows = pools.flatMap(p => p.rows).map((r, i) => ({ r, i })).sort((a, b) => b.r.t.localeCompare(a.r.t) || b.i - a.i).map(x => x.r);
  state.pool = pools.slice().sort((a, b) => b.last.localeCompare(a.last))[0].id;
}

// ---------- banner cards
function renderBanners() {
  const b = $("banners"), y = b.scrollTop, m = b.children.length ? snapMotion(b) : null;
  b.innerHTML = `<div class="list">${pools.map(p => `<button type="button" class="bcard${p.id === state.pool ? " on" : ""}" data-t="${p.id}" aria-pressed="${p.id === state.pool}" data-tiph="${esc(T.bannerTip(p))}" aria-label="${esc(p.R.name)}, ${p.c5} of ${p.R.cap}">
    <div class="pity"><div class="g"><div class="big">${p.c5}/${p.R.cap}</div><div class="lbl">${T.goal(p)} Pity</div><div class="pbar${p.c5 >= (p.R.soft ? p.R.soft - 1 : p.R.cap * .85) ? " hot" : ""}" style="--p:${(p.c5 / p.R.cap * 100).toFixed(2)}%${p.R.soft ? `;--s:${((p.R.soft - 1) / p.R.cap * 100).toFixed(2)}%` : ""}" aria-hidden="true">${p.R.soft ? '<i class="pb-soft"></i>' : ""}<i class="pb-fill"></i></div></div>
      <div class="p"><div class="big">${p.c4}/10</div><div class="lbl">${RANK[4]} Pity</div></div></div>
    <div class="bfoot"><div class="bname">${esc(p.R.name)}</div>${p.R.limit ? `<div class="bleft">${many(Math.max(0, p.R.limit - p.n), "pull")} left</div>` : ""}</div>${T.bannerArt(p)}</button>`).join("")}</div>`;
  b.scrollTop = y; if (m) playMotion(b, m); requestAnimationFrame(more);
}
const more = () => { const b = $("banners"); $("more").classList.toggle("hide", b.scrollTop + b.clientHeight >= b.scrollHeight - 4); };
$("banners").addEventListener("scroll", more, { passive: true }); addEventListener("resize", more);
$("banners").addEventListener("click", e => { const c = e.target.closest(".bcard"); if (!c) return; state.pool = state.histPool = c.dataset.t; state.recentPage = state.histPage = 0; tipHide(); renderBanners(); renderPanels(); renderRecent(); renderHistPool(); renderHist(); $("banners").querySelector(".bcard.on").focus({ preventScroll: true }); popIn($("recent").children); });

// ---------- overview + luck
function renderPanels() {
  const p = cur(), mO = snapMotion($("overview")), mL = snapMotion($("luck")), kv = (l, v, c) => `<div class="kv ${c || ""}"><span>${l}</span><b>${v}</b></div>`;
  $("ovTitle").textContent = p.R.name;
  $("overview").innerHTML = kv("Total Pulls", fmt(p.n)) + kv(`${RANK[5]} Pulls`, p.five.length, "g") + kv(`${RANK[4]} Pulls`, p.four.length, "p") + kv(`Since your last ${RANK[5]}`, p.any5) + `<div class="ov-foot">${T.foot(p)}</div>`;
  $("luck").innerHTML = T.meters(p); if (state.drawn) { playMotion($("overview"), mO); playMotion($("luck"), mL); }
}

// ---------- recent pulls
function renderRecent() {
  const p = cur(), L = p.rows.filter(r => state.recentQ[r.q]).reverse(), per = state.recentPer; state.recentPage = Math.min(state.recentPage, Math.max(0, Math.ceil(L.length / per) - 1));
  $("recent").innerHTML = L.slice(state.recentPage * per, (state.recentPage + 1) * per).map(r => `<div class="cell q${r.q}">${avatar(r.n, r.q, { ...T.pic(r), pity: r.pity, tier: r.tier, spark: r.tag === "won", tip: `${r.n}\n${r.t}\nPity ${r.pity}${r.tag ? DOT + tagOf(r).toLowerCase() : ""}` })}</div>`).join("") || `<div class="empty">${p.n ? "Nothing to show with this filter" : "No pulls on this banner yet"}</div>`;
  $("recentPills").querySelectorAll(".pill").forEach(b => { const on = !!state.recentQ[b.dataset.q]; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  pager($("recentPager"), L.length, state.recentPage, per, [20, 40, 80], n => { state.recentPage = n; renderRecent(); }, n => { state.recentPer = n; state.recentPage = 0; keep(); renderRecent(); }, "Items per page");
}
$("recentPills").onclick = e => { const b = e.target.closest("[data-q]"); if (!b) return; const q = b.dataset.q, Q = state.recentQ; Q[q] = !Q[q]; if (!Q[4] && !Q[5]) Q[q] = true; state.recentPage = 0; keep(); renderRecent(); };

// ---------- history
const renderHistPool = () => { $("histPool").className = "rt"; dropdown($("histPool"), [{ v: "", l: "All banners" }, ...pools.map(p => ({ v: p.id, l: p.R.name }))], state.histPool, v => { state.histPool = v; state.histPage = 0; renderHist(); }, { label: "Banner" }); };
function renderHist() {
  const s = state.histSearch.toLowerCase(), per = state.histPer, L = allRows.filter(r => (!state.histPool || r.id === state.histPool) && state.histQ[r.q] && (!s || r.n.toLowerCase().includes(s) || r.pool.toLowerCase().includes(s))); state.histPage = Math.min(state.histPage, Math.max(0, Math.ceil(L.length / per) - 1));
  $("histRows").innerHTML = L.slice(state.histPage * per, (state.histPage + 1) * per).map(r => `<tr class="q${r.q}"><td class="no">${fmt(r.no)}</td><td class="name"><div class="c">${r.q > 3 ? avatar(r.n, r.q, { ...T.pic(r), cls: "sm" }) : `<span class="dot"></span>`}<span>${esc(r.n)}</span>${r.tag ? `<span class="tag ${r.tag}">${tagOf(r)}</span>` : ""}</div></td><td class="muted">${esc(r.pool)}</td><td class="num ${r.pity ? "t-" + r.tier : "muted"}">${r.pity || ""}</td><td class="muted">${esc(r.t)}</td></tr>`).join("") || `<tr><td colspan="5" class="empty">No results.</td></tr>`;
  $("histPills").querySelectorAll(".pill").forEach(b => { const on = !!state.histQ[b.dataset.q]; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  pager($("histPager"), L.length, state.histPage, per, [10, 25, 50, 100], n => { state.histPage = n; renderHist(); }, n => { state.histPer = n; state.histPage = 0; keep(); renderHist(); });
}
$("histPills").onclick = e => { const b = e.target.closest("[data-q]"); if (!b) return; state.histQ[b.dataset.q] = !state.histQ[b.dataset.q]; state.histPage = 0; keep(); renderHist(); };
$("histSearch").oninput = e => { state.histSearch = e.target.value.trim(); state.histPage = 0; renderHist(); };

// ---------- collection
let coSig = "";
// everything there is: p copies from pulls, c copies in all (with the ones added in Edit, see planner.js)
function coItems() {
  const m = new Map(), put = (n, k, q) => { const id = k + ":" + keyOf(n); if (!m.has(id)) m.set(id, { id, n, k, q, p: 0, c: 0 }); return m.get(id); };
  pools.forEach(p => p.rows.forEach(r => { put(r.n, r.k, r.q).p++; })); Object.values(T.kinds).forEach(K => { if (K.roster) K.roster().forEach(x => put(x.n, x.k, x.q)); });
  m.forEach(x => { x.c = T.own ? ownCount(x) : x.p; }); return [...m.values()];
}
const coOrder = (a, b) => b.c - a.c || a.n.localeCompare(b.n);
function renderCollection() {
  const inv = state.coKind === "inv", K = T.kinds[inv ? Object.keys(T.kinds)[0] : state.coKind], s = state.coSearch.toLowerCase(), all = coItems().filter(x => K.has(x)), got = all.filter(x => x.c), ed = !!T.own && own.edit, showAll = K.all && (state.coAll || ed); if (T.own) ownBar();
  $("coChips").innerHTML = chip(got.length, K.plural) + (T.coChips ? T.coChips(pools) : "");
  $("coKind").querySelectorAll(".pill").forEach(b => { const on = b.dataset.k === state.coKind; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  $("coAll").hidden = !K.all || ed; $("coAll").classList.toggle("on", state.coAll); $("coAll").setAttribute("aria-pressed", state.coAll);
  $("coQ").innerHTML = [0, 5, 4].map(q => `<button class="pill${state.coQ === q ? " on" : ""}" type="button" data-q="${q}" aria-pressed="${state.coQ === q}"${q ? ` aria-label="${T.rankSay[q]}"` : ""}>${q ? `<span class="cf-st q${q}">${T.rankMark[q]}</span>` : "All"}</button>`).join("");
  const card = x => { const c = K.pic(x), b = x.c ? K.badge(x) : "", P = K.pips && K.pips(x), more = x.c && K.extra ? K.extra(x) : 0;
    return `<div class="cv q${x.q}${x.c ? "" : " off"}"${ed ? ` role="button" tabindex="0" data-id="${esc(x.id)}" data-cho aria-label="Edit ${esc(x.n)}"` : ""}>${ed ? CO_PEN : ""}${c ? `<img class="pic${K.item ? " mo" : ""}" src="${esc(c)}" alt="" loading="lazy">` : `<div class="ini">${esc(x.n.replace(/^The /, "")[0])}</div>`}${b ? `<span class="cv-rank${P && P[0] === P[1] ? " max" : ""}">${b}</span>` : ""}<div class="cv-foot"><div class="cv-name">${esc(x.n)}</div>${P ? `<div class="pips" aria-hidden="true">${Array.from({ length: P[1] }, (_, i) => `<i class="${x.c && i < P[0] ? "on" : ""}"></i>`).join("")}</div>` : ""}${more ? `<div class="cv-x">+${more} extra ${more === 1 ? "copy" : "copies"}</div>` : ""}</div></div>`; };
  $("coList").innerHTML = [5, 4].filter(q => !state.coQ || state.coQ === q).map(q => { const A = all.filter(x => x.q === q), L = A.filter(x => (x.c || showAll) && (!s || x.n.toLowerCase().includes(s))).sort(ed ? (a, b) => own.ord.get(a.id) - own.ord.get(b.id) : coOrder); return !L.length ? "" : `<div class="coll-sec"><h3>${RANK[q]} ${K.plural} &middot; ${A.filter(x => x.c).length}${K.all ? " / " + A.length : ""}</h3><div class="coll big">${L.map(card).join("")}</div></div>`; }).join("") || `<div class="empty" style="text-align:center;font-size:14px">Nothing to show.</div>`;
  const sig = [state.coKind, state.coAll, state.coQ, ed].join("|"); if (coSig && sig !== coSig) popIn($("coList").querySelectorAll(".cv")); coSig = sig;
}
const CO_PEN = '<span class="ci-pen" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></span>';
$("coHelp").dataset.tip = T.coHelp;
$("coKind").onclick = e => { const b = e.target.closest("[data-k]"); if (b) { state.coKind = b.dataset.k; renderCollection(); } };
$("coQ").onclick = e => { const b = e.target.closest("[data-q]"); if (b) { state.coQ = +b.dataset.q; renderCollection(); $("coQ").querySelector(".on").focus(); } };
$("coAll").onclick = () => { state.coAll = !state.coAll; keep(); renderCollection(); };
$("coSearch").oninput = e => { state.coSearch = e.target.value.trim(); renderCollection(); };

// ---------- pages
function showView() {
  // what you own and plan needs no pulls
  const h = location.hash.slice(1), v = h && $("view-" + h) ? h : "tracker", any = allRows.length > 0 || !!T.own && v !== "tracker"; if (v === state.view) return; const first = !state.view; state.view = v;
  document.querySelectorAll(".nav a").forEach(a => { const on = a.dataset.view === v; a.classList.toggle("on", on); on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); }); moveInk(first);
  document.querySelectorAll(".view").forEach(x => x.classList.toggle("on", any && x.id === "view-" + v)); $("empty").hidden = any; if (!any) return;
  if (!first) scrollTo({ top: 0 }); if (v === "tracker") more(); playMotion($("view-" + v)); popIn($("view-" + v).querySelectorAll(".bcard,#recent .cell,.cv,.tile,.inv-tile"));
}
document.querySelectorAll("[data-upd]").forEach(b => { b.onclick = () => modalOpen("updModal"); });   // the steps

// ---------- Update pulls: a page can't read the game's files, so the button is a gachahub: link that starts hub-link.ps1. status.js says how far it is
let pull = null; const pullBtns = document.querySelectorAll("[data-pull]");
function pullShow() {
  pullBtns.forEach(b => { b.dataset.t = b.dataset.t || b.querySelector("span").innerHTML; b.disabled = !!pull; b.classList.toggle("busy", !!pull); b.querySelector("span").innerHTML = pull ? "Reading..." : b.dataset.t; });
  const st = $("pullSt"); st.textContent = pull ? pull.msg : ""; st.hidden = !pull; $("updAt").classList.toggle("off", !!pull);
}
function pullEnd(msg) { clearInterval(pull.timer); pull = null; pullShow(); if (msg) toast(msg, false, 12e3); }
function pullGo() {
  if (pull) return; pull = { t: Date.now(), msg: "Waiting for your browser...", seen: 0 }; pullShow();
  const a = document.createElement("a"); a.href = "gachahub://pulls/" + T.id; a.click();
  pull.timer = setInterval(() => {
    loadJs("../status.js").then(() => document.querySelectorAll('script[src^="../status.js"]').forEach(s => s.remove()));
    const quiet = Date.now() - (pull.seen || pull.t);
    if (!pull.seen && quiet > 25e3) pullEnd("Nothing started. If your browser asked to open Windows PowerShell, allow it. If it didn't ask, run Gacha Hub.bat once and try again.");
    else if (pull.seen && quiet > 18e4) pullEnd("This is taking too long. Look at the PowerShell window in your taskbar, or refresh this page.");
  }, 1000);
}
window.__hubStatus = s => {
  if (!pull || s.at < pull.t - 1500) return;   // what it said about an earlier click
  if (s.at !== pull.at) { pull.at = s.at; pull.seen = Date.now(); }
  if (s.state === "busy") { if (s.msg !== pull.msg) { pull.msg = s.msg; pullShow(); } return; }
  if (s.state === "error") return pullEnd(s.msg);
  if (s.state === "link") try { sessionStorage.setItem("hub.steps", "1"); } catch (e) { }
  clearInterval(pull.timer); location.reload();   // the new data says how it went
};
pullBtns.forEach(b => { b.onclick = pullGo; });
addEventListener("hashchange", showView);
window[T.cb] = d => { document.documentElement.classList.toggle("plain", d.look === false); D = { ...d, pools: d.pools || {}, art: d.art || {} }; };
loadJs("data/data.js").then(() => {
  compute(); if (T.own) ownLoad();
  if (allRows.length) {
    const n5 = allRows.filter(r => r.q === 5);
    $("sub").textContent = [D.uid && "UID " + D.uid, D.updated && "updated " + D.updated].filter(Boolean).join("  \u00b7  "); $("chips").innerHTML = chip(allRows.length, "Pulls") + chip(n5.length, RANK[5], 1);
    if (D.updated) { $("updAt").hidden = false; $("updTxt").textContent = dayTxt(D.updated) + ", " + D.updated.slice(11); }
    state.histPool = state.pool; renderBanners(); renderPanels(); renderRecent(); renderHistPool(); renderHist(); state.drawn = true;
  } else $("chips").innerHTML = "";
  if (allRows.length || T.own) { renderCollection(); pageBg(); } if (T.own) renderPlanner();
  try { if (sessionStorage.getItem("hub.steps")) { sessionStorage.removeItem("hub.steps"); $("updModal").querySelector(".modal-body").insertAdjacentHTML("afterbegin", `<p class="up-why">${esc(D.msg)}</p>`); D.msg = ""; modalOpen("updModal"); } } catch (e) { }
  showView(); if (D.msg && Date.now() - D.ran < 9e4) toast(D.msg, D.state === "ok");
});
