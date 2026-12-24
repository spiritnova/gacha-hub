// Runs before the page paints. Every app has its own look: the hub one (shared/hub.css), the Silver Palace pages two
// (sp.look: "letter" or "night", in silver-palace/look). The WuWa app's themes stay in the WuWa app.
(function () {
  var r = document.documentElement, get = function (k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };
  window.lookApply = function () {
    var sp = window.HUB_ID === "sp", th = !sp ? "hub" : get("sp.look") === "night" ? "night" : "letter";
    r.dataset.theme = th; r.classList.toggle("sp", sp); r.classList.toggle("light", th === "letter");
  };
  window.lookApply();
})();
