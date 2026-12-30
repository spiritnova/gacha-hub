// Shared by the hub and its trackers, and built like the WuWa app's own pages.
// A page sets window.HUB_BASE ("" or "../") and window.HUB_ID ("hub", "sp", "zzz") first.
const $ = id => document.getElementById(id), arr = x => Array.isArray(x) ? x : x == null ? [] : [x];
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const fmt = n => Number(n).toLocaleString("en-US"), keyOf = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const STAR = "\u2605", DOT = " \u00b7 ", REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const qi = t => `<i class="qi" tabindex="0" role="img" aria-label="Help" data-tip="${esc(t)}">?</i>`;
const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } } };
const dayTxt = t => { const d = new Date(String(t).replace(" ", "T")); return isNaN(d) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" }); };
const chev = d => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = { first: chev('<path d="m17 18-6-6 6-6"/><path d="M7 6v12"/>'), prev: chev('<path d="m15 18-6-6 6-6"/>'), next: chev('<path d="m9 18 6-6-6-6"/>'), last: chev('<path d="m7 18 6-6-6-6"/><path d="M17 6v12"/>'), down: chev('<path d="m6 9 6 6 6-6"/>') };
const mk = d => `<svg class="mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const MARK = {
  hub: mk('<path d="M8.5 5 15 11.5 8.5 18 2 11.5Z"/><path d="M15.5 6 22 12.5 15.5 19 9 12.5Z" fill="currentColor" stroke="none" opacity=".8"/>'),
  wuwa: mk('<circle cx="12" cy="12" r="10"/><path d="M12 5.5c.6 3.4 3.1 5.9 6.5 6.5-3.4.6-5.9 3.1-6.5 6.5-.6-3.4-3.1-5.9-6.5-6.5 3.4-.6 5.9-3.1 6.5-6.5Z" fill="currentColor" stroke="none"/>'),
  sp: mk('<path d="M12 2 21 12 12 22 3 12Z"/><path d="M12 7v10M8.5 12h7M12 7l-2 2.5M12 7l2 2.5"/>'),
  zzz: mk('<path d="M5 4h14L9 14h10v6H5L15 10H5Z"/>')
};
const GAMES = arr(window.GACHA_GAMES), ALL = arr(window.GACHA_ALL), BASE = window.HUB_BASE || "";
GAMES.forEach(g => { if (g.icon) MARK[g.id] = `<img class="mark pic" src="${esc(BASE + g.icon)}" alt="">`; });   // the game's own icon, when gacha-hub.ps1 found it

// ---------- game switcher (the app's name, top left)
(function gameSwitch() {
  const box = $("switch"), me = window.HUB_ID, name = me === "hub" ? "Gacha Hub" : (GAMES.find(g => g.id === me) || {}).name || "";
  const row = (id, t, s, url) => `<a ${id === me ? 'class="on" aria-current="page"' : url ? "" : 'class="off"'} ${url && id !== me ? `href="${esc(url)}"` : 'tabindex="-1"'}>${MARK[id] || MARK.hub}<b>${esc(t)}<small>${esc(id === me ? "You're here" : s)}</small></b></a>`;
  box.className = "brand gh";
  box.innerHTML = `<button class="gh-b" type="button" aria-expanded="false" aria-haspopup="true" aria-label="Switch game">${MARK[me] || MARK.hub}<span>${esc(name)}</span><svg class="gh-c" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
    <div class="gh-m">${row("hub", "Gacha Hub", "All your games", BASE + "hub.html")}${GAMES.map(g => row(g.id, g.name, g.url ? "Open tracker" : "Not found on this PC", g.url && BASE + g.url)).join("")}</div>`;
  const b = box.querySelector(".gh-b"), set = o => { box.classList.toggle("open", o); b.setAttribute("aria-expanded", o); };
  b.onclick = () => set(!box.classList.contains("open"));
  document.addEventListener("click", e => { if (!box.contains(e.target)) set(false); });
  box.addEventListener("keydown", e => { if (e.key === "Escape" && box.classList.contains("open")) { set(false); b.focus(); } });
})();

// ---------- dropdowns
// items: [{ v, l, ic }]; ic is a picture shown before the label
function dropdown(el, items, value, onChange, opts = {}) {
  const lab = i => i.ic ? `<span class="li-l"><img src="${esc(i.ic)}" alt="">${esc(i.l)}</span>` : esc(i.l), cur = () => items.find(i => String(i.v) === String(value)) || items[0] || { l: "" };
  const set = o => { el.classList.toggle("open", o); btn.setAttribute("aria-expanded", o); };
  el.classList.add("dd"); if (opts.up) el.classList.add("up");
  el.innerHTML = `<button class="dd-btn" type="button" aria-haspopup="listbox" aria-expanded="false"${opts.label ? ` aria-label="${esc(opts.label)}"` : ""}>${opts.lead || ""}<span>${lab(cur())}</span>${ICON.down}</button>
    <ul class="dd-menu" role="listbox">${items.map(i => `<li data-v="${esc(i.v)}" role="option" tabindex="-1" class="${String(i.v) === String(value) ? "sel" : ""}">${lab(i)}</li>`).join("")}</ul>`;
  const btn = el.querySelector(".dd-btn"), L = [...el.querySelectorAll("li")];
  btn.onclick = e => { e.stopPropagation(); const was = el.classList.contains("open"); ddClose(); set(!was); };
  const pick = li => { set(false); value = li.dataset.v; btn.querySelector("span").innerHTML = lab(cur()); L.forEach(x => x.classList.toggle("sel", x === li)); btn.focus(); onChange(value); };
  L.forEach(li => li.onclick = e => { e.stopPropagation(); pick(li); });
  el.onkeydown = e => { const i = L.indexOf(document.activeElement);
    if (e.key === "Escape" && el.classList.contains("open")) { e.stopPropagation(); set(false); btn.focus(); }
    else if (/^Arrow(Down|Up)$/.test(e.key)) { e.preventDefault(); set(true); L[i < 0 ? Math.max(0, L.findIndex(x => x.classList.contains("sel"))) : (i + (e.key === "ArrowDown" ? 1 : L.length - 1)) % L.length].focus(); }
    else if ((e.key === "Enter" || e.key === " ") && i >= 0) { e.preventDefault(); pick(L[i]); } };
}
const ddClose = () => document.querySelectorAll(".dd.open").forEach(d => { d.classList.remove("open"); d.querySelector(".dd-btn").setAttribute("aria-expanded", "false"); });
document.addEventListener("click", ddClose);

// ---------- pages of a list
function pager(el, total, page, per, perOptions, onPage, onPer, label = "Rows per page") {
  const pages = Math.max(1, Math.ceil(total / per)), from = total ? page * per + 1 : 0, to = Math.min(total, (page + 1) * per);
  const b = (p, off, t, ic) => `<button class="pbtn" type="button" data-p="${p}" ${off ? "disabled" : ""} aria-label="${t}">${ic}</button>`;
  el.innerHTML = `<div class="left">${label} <div></div></div><div class="right"><span class="info">${from}-${to} <span>of</span> ${fmt(total)}</span>
    ${b(0, page === 0, "First page", ICON.first)}${b(page - 1, page === 0, "Previous page", ICON.prev)}${b(page + 1, page >= pages - 1, "Next page", ICON.next)}${b(pages - 1, page >= pages - 1, "Last page", ICON.last)}</div>`;
  dropdown(el.querySelector(".left > div"), perOptions.map(n => ({ v: n, l: String(n) })), per, v => onPer(+v), { up: true, label });
  el.querySelectorAll(".pbtn").forEach(x => x.onclick = () => onPage(+x.dataset.p));
}

// ---------- motion: numbers count up, bars grow, cards rise in
const NUM_SEL = ".kv b, .meter .top b, .chip b, .bcard .big, .tile .v", NUM_RE = /\d[\d,]*(?:\.\d+)?/g, tweens = new WeakMap();
function tweenText(el, from) {
  const run = tweens.get(el), to = run && !run.done ? run.to : el.textContent; if (run && !run.done) { run.done = true; el.textContent = to; }
  if (REDUCED || document.hidden || from === to || el.children.length) return;
  const T = to.match(NUM_RE); if (!T) return;
  if (from != null && from.replace(NUM_RE, "#") !== to.replace(NUM_RE, "#")) return;
  const F = from == null ? T.map(() => "0") : from.match(NUM_RE), num = s => parseFloat(s.replace(/,/g, "")), parts = to.split(NUM_RE), id = { to, done: false }, t0 = performance.now();
  const show = (v, tok) => { const d = (tok.split(".")[1] || "").length; return v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: tok.includes(",") }); };
  tweens.set(el, id);
  const step = now => { if (tweens.get(el) !== id || id.done || !el.isConnected) return; const k = Math.min(1, Math.max(0, (now - t0) / 650)), e = 1 - Math.pow(1 - k, 3); id.done = k >= 1;
    el.textContent = k >= 1 ? to : parts.map((p, i) => i < T.length ? p + show(num(F[i]) + (num(T[i]) - num(F[i])) * e, T[i]) : p).join(""); if (k < 1) requestAnimationFrame(step); };
  step(t0);
}
const snapMotion = r => ({ nums: [...r.querySelectorAll(NUM_SEL)].map(e => e.textContent), bars: [...r.querySelectorAll(".track i")].map(e => e.style.width) });
function playMotion(r, snap) {
  if (!r || REDUCED) return;
  r.querySelectorAll(NUM_SEL).forEach((el, i) => tweenText(el, !snap ? null : i < snap.nums.length ? snap.nums[i] : el.textContent));
  const bars = [...r.querySelectorAll(".track i")].filter((el, i) => { const from = snap ? snap.bars[i] : "0%"; if (from == null || from === el.style.width) return false; el.dataset.to = el.style.width; el.style.transition = "none"; el.style.width = from; return true; });
  if (bars.length) { void r.offsetWidth; bars.forEach(el => { el.style.transition = ""; el.style.width = el.dataset.to; }); }
}
function popIn(els) {
  if (REDUCED) return; els = [...els]; els.forEach(el => el.classList.remove("pop-in"));
  const seen = els.filter(el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }); if (!seen.length) return;
  seen.forEach((el, i) => el.style.setProperty("--i", Math.min(i, 16))); void seen[0].offsetWidth; seen.forEach(el => el.classList.add("pop-in"));
}
// the line under the current page's link glides between them
const nav = document.querySelector(".nav"), ink = nav && nav.appendChild(Object.assign(document.createElement("i"), { className: "nav-ink" }));
function moveInk(still) { const a = nav && nav.querySelector("a.on"); if (!a) return; if (still) ink.style.transition = "none"; ink.style.width = a.offsetWidth * .8 + "px"; ink.style.transform = `translateX(${a.offsetLeft + a.offsetWidth * .1}px)`; if (still) { void ink.offsetWidth; ink.style.transition = ""; } }
addEventListener("resize", () => moveInk(true)); addEventListener("load", () => moveInk(true));

// ---------- hover text: data-tip is plain text, data-tiph is markup made by the page
const tipEl = document.body.appendChild(Object.assign(document.createElement("div"), { id: "tip" })); tipEl.setAttribute("role", "tooltip");
let tipOn = null;
function tipShow(el) {
  tipOn = el; const h = el.dataset.tiph; tipEl.className = h ? "rich" : ""; if (h) tipEl.innerHTML = h; else tipEl.textContent = el.dataset.tip; tipEl.classList.add("on");
  const r = el.getBoundingClientRect(), w = tipEl.offsetWidth, H = tipEl.offsetHeight, W = document.documentElement.clientWidth, side = h && r.right + 10 + w < W;
  tipEl.style.left = (side ? r.right + 10 : Math.max(8, Math.min(W - w - 8, r.left + r.width / 2 - w / 2))) + "px";
  tipEl.style.top = (side ? Math.max(8, Math.min(innerHeight - H - 8, r.top)) : r.top - H - 8 > 8 ? r.top - H - 8 : r.bottom + 8) + "px";
}
const tipHide = () => { tipOn = null; tipEl.classList.remove("on"); };
document.addEventListener("pointerover", e => { const t = e.target.closest && e.target.closest("[data-tip],[data-tiph]"); if (t !== tipOn) t ? tipShow(t) : tipHide(); });
document.addEventListener("focusin", e => { const t = e.target.closest("[data-tip],[data-tiph]"); if (t && t.matches(":focus-visible")) tipShow(t); });
document.addEventListener("focusout", tipHide); addEventListener("scroll", tipHide, { passive: true, capture: true });

// ---------- messages, top right
let toastT = 0;
function toast(msg, ok, ms = 5000) {
  const s = $("status"); clearTimeout(toastT); s.style.setProperty("--st-ms", ms + "ms"); $("statusMsg").textContent = msg;
  s.className = "status " + (ok ? "ok" : "err"); void s.offsetWidth; s.classList.add("timed"); toastT = setTimeout(() => s.classList.add("hidden"), ms);
}
$("status").querySelector(".st-x").onclick = () => { clearTimeout(toastT); $("status").classList.add("hidden"); };

// ---------- pop-up windows
let modBack = null;
function modalOpen(id) { modBack = document.activeElement; const m = $(id); m.classList.remove("closing"); m.hidden = false; document.body.style.overflow = "hidden"; m.querySelector("[data-close]").focus(); }
function modalClose(m) { if (m.hidden || m.classList.contains("closing")) return; m.classList.add("closing"); document.body.style.overflow = ""; setTimeout(() => { m.hidden = true; m.classList.remove("closing"); }, REDUCED ? 0 : 170); if (modBack) modBack.focus(); }
let pressAt = null; document.addEventListener("pointerdown", e => { pressAt = e.target; }, true);
document.querySelectorAll(".modal").forEach(m => { m.addEventListener("click", e => { if (e.target.closest("[data-close]") || e.target === m && pressAt === m) modalClose(m); });
  m.addEventListener("keydown", e => { if (e.key === "Escape") modalClose(m); else if (e.key === "Tab") { const L = [...m.querySelectorAll("button,a[href],input")], i = L.indexOf(document.activeElement); e.preventDefault(); L[(i + (e.shiftKey ? L.length - 1 : 1)) % L.length].focus(); } }); });

// ---------- looks: the hub has one (shared/hub.css), a tracker two; their styles are in <tracker>/look, their pictures in <tracker>/data/look
const OWN = { sp: [["letter", "Letter", "#f1f0f0", "#1b2a8f"], ["night", "Night sky", "#0d0e1a", "#ecd59c"]], zzz: [["street", "Street", "#efefef", "#c9ea00"], ["blackout", "Blackout", "#111", "#dbff00"]] }[window.HUB_ID] || [];
// what's behind the page: a class and a picture, or only a class for something the styles draw
const OWN_BG = { letter: ["sheet letter.jpg", "edge edge.png", "magnifier magnifier.png", "typewriter typewriter.png"], night: ["sheet night.jpg", "board board.png"], street: ["zz z.png", "word word.png", "wedge", "film"], blackout: ["zz z.png", "word word.png", "wedge", "film"] };
const swatch = t => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="${t[2]}" stroke="${t[3]}" stroke-width="3.5"/></svg>`);
let bgKey = "";
function pageBg() {
  const own = document.documentElement.dataset.theme; if (!OWN_BG[own] || own === bgKey) return; bgKey = own;
  let L = $("pageBg"); if (!L) { L = document.createElement("div"); L.id = "pageBg"; L.setAttribute("aria-hidden", "true"); document.body.prepend(L); }
  const i = document.createElement("i"), old = [...L.children]; i.className = "own"; i.innerHTML = OWN_BG[own].map(x => x.split(" ")).map(([c, p]) => p ? `<img class="${c}" src="data/look/${p}" alt="">` : `<b class="${c}"></b>`).join(""); L.append(i); setTimeout(() => old.forEach(x => x.remove()), 850);
}
function lookMenus() {
  const T = $("themeBox"); if (!T || !OWN.length) return;
  dropdown(T, OWN.map(t => ({ v: t[0], l: t[1], ic: swatch(t) })), document.documentElement.dataset.theme, v => { const r = document.documentElement; store.set(HUB_ID + ".look", v); if (!REDUCED) { r.classList.add("theme-fade"); setTimeout(() => r.classList.remove("theme-fade"), 450); } lookApply(); pageBg(); }, { label: "Colour theme" });
}
lookMenus(); addEventListener("storage", e => { if (OWN.length && e.key === HUB_ID + ".look") { lookApply(); lookMenus(); pageBg(); } });

// ---------- parts used by more than one page
const tierOf = (n, cap) => n / cap <= .56 ? "good" : n / cap <= .81 ? "mid" : "bad";   // same split as the WuWa app: 45 and 65 of 80
// o: { pic, crop: [x, y], pity, tier, spark, sq, cls, tip }
function avatar(name, q, o = {}) {
  const ini = esc(String(name || "?").replace(/^The /, "").split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase());
  const img = !o.pic ? `<span class="ini">${ini}</span>` : o.crop ? `<img class="crop" src="${esc(o.pic)}" alt="" style="--x:${o.crop[0]};--y:${o.crop[1]}">` : `<i style="background-image:url(&quot;${esc(o.pic)}&quot;)"></i>`;
  const spark = o.spark ? `<svg class="spark" viewBox="0 0 24 24" fill="#ffd21f" aria-hidden="true"><path d="M14 3.5c.5 4 3 6.5 7 7-4 .5-6.5 3-7 7-.5-4-3-6.5-7-7 4-.5 6.5-3 7-7Z"/><path d="M6 2c.25 1.9 1.4 3.05 3.3 3.3C7.4 5.55 6.25 6.7 6 8.6 5.75 6.7 4.6 5.55 2.7 5.3 4.6 5.05 5.75 3.9 6 2Z"/></svg>` : "";
  return `<div class="av q${q} ${o.wp ? "wp" : "ch"} ${o.cls || ""}"${o.tip ? ` data-tip="${esc(o.tip)}" role="img" aria-label="${esc(o.tip.replace(/\n/g, ", "))}"` : ""}><div class="img">${img}</div>${o.pity != null ? `<b class="badge bg-${o.tier}">${o.pity}</b>` : ""}${spark}</div>`;
}
function meter(label, value, pct, cap, muted, cls, tip) {
  return `<div class="meter ${cls || ""}"${tip ? ` data-tip="${esc(tip)}" tabindex="0"` : ""}><div class="top"><span>${label}</span><b>${value}</b></div><div class="track"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>${cap ? `<div class="cap ${muted ? "muted" : ""}">${cap}</div>` : ""}</div>`;
}
const CHIP_STAR = '<svg class="chip-star" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.6 2.9 6.1 6.6.9-4.8 4.6 1.2 6.6-5.9-3.2-5.9 3.2 1.2-6.6L2.5 9.6l6.6-.9Z"/></svg>';
const chip = (n, l, gold) => `<div class="chip${gold ? " g" : ""}">${gold ? CHIP_STAR : ""}<b>${fmt(n)}</b><small>${l}</small></div>`;
// a script file next to the page (data files are scripts, because a page opened from disk can't read plain files)
const loadJs = src => new Promise(ok => { const s = document.createElement("script"); s.src = src + "?t=" + Date.now(); s.onload = () => ok(true); s.onerror = () => ok(false); document.head.append(s); });

// ---------- reading behind the open page: started from a .bat, gacha-hub.ps1 opens the page first and then gets the new pulls. status.js says how
// far it is: ids (the games it does) and done (the ones that are ready). The line at the very top moves meanwhile, and #pullSt has the words.
// RUN.got(ids) shows new data without a reload, RUN.end() says how it went.
const RUN = { on: false, ids: [], done: [], from: 0, msg: "", out: {}, over: 0, timer: 0, wait: Promise.resolve(), got: null, end: null, show: () => { const e = $("pullSt"); e.textContent = RUN.on ? RUN.msg : ""; e.hidden = !RUN.on; } };
const runLook = () => loadJs(BASE + "status.js").then(() => document.querySelectorAll('script[src*="status.js?"]').forEach(s => s.remove()));
// when a page opens: now, and a few more times in case it was too early
const runFirst = () => { [1, 2.5, 5, 9].forEach(t => setTimeout(() => { if (!RUN.on) runLook(); }, t * 1000)); return runLook(); };
const loadData = async src => await loadJs(src) || (await new Promise(ok => setTimeout(ok, 250)), loadJs(src));   // it may be written right now
const runMine = id => RUN.on && RUN.ids.includes(id) && !RUN.done.includes(id);
document.body.insertAdjacentHTML("afterbegin", '<div id="loadbar"></div>');
window.__hubStatus = s => { if (s.run) { RUN.out = s.out || {}; runSay(s); } if (window.onHubStatus) onHubStatus(s); };   // onHubStatus: a button that waits for its answer
function runSay(s) {
  const old = Date.now() - s.at > 18e4, busy = s.state === "busy"; if (s.at <= RUN.over) return;   // over: said and done
  if (!RUN.on) { if (old || !busy && s.at < performance.timeOrigin) return; Object.assign(RUN, { on: true, done: [], timer: setInterval(runLook, 1000) }); $("loadbar").classList.add("on"); }
  if (busy && old) return RUN.over = s.at, runStop("Reading your pulls stopped before it was done. Close the PowerShell window if it's still open, and start it again.");
  if (s.state === "error" || s.state === "idle") { RUN.over = s.at; return runStop(s.msg); }
  RUN.ids = arr(s.ids); if (busy && s.msg !== RUN.msg) { RUN.msg = s.msg; RUN.show(); } if (!RUN.got) return;   // the page is still loading: the next look at status.js does the rest
  const more = arr(s.done).filter(id => !RUN.done.includes(id)); RUN.done = arr(s.done); RUN.from = s.from;
  if (more.length) RUN.wait = RUN.wait.then(() => RUN.got(more));   // one after the other, and what came of it is said last
  if (!busy) { RUN.over = s.at; runStop(); RUN.wait = RUN.wait.then(RUN.end); } else RUN.show();
}
function runStop(msg) {
  clearInterval(RUN.timer); RUN.on = false; RUN.msg = ""; $("loadbar").classList.remove("on"); RUN.show();
  if (msg) toast(msg, false, 12e3);
}
// new data waits while something is open that it would pull away: a window, a list, the tour, the Collection's Edit
const runFree = () => new Promise(ok => { const f = () => document.querySelector(".modal:not([hidden]),.dd.open,.tour") || typeof own !== "undefined" && own.edit ? setTimeout(f, 400) : ok(); f(); });

document.addEventListener("load", e => { if (e.target.tagName === "IMG") e.target.classList.add("ld"); }, true);
