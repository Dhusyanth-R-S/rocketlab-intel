/* overview.js - OWNER: supervisor. Hero, key numbers, key facts, products. */
window.Sections = window.Sections || {};
Sections.overview = function (root, D) {
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function badge(st) { st = st || "UNVERIFIED"; return '<span class="badge ' + st.toLowerCase() + '">' + esc(st) + "</span>"; }
  var c = D.company || {}, hq = c.headquarters || {}, emp = c.employee_count || {};
  var cnt = c.counts || {}, soc = c.socials || {}, fy = c.founding_year || {};
  var empVal = emp.value ? Number(emp.value).toLocaleString("en-US") + (emp.qualifier === "over" ? "+" : "") : "n/a";

  var links = [];
  if (c.website) links.push('<a class="btn primary" target="_blank" rel="noopener" href="' + esc(c.website) + '">Official website</a>');
  [["linkedin", "LinkedIn"], ["x", "X"], ["youtube", "YouTube"]].forEach(function (p) {
    if (soc[p[0]]) links.push('<a class="btn" target="_blank" rel="noopener" href="' + esc(soc[p[0]]) + '">' + p[1] + "</a>");
  });

  function stat(label, val, note) {
    return '<div class="card stat hover"><span class="eyebrow">' + label + '</span><div class="val sheen">' + val +
      "</div><small>" + note + "</small></div>";
  }
  var stats = [
    stat("Employees", empVal, esc(emp.as_of || "") + " " + badge(emp.status)),
    stat("Leaders profiled", (cnt.people || (D.people || []).length), (cnt.board_members || 0) + " board, " + (cnt.executives || 0) + " executive roles"),
    stat("Subsidiaries", cnt.sec_listed_subsidiaries || 0, "Listed in the FY2025 10-K"),
    stat("Locations", (D.locations || []).length, "Mapped sites, US and abroad")
  ].join("");

  var facts = [
    ["Headquarters", hq.address || [hq.city, hq.state, hq.country].filter(Boolean).join(", ")],
    ["Industry", c.industry],
    ["Listed", [c.exchange, c.ticker].filter(Boolean).join(": ")],
    ["Formerly", c.formerly],
    ["Founded", fy.value ? fy.value : 'Not stated in the 10-K ' + badge("UNVERIFIED")]
  ].filter(function (f) { return f[1]; }).map(function (f) {
    return "<dt>" + f[0] + "</dt><dd>" + (f[0] === "Founded" ? f[1] : esc(f[1])) + "</dd>";
  }).join("");

  var prods = c.products_and_services || {};
  var prodHtml = Object.keys(prods).map(function (k) {
    return '<div class="card prod"><span class="eyebrow">Business group</span><h3>' + esc(k) + '</h3><div class="row">' +
      (prods[k] || []).map(function (p) { return '<span class="chip">' + esc(p) + "</span>"; }).join("") + "</div></div>";
  }).join("");

  var place = [hq.city, hq.state].filter(Boolean).join(", ");
  var lede = "Launch services and space systems company" + (place ? " headquartered in " + place + "." : ".");
  var bl = [];
  if (c.ticker) bl.push([c.exchange, c.ticker].filter(Boolean).join(": "));
  if (emp.value) bl.push(empVal + " employees" + (emp.as_of ? " \u00b7 " + emp.as_of : ""));
  if (cnt.sec_listed_subsidiaries) bl.push(cnt.sec_listed_subsidiaries + " subsidiaries \u00b7 FY2025 10-K");
  if ((D.locations || []).length) bl.push((D.locations || []).length + " mapped sites");
  var heroBadges = bl.map(function (t) { return '<span class="hero-badge"><i></i>' + esc(t) + "</span>"; }).join("");

  root.innerHTML =
    '<div class="card hero"><span class="eyebrow">Executive &amp; Corporate Intelligence</span>' +
    '<h1 class="sheen">' + esc((c.name || "Rocket Lab").replace(/ Corp(oration)?$/, "")) + "</h1>" +
    '<div class="hero-lede">' + esc(lede) + "</div>" +
    '<div class="hero-badges">' + heroBadges + "</div>" +
    '<div class="row">' + links.join("") + "</div></div>" +
    '<div class="grid cols-4" style="margin-top:16px">' + stats + "</div>" +
    '<div class="card" style="margin-top:16px"><span class="eyebrow">Key facts</span><dl class="kv">' + facts + "</dl>" +
    (c.summary ? '<p class="about-note"><strong>Summary</strong> (AI-written from sourced filing facts, then checked): ' + esc(c.summary) + "</p>" : "") + "</div>" +
    '<div class="grid cols-2" style="margin-top:16px">' + prodHtml + "</div>";
};
