// The Friends page (#friends): add people by username, answer requests, and see which games they play.
// Same friends as in the WuWa app: the list is remembered under its key too (wuwa._olfr.<profile>). Uses account.js for the login and the server.
// Friends show the names and UIDs they chose to. Someone with an open request, either way, shows only which games they play (games_played).
const fr = { d: null, g: {}, add: "", msg: "", bad: false, busy: "", seen: 0, err: "" };
const frK = () => "wuwa._olfr." + ac.pid, frName = p => p.display_name || p.username || "Someone";
const FR_SAID = { sent: "Request sent to @%.", accepted: "You're now friends with @%: they had already asked you.", already_sent: "You already asked @%. Waiting for their answer.", already_friends: "You're already friends with @%.", not_found: "Nobody has the username @%. Check the spelling.", self: "That's you!", no_profile: "Pick a username on the Account page first.", too_many: "You have too many requests waiting. Cancel some first." };

async function frLoad() {
  if (!ac.s || !ac.me) return; const me = ac.s.id, n = ++fr.seen;
  try {
    const L = arr(await acFetch("/rest/v1/friendships?select=requester,addressee,status,created_at,accepted_at")), ids = [...new Set(L.flatMap(f => [f.requester, f.addressee]).filter(x => x !== me))], inn = "in.(" + ids.map(encodeURIComponent).join(",") + ")";
    const soft = p => p.catch(e => { if (e.net || e.out) throw e; return []; });   // without these the names still show
    const [P, played, rows, cards] = ids.length ? await Promise.all([acFetch("/rest/v1/profiles?select=id,username,display_name,avatar&id=" + inn), soft(acFetch("/rest/v1/rpc/games_played", { body: {} })), soft(acFetch("/rest/v1/game_profiles?select=owner,game,name,uid&owner=" + inn)), soft(acFetch("/rest/v1/profile_cards?select=owner,uid&owner=" + inn))]) : [[], [], [], []];
    if (n !== fr.seen || !ac.s || ac.s.id !== me) return;   // a newer answer, or another account, came first
    const pm = new Map(arr(P).map(p => [p.id, p])), who = id => pm.get(id) || { id, username: "", display_name: "Someone" }, by = (a, b) => frName(a).localeCompare(frName(b)), G = {};
    arr(played).forEach(x => { (G[x.owner] = G[x.owner] || {})[x.game] = {}; });
    arr(rows).forEach(x => { (G[x.owner] = G[x.owner] || {})[x.game] = { name: x.name || "", uid: x.uid || "" }; });
    arr(cards).forEach(x => { if (x.uid) { const o = G[x.owner] = G[x.owner] || {}; o.wuwa = { name: "", ...o.wuwa, uid: x.uid }; } });   // the WuWa app keeps its UID on the friend card
    fr.d = { friends: L.filter(f => f.status === "accepted").map(f => ({ ...who(f.requester === me ? f.addressee : f.requester), since: f.accepted_at || f.created_at })).sort(by),
      inc: L.filter(f => f.status === "pending" && f.addressee === me).map(f => who(f.requester)).sort(by), out: L.filter(f => f.status === "pending" && f.requester === me).map(f => who(f.addressee)).sort(by) };
    fr.g = G; fr.err = ""; acSet(frK(), fr.d); acSet("hub._frg." + ac.pid, G);
  } catch (e) { if (e.out) return; fr.err = e.message; }
  frDraw();
}
async function frAdd() {
  const u = fr.add.trim().replace(/^@/, "").toLowerCase(); if (!u || fr.busy) return;
  const say = (m, bad) => { fr.msg = m; fr.bad = bad; };
  if (!U_RE.test(u)) { say("Usernames are 3 to 20 characters: a-z, 0-9 and _.", true); frDraw(); return; }
  fr.busy = "add"; say("", false); frDraw();
  try { const r = await acFetch("/rest/v1/rpc/send_friend_request", { body: { p_username: u } }), ok = r === "sent" || r === "accepted", t = (FR_SAID[r] || "Done.").replace("%", u); if (ok) { fr.add = ""; toast(t, true); await frLoad(); } else say(t, true); } catch (e) { if (!e.out) say(e.message, true); }
  fr.busy = ""; frDraw(); const i = $("frIn"); if (i && $("view-friends").classList.contains("on")) i.focus();
}
async function frDo(id, fn, done) {
  if (fr.busy) return; fr.busy = id; frDraw();
  try { const t = await fn(); await frLoad(); toast(t || done, !t); } catch (e) { if (!e.out) toast(e.message, false); }
  fr.busy = ""; frDraw();
}
const frAnswer = (p, yes) => frDo(p.id, async () => { const r = await acFetch("/rest/v1/rpc/answer_friend_request", { body: { p_from: p.id, p_accept: yes } }); return r === "too_many" ? "You have too many friends to add more." : r === "not_found" ? "They took the request back." : ""; }, yes ? "You're now friends with " + frName(p) : "Request declined");
const frRemove = (p, t) => frDo(p.id, async () => { await acFetch("/rest/v1/rpc/remove_friend", { body: { p_other: p.id } }); }, t);

// ---------- the page
const frGames = (p, names) => {   // the games you both play first
  const G = fr.g[p.id] || {}, L = ALL.filter(g => G[g.id]).sort((a, b) => !!b.added - !!a.added); if (!L.length) return names ? `<p class="hf-no">Hasn't shown any games yet</p>` : "";
  const ic = g => g.icon ? `<img class="mark pic" src="${esc(g.icon)}" alt="">` : MARK.hub;
  if (!names) return `<div class="hf-ic" aria-label="Plays ${esc(L.map(g => g.name).join(", "))}" role="img">${L.map(g => `<span data-tip="${esc(g.name)}">${ic(g)}</span>`).join("")}</div>`;
  return `<ul class="hf-g">${L.map(g => { const x = G[g.id]; return `<li>${ic(g)}<b>${esc(x.name || g.name)}</b><small>${x.name ? esc(g.name) : ""}</small>${x.uid ? `<button type="button" class="hf-uid" data-fruid="${esc(x.uid)}" aria-label="Copy ${esc(frName(p))}'s ${esc(g.name)} UID" data-tip="Copy UID">${esc(x.uid)}</button>` : ""}</li>`; }).join("")}</ul>`;
};
const frHead = (p, small) => `${acAv(p.avatar, frName(p), small ? "mid" : "lg")}<div class="hf-w"><b>${esc(frName(p))}</b><small>${p.username ? "@" + esc(p.username) : ""}</small></div>`;
function frHtml() {
  if (ac.wait || !ac.s) return `<div class="ac-p"><div class="ac-pi">${ac.wait ? acMeHtml() : acMeHtml().replace("One account for all your games", "See which games your friends play")}</div></div>`;
  if (ac.me === undefined) return `<div class="ac-p"><div class="ac-pi">${acMeHtml()}</div></div>`;
  if (!ac.me) return `<div class="ac-p"><div class="ac-pi"><div class="ac-wait"><b>Pick a username first, so friends can find you</b><div><a class="gb-o" href="#account">Pick a username</a></div></div></div></div>`;
  const d = fr.d, off = fr.busy ? "disabled" : "", sec = (t, n, h) => `<section class="hf-s"><h2>${t}${n ? `<em>${n}</em>` : ""}</h2>${h}</section>`;
  const add = `<form class="hf-add" autocomplete="off"><label class="ac-f"><span>Add a friend</span><div><input id="frIn" value="${esc(fr.add)}" maxlength="21" placeholder="Their username" spellcheck="false" autocomplete="off" aria-describedby="frMsg"><button class="gb-o" type="submit" ${fr.busy ? "disabled" : ""}>${fr.busy === "add" ? "Adding..." : "Add"}</button></div></label><small id="frMsg" role="status" class="${fr.bad ? "bad" : ""}">${esc(fr.msg)}</small></form>
    <div class="hf-you"><span>Your username</span><button type="button" data-ac="copy" data-tip="Copy your username">@${esc(ac.me.username)}</button></div>`;
  let h = `<div class="ac-p"><div class="ac-pi hf-top">${add}</div></div>`;
  if (!d) return h + (fr.err ? `<div class="ac-wait"><b>${esc(fr.err)}</b><div><button type="button" class="gb-u" data-fr="again">Try again</button></div></div>` : `<div class="ac-wait"><i class="ac-spin"></i><b>Loading your friends</b></div>`);
  if (d.inc.length) h += sec("Wants to be friends", d.inc.length, `<div class="hf-l">${d.inc.map(p => `<article class="hf-r in" aria-label="${esc(frName(p))}">${frHead(p, 1)}${frGames(p)}<div class="ac-btns"><button class="gb-o" type="button" data-fr="yes" data-id="${esc(p.id)}" ${off}>Accept</button><button class="ac-l" type="button" data-fr="no" data-id="${esc(p.id)}" ${off}>Decline</button></div></article>`).join("")}</div>`);
  h += d.friends.length ? sec("Your friends", d.friends.length, `<div class="ac-cs hf-cs">${d.friends.map(p => `<article class="ac-c hf-c" aria-label="${esc(frName(p))}"><div class="ac-ci"><div class="hf-h">${frHead(p)}</div>${frGames(p, 1)}<div class="hf-f"><small>Friends since ${dayTxt(p.since)}</small><button class="ac-l red" type="button" data-fr="rm" data-id="${esc(p.id)}" ${off}>Remove</button></div></div></article>`).join("")}</div>`)
    : !d.inc.length && !d.out.length ? `<div class="ac-wait hf-none"><span class="hf-ten">${"<i></i>".repeat(3)}</span><b>No friends here yet</b><p>Add someone by username, or send them yours.</p></div>` : "";
  if (d.out.length) h += sec("Waiting for an answer", d.out.length, `<div class="hf-l">${d.out.map(p => `<article class="hf-r" aria-label="${esc(frName(p))}">${frHead(p, 1)}${frGames(p)}<div class="ac-btns"><button class="ac-l" type="button" data-fr="cancel" data-id="${esc(p.id)}" ${off}>Cancel request</button></div></article>`).join("")}</div>`);
  return h;
}
let frWas = "";
function frDraw() {
  const A = document.activeElement, on = A && A.closest && A.closest("#view-friends"), key = !on ? "" : A.id ? "#" + A.id : A.dataset.fr ? `[data-fr="${A.dataset.fr}"]${A.dataset.id ? `[data-id="${CSS.escape(A.dataset.id)}"]` : ""}` : "", sel = key === "#frIn" ? [A.selectionStart, A.selectionEnd] : null, h = frHtml();
  if (h !== frWas) { frWas = h; $("frBody").innerHTML = h; if (key) { const n = document.querySelector("#view-friends " + key); if (n) { n.focus({ preventScroll: true }); if (sel) n.setSelectionRange(...sel); } } }
  const n = ac.s && ac.me && fr.d ? fr.d.inc.length : 0, b = $("frBadge"); b.textContent = n || ""; b.hidden = !n; $("frBtn").setAttribute("aria-label", n ? `Friends, ${n} new request${n > 1 ? "s" : ""}` : "Friends");
}
// called by account.js whenever the login or your profile changed
function frAccount() { if (!ac.s) { fr.d = null; fr.g = {}; fr.msg = ""; fr.add = ""; fr.seen++; } else if (!fr.d && ac.me) { fr.d = acJ(frK()); fr.g = acJ("hub._frg." + ac.pid) || {}; } frDraw(); }
document.addEventListener("submit", e => { if (e.target.closest(".hf-add")) { e.preventDefault(); frAdd(); } });
document.addEventListener("input", e => { if (e.target.id === "frIn") { fr.add = e.target.value; if (fr.msg) { fr.msg = ""; $("frMsg").textContent = ""; frWas = ""; } } });
document.addEventListener("click", e => {
  const u = e.target.closest("[data-fruid]"), b = e.target.closest("[data-fr]");
  if (u) { if (navigator.clipboard) navigator.clipboard.writeText(u.dataset.fruid).then(() => toast("UID copied", true)); return; }
  if (!b) return; const a = b.dataset.fr, d = fr.d || { inc: [], out: [], friends: [] }, p = [...d.inc, ...d.out, ...d.friends].find(x => x.id === b.dataset.id);
  if (a === "again") { fr.err = ""; frDraw(); frLoad(); } else if (!p) return;
  else if (a === "yes" || a === "no") frAnswer(p, a === "yes");
  else if (a === "cancel") frRemove(p, "Request cancelled");
  else if (b.classList.contains("sure")) frRemove(p, frName(p) + " removed");
  else { b.classList.add("sure"); b.textContent = "Click again to remove"; setTimeout(() => { if (b.isConnected) { b.classList.remove("sure"); b.textContent = "Remove"; } }, 4000); }
});
setInterval(() => { if (!document.hidden && !fr.busy) frLoad(); }, 3 * 6e4);
document.addEventListener("visibilitychange", () => { if (!document.hidden && !fr.busy && Date.now() - (fr.at || 0) > 3e4) { fr.at = Date.now(); frLoad(); } });
frAccount(); if (ac.s && ac.me) frLoad();
