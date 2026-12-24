// Runs before the page paints. Every app has its own look: the hub one (shared/hub.css), the trackers two each (the first is what
// you get, the second is after picking it): their styles are in <tracker>/look. The WuWa app's themes stay in the WuWa app.
(function () {
  var r = document.documentElement, get = function (k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }, id = window.HUB_ID;
  var L = window.HUB_LOOKS = { sp: ["letter", "night"], zzz: ["street", "blackout"] }[id];
  window.lookApply = function () {
    var th = !L ? "hub" : get(id + ".look") === L[1] ? L[1] : L[0];
    r.dataset.theme = th; if (L) r.classList.add(id); r.classList.toggle("light", !!L && th === L[0]);
  };
  window.lookApply();
})();
