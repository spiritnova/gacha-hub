// The Games page (#games): which games are in the hub. With none added yet it is the first thing you see.
// A page can't change files, so every button is a gachahub: link that starts hub-link.ps1; status.js then says how far it is.
const PICK = new Set(); let gpBusy = null, gpTimer = 0;
const mb = n => n >= 1e6 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
const gpFirst = () => !ALL.some(g => g.added);
function gpDraw() {
  const first = gpFirst(); $("gpT").textContent = first ? "Which games do you play?" : "Games";
  $("gpS").textContent = first ? "Pick the ones you want in your hub. You can change this later." : "Add a tracker, update it, or take it out of your hub.";
  $("pk").innerHTML = ALL.map(g => {
    const busy = gpBusy && gpBusy.ids.includes(g.id), on = g.added || PICK.has(g.id), pick = !g.added && g.can, name = esc(g.name), id = esc(g.id);
    const now = busy && (!gpBusy.cur || gpBusy.cur === g.id), past = busy && !now && gpBusy.ids.indexOf(g.id) < gpBusy.ids.indexOf(gpBusy.cur);
    const st = busy ? now ? `<span class="pk-w">${esc(gpBusy.msg)}</span><i class="pk-l"></i>` : past ? "Ready" : "Next" : g.added ? `Added${g.version ? DOT + esc(g.version) : ""}` : !g.can ? "Can't be reached right now" : g.here ? "Already on this PC" : mb(g.size) + " download";
    const face = `<span class="pk-p">${g.icon ? `<img src="${esc(g.icon)}" alt="">` : MARK.hub}<span class="pk-t"><b>${name}</b><small>${esc(g.maker)}</small><em>${st}</em></span></span><span class="pk-c" aria-hidden="true">${ICON_OK}</span>`;
    return `<div class="pk-i${on ? " on" : ""}${busy ? " busy" : ""}">${pick ? `<button class="pk-b" type="button" data-pick="${id}" aria-pressed="${on}" ${gpBusy ? "disabled" : ""}>${face}</button>` : `<div class="pk-b">${face}</div>`}
      ${g.added ? `<div class="pk-a">${g.update ? `<button class="gb-u" type="button" data-do="update" data-id="${id}" ${gpBusy ? "disabled" : ""}>Update to ${esc(g.update)}</button>` : ""}<button class="pk-r" type="button" data-do="remove" data-id="${id}" aria-label="Remove ${name}" data-tip="Takes it out of your hub. Your pulls are kept, so you can add it back any time." ${gpBusy ? "disabled" : ""}>Remove</button></div>` : ""}</div>`;
  }).join("") + `<div class="pk-i soon"><div class="pk-b"><span class="pk-p">${MARK.hub}<span class="pk-t"><b>More games</b><small>On the way</small></span></span></div></div>`;
  homeBusy();
  const n = PICK.size, left = ALL.some(g => !g.added && g.can);
  $("pkGo").innerHTML = left ? `<button class="gb-o" type="button" data-do="add" ${n && !gpBusy ? "" : "disabled"}>${gpBusy ? "Adding..." : n > 1 ? `Add ${n} games` : n ? "Add " + esc(ALL.find(g => PICK.has(g.id)).name) : "Pick a game"}</button>` : "";
}
const ICON_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m6 12.5 4 4 8-9"/></svg>';
function gpGo(what, ids) {
  if (gpBusy || !ids.length) return;
  gpBusy = { what, ids, t: Date.now(), seen: 0, msg: "Waiting for your browser..." }; gpDraw();
  const a = document.createElement("a"); a.href = "gachahub://" + what + "/" + ids.join("+"); a.click();
  gpTimer = setInterval(() => {
    loadJs("status.js").then(() => document.querySelectorAll('script[src^="status.js"]').forEach(s => s.remove()));
    if (gpBusy && !gpBusy.seen && Date.now() - gpBusy.t > 25e3) gpEnd("Nothing started. If your browser asked to open Windows PowerShell, allow it. If it didn't ask, run Gacha Hub.bat once and try again.", false, 12e3);
  }, 1000);
}
// on Home the pressed button itself says what it is doing
function homeBusy() {
  document.querySelectorAll("#view-hub [data-do]").forEach(b => { if (!b.dataset.t) b.dataset.t = b.innerHTML; const run = b.id === "pullAll" && RUN.on, me = run || gpBusy && gpBusy.what === b.dataset.do && gpBusy.ids[0] === b.dataset.id; b.disabled = !!gpBusy || run; if (me && !b.style.minWidth) b.style.minWidth = b.offsetWidth + "px"; const t = me ? run ? "Reading..." : gpBusy.what === "update" ? "Updating..." : "Starting..." : b.dataset.t; if (b.innerHTML !== t) b.innerHTML = t; });
}
function gpEnd(msg, ok, ms) { clearInterval(gpTimer); gpBusy = null; gpDraw(); toast(msg, ok, ms); }
window.onHubStatus = s => {
  if (!gpBusy) return;
  if (s.run && gpBusy.what === "pulls" && s.from >= gpBusy.t - 1500) { clearInterval(gpTimer); gpBusy = null; return gpDraw(); }   // it runs: from here on the page follows it like one a .bat started
  if (s.run) { if (RUN.on) { gpBusy.t = Date.now(); if (gpBusy.msg !== "Waiting for your pulls...") { gpBusy.msg = "Waiting for your pulls..."; gpDraw(); } } return; }   // the pulls a .bat is reading go first
  if (s.at < gpBusy.t - 1500) return;   // what it said about an earlier click
  gpBusy.seen = 1;
  if (s.state === "busy") { if (s.msg !== gpBusy.msg) { gpBusy.msg = s.msg; gpBusy.cur = s.id; gpDraw(); } }
  else if (s.state === "done" && gpBusy.what !== "start") { clearInterval(gpTimer); try { sessionStorage.setItem("hub.said", s.msg); } catch (e) { } if (gpBusy.what === "add") location.hash = ""; location.reload(); }   // the list of games changed
  else gpEnd(s.state === "done" ? s.msg + ". Come back and refresh this page when it's done." : s.msg, s.state === "done", 9e3);
};
document.addEventListener("click", e => {
  const p = e.target.closest("[data-pick]"), d = e.target.closest("[data-do]");
  if (p) { const id = p.dataset.pick; PICK.has(id) ? PICK.delete(id) : PICK.add(id); gpDraw(); const n = document.querySelector(`[data-pick="${id}"]`); if (n) n.focus(); }
  else if (d) gpGo(d.dataset.do, d.dataset.do === "add" ? ALL.filter(g => PICK.has(g.id)).map(g => g.id) : [d.dataset.id]);
});
function hubView() {
  const v = /^#(account|friends)$/.test(location.hash) ? location.hash.slice(1) : ALL.length && (gpFirst() || location.hash === "#games") ? "games" : "hub", home = v === "hub";
  ["hub", "games", "account", "friends"].forEach(x => $("view-" + x).classList.toggle("on", x === v));
  const h = document.querySelector("#hubNav a"), a = { account: $("acBtn"), friends: $("frBtn") }; h.classList.toggle("on", home); home ? h.setAttribute("aria-current", "page") : h.removeAttribute("aria-current"); ink.style.opacity = home ? 1 : 0; if (home) moveInk(true);
  Object.keys(a).forEach(k => { a[k].classList.toggle("on", v === k); v === k ? a[k].setAttribute("aria-current", "page") : a[k].removeAttribute("aria-current"); });
  if (v === "games") gpDraw(); scrollTo(0, 0);
}
addEventListener("hashchange", hubView); hubView();
try { const m = sessionStorage.getItem("hub.said"); if (m) { sessionStorage.removeItem("hub.said"); setTimeout(() => toast(m, true), 300); } } catch (e) { }
