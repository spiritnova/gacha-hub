// Shows new players around: a card asks once, then every step lights up one part of the page and says what it's for.
// The same tour can be started again from the bottom of the page. A step whose part isn't on the page is left out.
const TOUR = {
  hub: () => [
    { el: "#switch", h: "Jump between games", t: "Click the name up here to open another tracker. It's on every page, so this is also the way back to Home." },
    { el: "#tenBox", h: "Your newest pulls", t: "Your latest 5\u2605s from all your games, newest first. The arrows go further back." },
    { el: "#games .gb", h: "One card for each game", t: GAMES.length && document.querySelector("#games .gb .steps") && !document.querySelector("#games .gb-m") ? "It says how to get your pulls. After that, it shows how close you are to your next guarantee." : "How close you are to your next guarantee on every banner. Open tracker shows all the rest." },
    { el: "#pullAll", h: "Get your new pulls", t: "The hub reads them every time you start it. Press this after you've pulled while it's open." },
    { el: '.head-right a[href="#games"]', h: "Add or remove games", t: "Removing one never deletes its pulls. Add it back and they're there again." },
    { el: "#frBtn", h: "Friends, if you like", t: "Sign in to add friends and see which games they play. Everything else works without an account." }
  ],
  tracker: () => [
    { view: "tracker", el: ".upd-b", h: "Get your new pulls", t: "Press this after you've pulled. What's been read once stays here for good, even when the game forgets it." },
    { view: "tracker", el: ".rail", h: "Your pity", t: "One card for each banner. Click one and the rest of the page shows its numbers." },
    { view: "tracker", el: ".lk", h: "How lucky are you?", t: "Your results next to the game's own odds. Hold the mouse over a line to see what it means." },
    { view: "tracker", el: ".panel:has(#histRows)", h: "Every pull you've made", t: "Search it, or show only one banner or rank." },
    { view: "planner", el: "#view-planner .row2", h: "Plan your next pull", t: "Fill in what you've saved, pick who you want, and see your chance of getting them." },
    { view: "collection", el: "#view-collection .tools", h: "Everything you own", t: document.getElementById("coEdit") ? "With Edit you can add what your pulls can't show, like someone you got for free." : "Counted from your pulls, duplicates included." },
    { view: "tracker", el: "#themeBox", h: "Pick a look", t: "There are two for every game." }
  ]
};
const tourKey = HUB_ID === "hub" ? "hub" : "tracker", tour = { on: false, L: [], at: 0, box: null, raf: 0 };
const TOUR_GO = HUB_ID === "hub" ? "gb-o" : "btn-pri", tourSeen = () => store.set("hub.tour." + tourKey, "1");   // one tracker is like the other, so it asks for one of them only
const tourFind = s => (!s.view || $("view-" + s.view)) && document.querySelector(s.el);

// asks once, at the bottom, without getting in the way
function tourOffer() {
  const n = document.querySelector(".src-n");
  if (n && !$("tourAgain")) { n.insertAdjacentHTML("beforeend", ' <button type="button" id="tourAgain" class="tour-l">Show me around</button>'); $("tourAgain").onclick = tourStart; }
  if (store.get("hub.tour." + tourKey) || document.querySelector(".modal:not([hidden])") || HUB_ID === "hub" && !$("view-hub").classList.contains("on")) return;
  const c = document.body.appendChild(document.createElement("div")); c.id = "tourAsk"; c.className = "tour-c"; c.setAttribute("role", "region"); c.setAttribute("aria-label", "Tour");
  c.innerHTML = `<div><b>New here?</b><span>A quick look around takes less than a minute.</span></div><div class="tour-f"><button type="button" class="tour-q">No thanks</button><button type="button" class="${TOUR_GO}">Show me around</button></div>`;
  const [no, yes] = c.querySelectorAll("button"); no.onclick = () => { tourSeen(); c.classList.add("out"); setTimeout(() => c.remove(), REDUCED ? 0 : 200); }; yes.onclick = tourStart;
}
function tourStart() {
  if (tour.on) return; const ask = $("tourAsk"); if (ask) ask.remove(); tourSeen(); tipHide(); ddClose();
  tour.L = TOUR[tourKey]().filter(s => { const e = tourFind(s); return e && !e.hidden; }); if (!tour.L.length) return;
  tour.on = true; tour.back = { hash: location.hash, y: scrollY, f: document.activeElement }; tour.r = null;
  tour.box = document.body.appendChild(document.createElement("div")); tour.box.className = "tour"; tour.box.innerHTML = `<i class="tour-h"></i><div class="tour-c" role="dialog" aria-modal="true" aria-labelledby="tourH" aria-describedby="tourT"></div>`;
  tour.box.addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (b) tourGo(tour.at + +b.dataset.go); else if (e.target.closest("[data-end]")) tourEnd(); });
  tourGo(0); tour.raf = requestAnimationFrame(tourTick);
}
function tourGo(i) {
  if (i < 0) return; if (i >= tour.L.length) return tourEnd(); tour.at = i; const s = tour.L[i], c = tour.box.querySelector(".tour-c"), last = i === tour.L.length - 1;
  if (s.view && state.view !== s.view) { location.replace("#" + s.view); showView(); }
  const e = tourFind(s), r = e.getBoundingClientRect(), bar = getComputedStyle(e.closest(".topbar") || document.body).position === "sticky" || e.closest(".topbar") ? 0 : 1;
  if (bar) { const top = document.querySelector(".topbar").offsetHeight, room = innerHeight - top; scrollTo({ top: Math.max(0, r.top + scrollY - top - (r.height + 230 < room ? (room - r.height) / 2 : 24)) }); } else scrollTo({ top: 0 });
  c.classList.remove("in"); c.innerHTML = `<button class="tour-x" type="button" data-end aria-label="End the tour">&times;</button><b id="tourH">${esc(s.h)}</b><span id="tourT">${esc(s.t)}</span><div class="tour-f"><i class="tour-n" aria-label="Step ${i + 1} of ${tour.L.length}">${tour.L.map((_, n) => `<i class="${n === i ? "on" : ""}"></i>`).join("")}</i>${i ? '<button type="button" class="tour-q" data-go="-1">Back</button>' : ""}<button type="button" class="${TOUR_GO}" data-go="1">${last ? "Done" : "Next"}</button></div>`;
  void c.offsetWidth; c.classList.add("in"); c.querySelector('[data-go="1"]').focus({ preventScroll: true });
}
// the light glides to the part it shows and stays on it while the page moves; the card stands where there is room
function tourTick() {
  if (!tour.on) return; const e = tourFind(tour.L[tour.at]), hole = tour.box.querySelector(".tour-h"), c = tour.box.querySelector(".tour-c"), W = document.documentElement.clientWidth, H = innerHeight, q = e.getBoundingClientRect(), p = 8;
  const to = { l: Math.max(6, q.left - p), t: Math.max(6, q.top - p), r: Math.min(W - 6, q.right + p), b: Math.min(H - 6, q.bottom + p) }, w = c.offsetWidth, h = c.offsetHeight, g = 14;
  const under = to.b + g + h < H - 8, over = to.t - g - h > 8, right = to.r + g + w < W - 8, left = to.l - g - w > 8; if (!under && !over && !right && !left) to.b = Math.max(to.t + 60, H - h - g - 16);   // no room anywhere: a part of it is enough
  const k = REDUCED || !tour.r ? 1 : .22; tour.r = tour.r || to;
  for (const x in to) tour.r[x] += (to[x] - tour.r[x]) * k;
  Object.assign(hole.style, { left: tour.r.l + "px", top: tour.r.t + "px", width: Math.max(0, tour.r.r - tour.r.l) + "px", height: Math.max(0, tour.r.b - tour.r.t) + "px" });
  const mid = Math.max(12, Math.min(W - w - 12, (to.l + to.r) / 2 - w / 2)), side = Math.max(12, Math.min(H - h - 12, to.t));
  const [x, y] = under ? [mid, to.b + g] : over ? [mid, to.t - g - h] : right ? [to.r + g, side] : left ? [to.l - g - w, side] : [mid, H - h - 16];
  c.style.left = x + "px"; c.style.top = y + "px"; tour.raf = requestAnimationFrame(tourTick);
}
function tourEnd() {
  if (!tour.on) return; tour.on = false; cancelAnimationFrame(tour.raf); const b = tour.box, k = tour.back; b.classList.add("out"); setTimeout(() => b.remove(), REDUCED ? 0 : 200);
  if (HUB_ID !== "hub" && location.hash !== k.hash) { location.replace(k.hash || "#tracker"); showView(); } scrollTo({ top: k.y }); if (k.f && k.f.isConnected) k.f.focus({ preventScroll: true });
}
document.addEventListener("keydown", e => {
  if (!tour.on) return; const B = [...tour.box.querySelectorAll("button")], i = B.indexOf(document.activeElement);
  if (e.key === "Escape") tourEnd(); else if (e.key === "ArrowRight") tourGo(tour.at + 1); else if (e.key === "ArrowLeft") tourGo(tour.at - 1); else if (e.key === "Tab") B[(i + (e.shiftKey ? B.length - 1 : 1)) % B.length].focus(); else return;
  e.preventDefault(); e.stopPropagation();
}, true);
