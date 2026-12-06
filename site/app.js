/* app.js - mode toggle, sidebar highlight, runs every section: Sections.<name>(root, DATA). */
(function () {
  var html = document.documentElement;
  var btns = document.querySelectorAll(".seg button");
  var saved = null;
  try { saved = localStorage.getItem("rl-theme"); } catch (e) {}
  setTheme(saved === "light" ? "light" : "dark");
  function setTheme(t) {
    html.setAttribute("data-theme", t);
    btns.forEach(function (b) { b.classList.toggle("on", b.dataset.mode === t); });
    try { localStorage.setItem("rl-theme", t); } catch (e) {}
    document.dispatchEvent(new CustomEvent("themechange", { detail: t }));
  }
  btns.forEach(function (b) { b.addEventListener("click", function () { setTheme(b.dataset.mode); }); });

  document.addEventListener("DOMContentLoaded", function () {
    var names = ["overview", "leadership", "careers", "charts", "network", "locations"];
    names.forEach(function (name) {
      var root = document.getElementById(name + "-root");
      try {
        if (window.Sections && typeof Sections[name] === "function") Sections[name](root, window.DATA);
        else root.innerHTML = '<p class="stub">Section "' + name + '" is not built yet.</p>';
      } catch (e) {
        console.error("Section failed: " + name, e);
        root.innerHTML = '<p class="stub">Section "' + name + '" hit an error. See the browser console.</p>';
      }
    });
    var links = {};
    document.querySelectorAll("#side-nav a").forEach(function (a) { links[a.dataset.sec] = a; });
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            Object.keys(links).forEach(function (k) { links[k].classList.remove("active"); });
            if (links[en.target.id]) links[en.target.id].classList.add("active");
          }
        });
      }, { rootMargin: "-40% 0px -55% 0px" });
      names.forEach(function (n) { io.observe(document.getElementById(n)); });
    }
  });
})();
