// The Account page (#account): one Google sign-in for the whole hub, and your name and UID in each game.
// It's the same account as the WuWa app's Friends, and the same login: both keep it in this browser under wuwa._ol.<profile>,
// where <profile> is the WuWa app's profile in use (p1 when there's none), so signing in here signs you in there too.
// The online part is a database (Supabase): its rules decide who may read what (WuWa repo, web/supabase). The key is the public one.
// Names and UIDs are kept on this PC (hub.gp.<profile>). Only what you choose to show is sent: a name with "Show to friends", a UID with "Show my UID".
const AC = { url: "https://dgdgwxmttlajyrsvmjsb.supabase.co", key: "sb_publishable_GETE3qWi5joNsnw0bJUaBg_Pm82fJhe", site: "https://wuwa-companion-web.vercel.app" };
// s: the login { at, rt, exp, id, name }; me: your profile (null: not made yet, undefined: not known); wait: a sign-in under way; off: the games table isn't there
const ac = { pid: "p1", s: null, me: undefined, wait: null, form: null, g: {}, any: false, off: false, busy: false, err: "", R: {} };
const acJ = k => { try { return JSON.parse(store.get(k) || "null"); } catch (e) { return null; } };
const acSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
const acK = k => "wuwa._" + k + "." + ac.pid, acWk = () => "hub._olw." + ac.pid;
const acProf = () => { const P = acJ("wuwa.profiles"), L = arr(P && P.list); return L.find(p => p.id === P.cur) || L[0] || { id: "p1", name: "", uid: "" }; };
const acHex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, "0")).join("");
const acB64 = a => btoa(String.fromCharCode.apply(null, new Uint8Array(a))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const NET = "Couldn't reach the server. Check your internet connection.", U_RE = /^[a-z0-9_]{3,20}$/;
const uidOk = (id, u) => (id === "wuwa" ? /^\d{6,12}$/ : /^\d{6,15}$/).test(u || "");

// ---------- the server
async function acFetch(path, o = {}, auth = true) {
  const h = { apikey: AC.key }; if (o.body !== undefined) h["Content-Type"] = "application/json"; if (o.prefer) h.Prefer = o.prefer; if (auth) h.Authorization = "Bearer " + await acToken();
  let r; try { r = await fetch(AC.url + path, { method: o.method || (o.body !== undefined ? "POST" : "GET"), headers: h, cache: "no-store", body: o.body !== undefined ? JSON.stringify(o.body) : undefined }); } catch (e) { throw Object.assign(new Error(NET), { net: true }); }
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { }
  if (!r.ok) throw Object.assign(new Error(j && (j.message || j.msg || j.error_description) || "The server said " + r.status), { status: r.status, code: j && (j.code || j.error_code) });
  return j;
}
function acSession(j) {
  const u = j.user || {}, md = u.user_metadata || {}, o = ac.s || {};
  ac.s = { at: j.access_token, rt: j.refresh_token, exp: Date.now() + (+j.expires_in || 3600) * 1000, id: u.id || o.id, name: md.full_name || md.name || o.name || "" }; acSet(acK("ol"), ac.s);
}
async function acToken() {
  const out = () => Object.assign(new Error("Sign in first."), { out: true });
  if (!ac.s) throw out();
  const x = acJ(acK("ol")); if (x && x.rt && x.exp > ac.s.exp) ac.s = x;   // the WuWa app refreshed it already
  if (ac.s.exp - Date.now() > 6e4) return ac.s.at;
  if (!acToken.p) acToken.p = (async () => {
    let r, j = null; try { r = await fetch(AC.url + "/auth/v1/token?grant_type=refresh_token", { method: "POST", cache: "no-store", headers: { apikey: AC.key, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: ac.s.rt }) }); j = await r.json(); } catch (e) { if (!r) throw Object.assign(new Error(NET), { net: true }); }
    if (r.ok && j && j.access_token) return acSession(j);
    if (r.status === 429 || r.status >= 500) throw new Error("The server said " + r.status);
    acDrop(); toast("You were signed out. Sign in again to share your games.", false); throw out();
  })().finally(() => { acToken.p = null; });
  await acToken.p; return ac.s.at;
}
function acDrop() { ac.s = null; ac.me = undefined; ac.form = null; ac.any = false; ["ol", "olme", "olfr", "olsync", "olfb"].forEach(k => acSet(acK(k), null)); acSet("hub._frg." + ac.pid, null); Object.values(ac.g).forEach(g => { g.shown = g.showUid = false; }); acKeep(); acDraw(); }

// Google's answer can't come to a page opened from a file. So the page makes a random pair id and a secret, the website stores
// Google's one-time code under the pair id, and the page swaps that code for a login with the secret, which never leaves it.
async function acSignIn() {
  const pair = acHex(16), ver = acB64(crypto.getRandomValues(new Uint8Array(32))); let ch = ver, how = "plain";
  const tab = window.open("", "_blank"); if (tab) try { tab.opener = null; } catch (e) { }   // opened by the click itself, or the browser blocks it
  try { ch = acB64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ver))); how = "s256"; } catch (e) { }
  const url = AC.url + "/auth/v1/authorize?provider=google&redirect_to=" + encodeURIComponent(AC.site + "/signed-in?pair=" + pair) + "&code_challenge=" + encodeURIComponent(ch) + "&code_challenge_method=" + how;
  ac.wait = { pair, ver, url, t: Date.now() }; acSet(acWk(), ac.wait); if (tab) tab.location.replace(url); acDraw(); acPoll();
}
function acCancel() { clearTimeout(acPoll.t); ac.wait = null; acSet(acWk(), null); acDraw(); }
function acPoll() {
  clearTimeout(acPoll.t); const w = ac.wait; if (!w) return;
  if (Date.now() - w.t > 6e5) { acCancel(); toast("Sign-in took too long. Try again.", false); return; }
  acFetch("/rest/v1/rpc/take_login_code", { body: { p_pair: w.pair } }, false).then(async code => {
    if (ac.wait !== w) return;
    if (!code) { acPoll.t = setTimeout(acPoll, document.hidden ? 4000 : 2000); return; }
    ac.wait = null; acSet(acWk(), null);
    try { acSession(await acFetch("/auth/v1/token?grant_type=pkce", { body: { auth_code: code, code_verifier: w.ver } }, false)); } catch (e) { acDraw(); toast("Sign-in didn't finish. Try again.", false); return; }
    ac.me = undefined; acDraw(); await acLoad(); toast(ac.me ? "Signed in as @" + ac.me.username : "Signed in. Pick a username to finish.", true);
  }).catch(() => { if (ac.wait === w) acPoll.t = setTimeout(acPoll, 5000); });
}
async function acSignOut() { try { await acFetch("/auth/v1/logout?scope=local", { body: {} }); } catch (e) { } acDrop(); toast("Signed out. Your account and friends are still there when you sign in again.", true); }
async function acDelete() {
  try { await acFetch("/rest/v1/rpc/delete_my_account", { body: {} }); acDrop(); toast("Your online account is deleted.", true); } catch (e) { if (!e.out) toast("Couldn't delete it: " + e.message, false); }
}

// ---------- your profile and your games
async function acLoad() {
  if (!ac.s) return; const id = encodeURIComponent(ac.s.id);
  try {
    const r = await acFetch("/rest/v1/profiles?select=id,username,display_name,avatar&id=eq." + id); ac.me = r && r[0] || null; acSet(acK("olme"), ac.me); ac.err = "";
    if (ac.me) {
      let rows = null; try { rows = await acFetch("/rest/v1/game_profiles?select=game,name,uid,shown&owner=eq." + id); ac.off = false; } catch (e) { if (e.status === 404 || e.code === "PGRST205") ac.off = true; else throw e; }
      let c = []; try { c = await acFetch("/rest/v1/profile_cards?select=uid&owner=eq." + id); } catch (e) { if (e.net || e.out) throw e; }
      if (!acSave.n) acMerge(arr(rows), c && c[0] && c[0].uid || "");
    }
  } catch (e) { if (e.out) return; if (ac.me === undefined) ac.err = e.message; }
  acDraw(); if (ac.me && window.frLoad) frLoad();
}
function acMerge(rows, wuid) {   // online wins; a UID that isn't shown is only on this PC
  ac.any = rows.length > 0; if (ac.g.wuwa) ac.g.wuwa.cardUid = wuid || null;
  GAMES.forEach(({ id }) => { const g = ac.g[id], r = rows.find(x => x.game === id), u = id === "wuwa" ? wuid : r && r.uid || ""; g.row = !!r; g.shown = !!(r && r.shown); g.showUid = g.shown && !!u; if (r && r.name) g.name = r.name; if (u) g.uid = u; });
  acKeep();
}
const acKeep = () => { const o = acJ("hub.gp." + ac.pid) || {}; Object.keys(ac.g).forEach(k => { const g = ac.g[k]; if (g.name !== g.name0 || g.uid !== g.uid0 || o[k]) o[k] = { name: g.name, uid: g.uid }; }); acSet("hub.gp." + ac.pid, o); };
// send one game as it is now. A hidden game that was never shown stays on this PC
const acSave = id => {
  const g = ac.g[id]; acKeep(); if (!ac.s || !ac.me || ac.off || !g.row && !g.shown) return Promise.resolve(true);
  acSave.n = (acSave.n || 0) + 1;
  g.p = (g.p || Promise.resolve()).then(async () => {
    const uid = g.shown && g.showUid && uidOk(id, g.uid) ? g.uid : null, me = ac.s && ac.s.id; if (!me) return false;
    if (id === "wuwa" && uid !== g.cardUid) { await acFetch("/rest/v1/profile_cards?on_conflict=owner", { body: { owner: me, uid }, prefer: "resolution=merge-duplicates,return=minimal" }); g.cardUid = uid; }   // the WuWa app keeps its UID on your friend card
    await acFetch("/rest/v1/game_profiles?on_conflict=owner,game", { body: { owner: me, game: id, name: g.name || null, uid: id === "wuwa" ? null : uid, shown: g.shown }, prefer: "resolution=merge-duplicates,return=minimal" });
    g.row = ac.any = true; return true;
  }).catch(e => { if (!e.out) toast("Couldn't save: " + e.message, false); return false; }).finally(() => { acSave.n--; });
  return g.p;
};
async function acToggle(id, k) {
  const g = ac.g[id], was = { shown: g.shown, showUid: g.showUid }; g[k] = !g[k]; if (k === "shown") g.showUid = g.shown && !!g.cardUid;   // a UID the WuWa app already shows on your card stays shown
  acDraw(); if (!await acSave(id)) { Object.assign(g, was); acDraw(); acLoad(); }
}
async function acShowAll() { ac.busy = true; GAMES.forEach(({ id }) => { const g = ac.g[id]; g.shown = true; g.showUid = !!g.cardUid; }); acDraw(); const r = await Promise.all(GAMES.map(g => acSave(g.id))); ac.busy = false; if (r.every(Boolean)) { acDraw(); toast("Friends can now see which games you play.", true); } else acLoad(); }
const acFormBad = f => f.u && !U_RE.test(f.u) ? f.u.length < 3 ? "At least 3 characters" : "Only a-z, 0-9 and _" : f.u && f.taken === f.u ? "Someone already has this username" : "";
const acFormOk = f => U_RE.test(f.u) && f.taken !== f.u && f.d.trim().length > 0;
async function acSaveMe() {
  const f = ac.form; if (!f || !acFormOk(f) || ac.busy) return; const row = { username: f.u, display_name: f.d.trim().slice(0, 30), avatar: f.a || null }, first = !ac.me; ac.busy = true; acDraw();
  try {
    await (first ? acFetch("/rest/v1/profiles", { body: { id: ac.s.id, ...row }, prefer: "return=minimal" }) : acFetch("/rest/v1/profiles?id=eq." + encodeURIComponent(ac.s.id), { method: "PATCH", body: row, prefer: "return=minimal" }));
    ac.me = { id: ac.s.id, ...row }; acSet(acK("olme"), ac.me); ac.form = null; ac.busy = false; if (first) await acLoad(); toast(first ? "You're all set. Friends can add you with @" + row.username : "Saved", true);
  } catch (e) { ac.busy = false; if (e.code === "23505") f.taken = f.u; else if (!e.out) toast("Couldn't save: " + e.message, false); }
  acDraw(); const b = document.querySelector('#acMe [data-acf="u"]'); if (ac.form && f.taken === f.u && b) b.focus();
}

// ---------- the page
const AC_G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const AC_HELP = "Signing in is optional. It's the same account as Friends in the WuWa app.\n\nOnline: your username, display name and avatar, plus the names and UIDs you choose to show. Your pulls never leave this PC, and your Google email is never shown to anyone.";
// an avatar is a character's name; Silver Palace's have "sp:" in front, because the WuWa app saves its own without anything
const acFaces = () => GAMES.flatMap(g => arr(ac.R[g.id] && ac.R[g.id].faces).map(f => ({ v: (g.id === "wuwa" ? "" : g.id + ":") + f.n, n: f.n, pic: f.pic, crop: f.crop, g: g.name })));
const acPic = v => { const m = /^(\w+):(.+)$/.exec(v || ""), id = m && ac.g[m[1]] ? m[1] : "wuwa", n = id === "wuwa" ? v : m[2], r = ac.R[id]; return v && r && r.face && (r.face(n) || /^Rover/.test(n) && r.face("Female Rover")) || ""; };   // anyone's, also of characters you don't have
const acAv = (v, name, cls) => { const f = acPic(v); return `<span class="ac-av ${cls || ""}">${f ? `<img src="${esc(f)}" alt="">` : `<b>${esc(String(name || "?").trim().slice(0, 1).toUpperCase())}</b>`}</span>`; };
const acSw = (id, k, on, label, tip, off) => `<div class="ac-sw"><span id="sw-${id}-${k}">${label}${tip ? qi(tip) : ""}</span><button type="button" role="switch" aria-checked="${on}" aria-labelledby="sw-${id}-${k}" data-sw="${id}|${k}" ${off ? "disabled" : ""}><i></i></button></div>`;
function acMeHtml() {
  if (ac.wait) return `<div class="ac-wait"><i class="ac-spin"></i><b>Finish signing in on the Google tab</b><div><a href="${esc(ac.wait.url)}" target="_blank" rel="noopener">Open it again</a><button type="button" class="ac-l" data-ac="cancel">Cancel</button></div></div>`;
  if (!ac.s) return `<div class="ac-in"><span class="ac-gems">${GAMES.map(g => MARK[g.id] || "").join("") || MARK.hub}</span><h2>One account for all your games${qi(AC_HELP)}</h2><button class="ac-g" type="button" data-ac="in">${AC_G}Sign in with Google</button></div>`;
  if (ac.me === undefined) return ac.err ? `<div class="ac-wait"><b>${esc(ac.err)}</b><div><button type="button" class="gb-u" data-ac="again">Try again</button></div></div>` : `<div class="ac-wait"><i class="ac-spin"></i><b>Loading your account</b></div>`;
  if (!ac.me || ac.form) {
    if (!ac.form) { const n = String(ac.s.name || "").split(/\s+/)[0], u = n.toLowerCase().normalize("NFD").replace(/[^a-z0-9_]/g, "").slice(0, 20); ac.form = { u: u.length > 2 ? u : "", d: n.slice(0, 30), a: "" }; }
    const f = ac.form, bad = acFormBad(f), F = acFaces();
    return `<form class="ac-form" autocomplete="off"><h2>${ac.me ? "Edit your account" : "Pick how friends see you"}</h2><div class="ac-two">
      <label class="ac-f"><span>Username${qi("Friends add you with it. 3 to 20 characters: a-z, 0-9 and _. You can change it later.")}</span><input data-acf="u" value="${esc(f.u)}" maxlength="20" spellcheck="false" autocomplete="off" aria-describedby="acBad"><small id="acBad" role="alert">${esc(bad)}</small></label>
      <label class="ac-f"><span>Display name</span><input data-acf="d" value="${esc(f.d)}" maxlength="30" autocomplete="off"></label></div>
      ${F.length ? `<div class="ac-f"><span id="acAvL">Avatar</span><div class="ac-pick" role="group" aria-labelledby="acAvL"><button type="button" data-av="" aria-pressed="${!f.a}" aria-label="Your initial" data-tip="Your initial">${acAv("", f.d)}</button>${F.map(x => `<button type="button" data-av="${esc(x.v)}" aria-pressed="${f.a === x.v}" aria-label="${esc(x.n)}, ${esc(x.g)}" data-tip="${esc(x.n)}">${acAv(x.v, x.n)}</button>`).join("")}</div></div>` : ""}
      <div class="ac-btns"><button class="gb-o" type="submit" id="acOk" ${acFormOk(f) && !ac.busy ? "" : "disabled"}>${ac.busy ? "Saving..." : ac.me ? "Save" : "Create account"}</button>${ac.me ? `<button class="ac-l" type="button" data-ac="edit-x">Cancel</button>` : `<button class="ac-l" type="button" data-ac="out">Sign out</button>`}</div></form>`;
  }
  const L = GAMES.filter(g => ac.g[g.id].shown);
  return `<div class="ac-me"><div class="ac-id">${acAv(ac.me.avatar, ac.me.display_name, "big")}<div><h2>${esc(ac.me.display_name)}</h2><button class="ac-at" type="button" data-ac="copy" data-tip="Copy your username">@${esc(ac.me.username)}</button><div class="ac-btns"><button class="gb-u" type="button" data-ac="edit">Edit</button><button class="ac-l" type="button" data-ac="out">Sign out</button><button class="ac-l red" type="button" data-ac="del">Delete account</button></div></div></div>
    <div class="ac-see"><h3>Friends see${qi("Only friends you've accepted see names and UIDs. Someone with an open friend request sees which games you play, nothing else.")}</h3>${ac.off ? `<p>Showing your games to friends isn't switched on yet.</p>` : L.length ? `<ul>${L.map(g => { const x = ac.g[g.id]; return `<li>${MARK[g.id] || ""}<b>${esc(x.name || g.name)}</b><small>${x.showUid && uidOk(g.id, x.uid) ? "UID " + esc(x.uid) : x.name ? esc(g.name) : ""}</small></li>`; }).join("")}</ul>` : GAMES.length ? `<p>None of your games yet.</p><button class="gb-u" type="button" data-ac="show" ${ac.busy ? "disabled" : ""}>Show my games</button>` : `<p>Add a game first.</p>`}</div></div>`;
}
function acGameHtml(g) {
  const x = ac.g[g.id], id = esc(g.id), on = ac.s && ac.me && !ac.off, r = ac.R[g.id], bad = x.uid && !uidOk(g.id, x.uid);
  return `<article class="ac-c${on && x.shown ? " on" : ""}" aria-label="${esc(g.name)}"><div class="ac-ci">${r && r.cover ? `<div class="ac-cv"><img src="${esc(r.cover)}" alt="" style="object-position:${esc(String(r.pos || "").split(";")[0])}"></div>` : ""}<h3>${MARK[g.id] || ""}${esc(g.name)}</h3>
    <div class="ac-fs"><label class="ac-f"><span>Name in game</span><input data-gp="${id}|name" value="${esc(x.name)}" maxlength="30" autocomplete="off" spellcheck="false" placeholder="Your name"></label>
    <label class="ac-f"><span>UID</span><input data-gp="${id}|uid" value="${esc(x.uid)}" maxlength="15" inputmode="numeric" autocomplete="off" placeholder="Numbers only"><small role="alert">${bad ? "That's not a full UID" : ""}</small></label></div>
    ${on ? acSw(id, "shown", x.shown, "Show to friends", g.id === "wuwa" ? "Friends see that you play this and your name in it. Builds you share in the WuWa app have their own switches there." : "Friends see that you play this and your name in it.") + acSw(id, "showUid", x.showUid, "Show my UID", "Off: your UID stays on this PC.", !x.shown || !uidOk(g.id, x.uid)) : ""}</div></article>`;
}
let acWas = "";
function acDraw() {
  const A = document.activeElement, key = A && A.closest && A.closest("#view-account") ? ["data-sw", "data-gp", "data-acf", "data-av", "data-ac"].map(k => A.getAttribute(k) != null ? `[${k}="${CSS.escape(A.getAttribute(k))}"]` : "").find(Boolean) : "", sel = key && A.selectionStart != null ? [A.selectionStart, A.selectionEnd] : null, pk = document.querySelector(".ac-pick"), top = pk ? pk.scrollTop : 0;
  $("acMe").innerHTML = `<div class="ac-p"><div class="ac-pi">${acMeHtml()}</div></div>`;
  $("acGames").innerHTML = GAMES.length ? `<h2 class="ac-h">Your games</h2><div class="ac-cs">${GAMES.map(acGameHtml).join("")}</div>` : "";
  const st = ac.wait ? "wait" : !ac.s ? "out" : ac.me === undefined ? "load" : ac.form || !ac.me ? "form" : "me"; if (st !== acWas) { if (acWas) popIn($("acMe").children); acWas = st; }
  const p2 = document.querySelector(".ac-pick"); if (p2) p2.scrollTop = top;
  if (key) { const n = document.querySelector("#view-account " + key); if (n) { n.focus({ preventScroll: true }); if (sel && n.setSelectionRange) n.setSelectionRange(...sel); } }
  if (window.frAccount) frAccount();
  $("acBtn").innerHTML = ac.s && ac.me ? acAv(ac.me.avatar, ac.me.display_name) + `<span>${esc(ac.me.display_name)}</span>` : `<span class="ac-av"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8.5" r="3.6"/><path d="M4.8 20c.8-3.9 3.7-6 7.2-6s6.4 2.1 7.2 6"/></svg></span><span>${ac.s ? "Account" : "Sign in"}</span>`;
}
document.addEventListener("click", e => {
  const s = e.target.closest("[data-sw]"), v = e.target.closest("[data-av]"), b = e.target.closest("[data-ac]");
  if (s) { const [id, k] = s.dataset.sw.split("|"); acToggle(id, k); }
  else if (v && ac.form) { ac.form.a = v.dataset.av; acDraw(); }
  else if (b) ({ in: acSignIn, cancel: acCancel, out: acSignOut, again: () => { ac.err = ""; acDraw(); acLoad(); }, show: acShowAll, edit: () => { ac.form = { u: ac.me.username, d: ac.me.display_name, a: ac.me.avatar || "" }; acDraw(); document.querySelector('[data-acf="u"]').focus(); }, "edit-x": () => { ac.form = null; acDraw(); document.querySelector('[data-ac="edit"]').focus(); },
    copy: () => navigator.clipboard && navigator.clipboard.writeText(ac.me.username).then(() => toast("Username copied", true)), del: () => modalOpen("acDel"), "del-yes": () => { modalClose($("acDel")); acDelete(); } })[b.dataset.ac]();
});
document.addEventListener("input", e => {
  const f = e.target.closest("[data-acf]"), g = e.target.closest("[data-gp]");
  if (f && ac.form) { const k = f.dataset.acf; if (k === "u") { const v = f.value.toLowerCase().replace(/[^a-z0-9_]/g, ""); if (v !== f.value) f.value = v; } ac.form[k] = f.value; $("acBad").textContent = acFormBad(ac.form); $("acOk").disabled = !acFormOk(ac.form); }
  if (g) { const [id, k] = g.dataset.gp.split("|"); if (k === "uid") { const v = g.value.replace(/\D/g, ""); if (v !== g.value) g.value = v; } ac.g[id][k] = g.value; ac.g[id].touched = true; }
});
document.addEventListener("change", async e => {
  const i = e.target.closest("[data-gp]"); if (!i) return; const [id, k] = i.dataset.gp.split("|"), g = ac.g[id]; g[k] = g[k].trim(); if (!uidOk(id, g.uid)) g.showUid = false;
  const sent = ac.s && ac.me && !ac.off && (g.row || g.shown); if (await acSave(id)) toast(sent && g.shown && (k === "name" || g.showUid) ? "Saved. Friends see the change." : "Saved on this PC", true, 2500); if (!document.activeElement.closest("[data-gp]")) acDraw(); else acSoft(id);
});
// while you type in the next field, only the parts around it change
function acSoft(id) { const f = document.activeElement, v = f.value; acDraw(); const n = document.activeElement; if (n.dataset && n.dataset.gp && n.value !== v) n.value = v; }
document.addEventListener("submit", e => { if (e.target.closest(".ac-form")) { e.preventDefault(); acSaveMe(); } });
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.closest("[data-gp]")) e.target.blur(); });

// ---------- start: what this browser remembers first, then fresh. hub.html calls acData once the games' own data is in
function acInit() {
  clearTimeout(acPoll.t); const p = acProf(), k = acJ("hub.gp." + (p.id || "p1")) || {}; ac.pid = p.id || "p1"; ac.s = acJ(acK("ol")); ac.me = ac.s ? acJ(acK("olme")) || undefined : undefined; ac.form = null; ac.wait = null;
  GAMES.forEach(({ id }) => { const r = ac.R[id] || {}, name0 = id === "wuwa" ? String(p.name || "").slice(0, 30) : "", uid0 = String(id === "wuwa" && p.uid || r.uid || ""), o = k[id] || {}; ac.g[id] = { name: o.name != null ? o.name : name0, uid: o.uid != null ? o.uid : uid0, name0, uid0, shown: false, showUid: false, row: false }; });
  const w = acJ(acWk()); if (!ac.s && w && w.pair && Date.now() - w.t < 6e5) { ac.wait = w; acPoll(); } else acSet(acWk(), null);
  acDraw(); acLoad();
}
function acData(L) { L.forEach(({ g, r }) => { if (r) ac.R[g.id] = r; }); GAMES.forEach(({ id }) => { const g = ac.g[id], r = ac.R[id]; if (r && r.uid && !g.uid && !g.uid0 && !g.touched) g.uid = g.uid0 = String(r.uid); }); acDraw(); }
addEventListener("storage", e => {   // signed in or out, or another profile, in the WuWa app
  if (e.key === "wuwa.profiles") { if ((acProf().id || "p1") !== ac.pid) acInit(); }
  else if (e.key === acK("ol")) { const x = acJ(acK("ol")); if (x && ac.s && x.id === ac.s.id) ac.s = x; else acInit(); }
});
acInit();
