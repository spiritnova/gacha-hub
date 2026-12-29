// What you own: the Collection's Edit, the free copies and the Backup. For games whose script sets TRACK.own (zzz/zzz.js has all of it,
// silver-palace/silver-palace.js only this part). Loaded before tracker.js, which draws the rest of the page.
//   kinds: how an item of each kind is edited (dup, rank or count)    gifts: copies everyone can get without pulling: { id, n, k, q, from, on }
//   me: the main characters you choose from    more(x): something extra in an item's window
// With coins in it, shared/planner.js is there too: the Inventory and the Pull Planner.
const OWN_T = window.TRACK.own, PLANS = !!OWN_T.coins, GIFTS = OWN_T.gifts || [], num = (v, d = 0) => { const x = parseFloat(v); return isFinite(x) ? x : d; }, whole = v => Math.max(0, Math.floor(num(v)));
const own = { edit: false, snap: null, ord: null, adj: {}, rank: {}, gift: {}, inv: {}, plan: {}, key: "" };
const ownRead = k => { try { return JSON.parse(store.get(TRACK.key + "." + k + own.key)) || null; } catch (e) { return null; } }, ownSave = (k, v) => store.set(TRACK.key + "." + k + own.key, JSON.stringify(v));
// kept per account. What was entered before the account was known moves to it at the first real read
function ownLoad() {
  own.key = "."; const loose = ["coll", "inv", "plan"].map(k => [k, ownRead(k)]);
  if (D.uid) { own.key = "." + D.uid; loose.forEach(([k, v]) => { if (v && !ownRead(k)) ownSave(k, v); }); }
  const c = ownRead("coll") || {}; own.adj = c.adj || {}; own.rank = c.rank || {}; own.gift = c.gift || {}; if (!PLANS) return;
  own.inv = Object.assign({ at: 0, sigAt: 0, subEnd: 0, renew: true, bought: 0, month: "" }, ownRead("inv"));
  own.plan = Object.assign({ b: 0, re: false, goal: 1, both: 0, days: "", play: true, spend: true }, ownRead("plan"));
}
const collNow = () => ({ adj: own.adj, rank: own.rank, ...(GIFTS.length && { gift: own.gift }) }), collPut = o => { own.adj = o.adj; own.rank = o.rank; own.gift = o.gift || {}; };
const collSave = () => ownSave("coll", collNow()), invSave = () => ownSave("inv", own.inv);
const planSave = () => { const { b, re, who0, who1, goal, both, days, play, spend } = own.plan; ownSave("plan", { b, re, who0, who1, goal, both, days, play, spend }); };
// ---------- Backup: all of it in one file, and back. A file is read as data only: what isn't a number, a date or a known word is left out
function backupSave() {
  const d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-"), { b, re, who0, who1, goal, both, days, play, spend } = own.plan, a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: "gacha-hub", game: TRACK.id, uid: D.uid || "", made: day, coll: collNow(), ...(OWN_T.me && { me: store.get(TRACK.key + ".me") || OWN_T.me[0] }), ...(PLANS && { inv: own.inv, plan: { b, re, who0, who1, goal, both, days, play, spend } }) }, null, 1)], { type: "application/json" }));
  a.download = `gacha-hub-${TRACK.id}-${day}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4); modalClose($("bkModal")); toast("Backup saved to your downloads", true);
}
function backupRead(text) {
  let j = null; try { j = JSON.parse(text); } catch (e) { } if (!j || j.app !== "gacha-hub" || j.game !== TRACK.id) return null;
  const int = (v, lo, hi) => { const n = Math.round(Number(v)); return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : 0; }, ids = (o, lo, hi) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => /^[a-z]+:[a-z0-9]{1,60}$/i.test(k) && int(v, lo, hi)).map(([k, v]) => [k, int(v, lo, hi)]));
  const I = j.inv || {}, P = j.plan || {}, amount = v => v === "" || v == null || !isFinite(Number(v)) ? "" : String(int(v, 0, 1e9)), name = v => typeof v === "string" ? v.slice(0, 80) : undefined, G = (j.coll || {}).gift || {};
  return { uid: /^\d{6,12}$/.test(j.uid) ? j.uid : "", coll: { adj: ids((j.coll || {}).adj, -999, 999), rank: ids((j.coll || {}).rank, 2, 5), gift: Object.fromEntries(GIFTS.filter(g => typeof G[g.id] === "boolean").map(g => [g.id, G[g.id]])) }, me: OWN_T.me && OWN_T.me.includes(j.me) ? j.me : "",
    ...(PLANS && { inv: { ...Object.fromEntries(Object.keys(OWN_T.coins).map(id => [id, amount(I[id])])), at: int(I.at, 0, Date.now()), sigAt: int(I.sigAt, 0, Date.now()), subEnd: int(I.subEnd, 0, Date.now() + 1e12), renew: I.renew !== false, bought: int(I.bought, 0, OWN_T.shop.max), month: /^\d{4}-\d\d$/.test(I.month) ? I.month : "" },
    plan: { b: P.b ? 1 : 0, re: !!P.re, who0: name(P.who0), who1: name(P.who1), goal: int(P.goal, 1, 9), both: int(P.both, 0, 9), days: amount(P.days), play: P.play !== false, spend: P.spend !== false } }) };
}
function backupPut(o) { ["coll", "inv", "plan"].forEach(k => { if (o[k]) ownSave(k, o[k]); }); if (o.me) store.set(TRACK.key + ".me", o.me); ownLoad(); if (own.edit) { own.edit = false; own.snap = null; } if (PLANS) { sigSince.k = ""; $("coInv").innerHTML = ""; } ownRedraw(); }
function backupLoad() {
  const f = document.createElement("input"); f.type = "file"; f.accept = ".json,application/json";
  f.onchange = async () => {
    const file = f.files[0]; if (!file) return; const o = file.size < 1e6 ? backupRead(await file.text()) : null;
    if (!o) return toast("That isn't a backup from this page. Its name starts with gacha-hub-" + TRACK.id + ".", false, 8e3);
    const was = JSON.parse(JSON.stringify({ coll: collNow(), me: OWN_T.me ? store.get(TRACK.key + ".me") || OWN_T.me[0] : "", ...(PLANS && { inv: own.inv, plan: own.plan }) })); backupPut(o); modalClose($("bkModal"));
    undoBar(o.uid && D.uid && o.uid !== D.uid ? `Backup loaded. It's from another account (UID ${o.uid})` : "Backup loaded", () => backupPut(was));
  };
  f.click();
}
$("coBackup").onclick = () => modalOpen("bkModal"); $("bkSave").onclick = backupSave; $("bkLoad").onclick = backupLoad;

// ---------- something you can take back for a few seconds
function undoBar(msg, undo) {
  let b = $("undoBar"); if (!b) { b = document.body.appendChild(document.createElement("div")); b.id = "undoBar"; b.setAttribute("role", "status"); }
  clearTimeout(undoBar.t); b.innerHTML = `<span>${esc(msg)}</span><button type="button" class="undo-btn">Undo</button><i class="undo-time"></i>`; b.classList.remove("out", "in"); void b.offsetWidth; b.classList.add("in");
  const hide = () => { b.classList.add("out"); b.classList.remove("in"); }; b.querySelector("button").onclick = () => { clearTimeout(undoBar.t); hide(); undo(); }; undoBar.t = setTimeout(hide, 6000);
}

// ================================================================== Collection: Edit
// Counts are your pulls plus what you set here. A duplicate level needs one copy more than its number (M2 = 3 copies). W-Engines keep
// every copy apart until one is overclocked with the others, as in the game: rank says how far.
const rankOf = x => x.c ? Math.max(1, Math.min(5, x.c, own.rank[x.id] || 1)) : 0, dupOf = c => c > 0 ? Math.min(6, c - 1) : -1;
const ownCount = x => Math.max(0, x.p + (own.adj[x.id] || 0)), setAdj = (id, a) => { if (a) own.adj[id] = a; else delete own.adj[id]; };
const ownItem = id => coItems().find(x => x.id === id), how = x => OWN_T.kinds[x.k];
function ownSet(id, v) {
  const x = ownItem(id), H = how(x);
  if (H.type === "dup") setAdj(id, v === dupOf(x.p) ? 0 : v + 1 - x.p);        // a level your pulls already show keeps them as they are
  else if (H.type === "count") setAdj(id, Math.max(0, v) - x.p);
  else if (v <= 0) { setAdj(id, -x.p); delete own.rank[id]; }
  else { if (x.c < v) setAdj(id, v - x.p); if (v > 1) own.rank[id] = v; else delete own.rank[id]; }
  collSave();
}
const PENCIL = "M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z", TICK = "M4.5 12.5 9.5 17.5 19.5 6.5";
const ownSnap = () => JSON.stringify(collNow()), ownBack = s => { collPut(JSON.parse(s)); collSave(); ownRedraw(); };
const ownRedraw = () => { renderCollection(); if (PLANS) renderPlanner(); };
function ownEnd(keepIt) {
  const before = own.snap, now = ownSnap(); own.edit = false; own.snap = null; if (!keepIt) { collPut(JSON.parse(before)); collSave(); } ownRedraw();
  if (before !== now) undoBar(keepIt ? "Collection changes saved" : "Changes discarded", () => ownBack(keepIt ? before : now));
}
$("coEdit").onclick = () => { if (own.edit) return ownEnd(true); own.snap = ownSnap(); own.ord = new Map(coItems().sort(coOrder).map((x, i) => [x.id, i])); own.edit = true; ownRedraw(); };
$("coReset").onclick = () => ownEnd(false);
function ownBar() {   // the buttons above the cards
  const e = $("coEdit"), inv = state.coKind === "inv"; e.classList.toggle("on", own.edit); e.querySelector("span").textContent = own.edit ? "Done" : "Edit"; e.querySelector("path").setAttribute("d", own.edit ? TICK : PENCIL); $("coReset").hidden = !own.edit; $("coBackup").hidden = own.edit;
  if (GIFTS.length) { $("coGift").hidden = own.edit; $("coGift").classList.toggle("tell", !store.get(TRACK.key + ".gifts")); }   // a dot until it was opened once
  if (!PLANS) return;
  $("coPanel").classList.toggle("inv-mode", inv); $("coList").hidden = $("coFilt").hidden = inv; $("coInv").hidden = !inv; $("coChips").hidden = inv;
  if (!inv) $("coInv").innerHTML = ""; else if (!$("coInv").innerHTML) { $("coInv").innerHTML = invForm(false); invBind($("coInv")); invStatus(); popIn($("coInv").querySelectorAll(".inv-tile")); }
}
// Free copies: from the story, a login event and so on. They're never in the pull history, so each has a switch. A new one in the list
// starts as g.on says
const giftOn = g => own.gift[g.id] == null ? !!g.on : own.gift[g.id];
const giftRow = (g, solo) => { const x = ownItem(g.k + ":" + keyOf(g.n)); return `<div class="gf-row${solo ? " solo" : ""}">${solo ? "" : avatar(g.n, g.q, { ...TRACK.pic(x) })}<span class="gf-t"><b${solo ? "" : ` class="q${g.q}"`}>${solo ? "Free copy" : esc(g.n)}</b><small>${esc(g.from)}</small></span><button type="button" class="sw" role="switch" aria-checked="${giftOn(g)}" aria-label="Free copy of ${esc(g.n)}" data-gift="${g.id}"><i></i></button></div>`; };
const giftFlip = b => { const g = GIFTS.find(x => x.id === b.dataset.gift); own.gift[g.id] = !giftOn(g); collSave(); b.setAttribute("aria-checked", giftOn(g)); ownRedraw(); };
if (GIFTS.length) {
  $("coGift").onclick = () => { $("gfList").innerHTML = GIFTS.map(g => giftRow(g)).join(""); store.set(TRACK.key + ".gifts", "1"); $("coGift").classList.remove("tell"); modalOpen("gfModal"); popIn($("gfList").children); $("gfList").querySelector("button").focus(); };
  $("gfList").onclick = e => { const b = e.target.closest("[data-gift]"); if (b) giftFlip(b); };
}
// the window for one item
const edit = { id: "" };
function editSteps(x) {
  const H = how(x), at = H.type === "dup" ? dupOf(x.c) : rankOf(x), from = H.type === "dup" ? 0 : 1, to = H.type === "dup" ? 6 : 5, none = from - 1, pulled = H.type === "dup" ? dupOf(x.p) : -1;
  const tip = i => i === none ? "You don't have it" : H.say(i) + (i <= pulled ? x.f ? "\n\nAlready counted, with the free copy" : "\n\nYour pulls already show this" : ""), low = x.free ? from : none;   // the main character can't be missing
  return `<div class="ch-seg" role="radiogroup" aria-label="${esc(x.n)}: ${esc(H.what)}">${Array.from({ length: to - low + 1 }, (_, n) => n + low).map(i => `<button type="button" role="radio" aria-checked="${i === at}" tabindex="${i === at ? 0 : -1}" class="ch-s${i === none ? " no" : ""}${i === at ? " on" : i !== none && i < at ? " lit" : ""}" data-set="${i}" data-tip="${esc(tip(i))}">${i === none ? "Not owned" : H.lv + i}</button>`).join("")}</div>`;
}
const stepper = (label, tip, n, min, attr) => `<div class="ch-sp"><span>${label}${qi(tip)}</span><div class="adj"><button type="button" ${attr}="-1" aria-label="One less" ${n <= min ? "disabled" : ""}>&minus;</button><span>${n}</span><button type="button" ${attr}="1" aria-label="One more">+</button></div></div>`;
function editDraw(first) {
  const x = ownItem(edit.id), H = how(x), K = Object.values(TRACK.kinds).find(k => k.has(x)), more = H.type === "dup" ? Math.max(0, x.c - 7) : H.type === "rank" ? x.c - rankOf(x) : 0;
  const st = !x.c ? "Not owned" : H.type === "count" ? many(x.c, H.word || "copy") : K.badge(x) + (more ? `${DOT}${more} ${H.type === "dup" ? "extra" : "spare"}` : "");
  $("chHead").innerHTML = `${avatar(x.n, x.q, { ...TRACK.pic(x) })}<span class="ch-t"><b>${esc(x.n)}</b><small>${esc(st)}</small></span>`;
  $("chBody").innerHTML = (H.type === "count" ? stepper("Copies", H.tip, x.c, 0, "data-count") : `<h3 class="hq">${H.what}${qi(H.tip)}</h3>${editSteps(x)}` + (H.type === "rank" && x.c ? stepper("Spare copies", H.spare, more, 0, "data-spare") : "")) + (x.gift ? `<div class="gf-list">${giftRow(x.gift, true)}</div>` : "") + (OWN_T.more ? OWN_T.more(x) : "");
  if (first) popIn($("chBody").querySelectorAll(".ch-s"));
}
function editOpen(id) { edit.id = id; editDraw(true); modalOpen("chModal"); const f = $("chBody").querySelector(".ch-s.on,button:not(:disabled)"); if (f) f.focus(); }
$("coList").addEventListener("click", e => { const c = own.edit && e.target.closest("[data-id]"); if (c) editOpen(c.dataset.id); });
$("coList").addEventListener("keydown", e => { const c = own.edit && (e.key === "Enter" || e.key === " ") && e.target.closest("[data-id]"); if (c) { e.preventDefault(); editOpen(c.dataset.id); } });
$("chBody").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const x = ownItem(edit.id), d = b.dataset;
  if (d.gift) { giftFlip(b); return setTimeout(() => { editDraw(); const f = $("chBody").querySelector("[data-gift]"); if (f) f.focus({ preventScroll: true }); }, 160); }   // after the switch has moved
  if (d.me) { store.set(TRACK.key + ".me", d.me); editDraw(); ownRedraw(); return $("chBody").querySelector(`[data-me="${d.me}"]`).focus({ preventScroll: true }); }
  if (d.set != null) ownSet(x.id, +d.set); else if (d.count) ownSet(x.id, x.c + +d.count); else if (d.spare) { setAdj(x.id, (own.adj[x.id] || 0) + +d.spare); collSave(); } else return;
  editDraw(); ownRedraw(); const sel = d.set != null ? `[data-set="${d.set}"]` : d.count ? `[data-count="${d.count}"]` : `[data-spare="${d.spare}"]`, f = $("chBody").querySelector(sel); if (f) (f.disabled ? f.parentNode.lastElementChild : f).focus({ preventScroll: true });
  if (f && d.set != null) { f.classList.add("pop"); tipHide(); }
});
$("chBody").addEventListener("keydown", e => { if (!/^Arrow(Left|Right)$/.test(e.key) || !e.target.matches(".ch-s")) return; e.preventDefault(); const n = e.key === "ArrowRight" ? e.target.nextElementSibling : e.target.previousElementSibling; if (n) n.click(); });
