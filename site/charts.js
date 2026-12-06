window.Sections = window.Sections || {};

Sections.charts = function (root, DATA) {
  try {
    function esc(v) {
      return String(v == null ? '' : v)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    var people = (DATA && Array.isArray(DATA.people)) ? DATA.people.filter(Boolean) : [];
    var edges = (DATA && DATA.network && Array.isArray(DATA.network.edges)) ? DATA.network.edges.filter(Boolean) : [];
    var locations = (DATA && Array.isArray(DATA.locations)) ? DATA.locations.filter(Boolean) : [];

    var PALETTE = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)'];
    var ROLE_ORDER = ['CEO', 'CFO', 'COO', 'Other C-suite', 'VP', 'Director', 'Board', 'Other'];

    var CSS = [
      '.ch-wrap{display:block}',
      '.ch-grid{margin-top:40px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}',
      '.ch-card{padding:28px;display:flex;flex-direction:column;gap:20px;box-sizing:border-box;min-width:0}',
      '.ch-head{display:block}',
      '.ch-title{margin:0;font-size:18px;font-weight:600;line-height:1.3;color:var(--text)}',
      '.ch-cap{margin:6px 0 0;font-size:13px;line-height:1.5;color:var(--muted)}',
      '.ch-bars{display:flex;flex-direction:column;gap:14px}',
      '.ch-bar{display:grid;grid-template-columns:minmax(90px,36%) 1fr 34px;align-items:center;gap:12px;cursor:default}',
      '.ch-bar-label{font-size:13px;color:var(--text);line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}',
      '.ch-track{height:10px;border-radius:999px;background:var(--line);overflow:hidden;position:relative}',
      '.ch-fill{display:block;height:100%;width:0;border-radius:999px;transition:width .9s cubic-bezier(.2,.8,.2,1)}',
      '.ch-val{font-size:13px;font-weight:600;color:var(--text);text-align:right;font-variant-numeric:tabular-nums}',
      '.ch-bar:hover .ch-track{background:var(--line-strong)}',
      '.ch-donut-wrap{display:flex;align-items:center;gap:28px;flex-wrap:wrap}',
      '.ch-donut{position:relative;width:170px;height:170px;flex:none}',
      '.ch-donut svg{width:100%;height:100%;display:block;transform:rotate(-90deg)}',
      '.ch-seg{fill:none;stroke-width:22;transition:stroke-dasharray .9s cubic-bezier(.2,.8,.2,1),opacity .2s;cursor:default}',
      '.ch-donut:hover .ch-seg{opacity:.55}',
      '.ch-donut .ch-seg:hover{opacity:1}',
      '.ch-donut-center{position:absolute;top:0;left:0;right:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none}',
      '.ch-donut-num{font-size:30px;font-weight:700;line-height:1;color:var(--text)}',
      '.ch-donut-sub{margin-top:4px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}',
      '.ch-legend{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px;flex:1 1 140px;min-width:0}',
      '.ch-legend li{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--text);cursor:default;min-width:0}',
      '.ch-dot{width:10px;height:10px;border-radius:50%;flex:none}',
      '.ch-legend-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.ch-legend-val{color:var(--muted);font-variant-numeric:tabular-nums}',
      '.ch-big{display:grid;grid-template-columns:1fr 1fr;gap:16px}',
      '.ch-big-box{border:1px solid var(--line);border-radius:var(--radius);background:var(--panel2);padding:20px;cursor:default}',
      '.ch-big-num{font-size:44px;font-weight:700;line-height:1;color:var(--text)}',
      '.ch-big-lab{margin-top:8px;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--muted)}',
      '.ch-split{display:flex;height:14px;border-radius:999px;overflow:hidden;background:var(--line);gap:2px}',
      '.ch-split-part{display:block;height:100%;width:0;transition:width .9s cubic-bezier(.2,.8,.2,1);cursor:default}',
      '.ch-split-key{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:-6px;font-size:12px;color:var(--muted)}',
      '.ch-split-key span{display:inline-flex;align-items:center;gap:8px}',
      '.ch-empty{display:none}',
      '@media (max-width:860px){',
      '.ch-grid{grid-template-columns:1fr;margin-top:28px;gap:18px}',
      '.ch-card{padding:20px}',
      '.ch-bar{grid-template-columns:minmax(80px,38%) 1fr 30px;gap:10px}',
      '.ch-donut{width:150px;height:150px}',
      '.ch-big-num{font-size:36px}',
      '}'
    ].join('\n');

    if (!document.getElementById('ch-style')) {
      var st = document.createElement('style');
      st.id = 'ch-style';
      st.textContent = CSS;
      document.head.appendChild(st);
    }

    function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

    function tally(items, keyFn) {
      var map = {}, order = [];
      items.forEach(function (it) {
        var k = keyFn(it);
        if (k == null || String(k).trim() === '') return;
        k = String(k).trim();
        if (!(k in map)) { map[k] = 0; order.push(k); }
        map[k]++;
      });
      return order.map(function (k) { return { label: k, value: map[k] }; });
    }
    function sortDesc(arr) {
      return arr.slice().sort(function (a, b) {
        return b.value - a.value || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0);
      });
    }
    function cap(s) { s = String(s); return s.charAt(0).toUpperCase() + s.slice(1); }

    function barsHTML(items, unit) {
      var max = Math.max.apply(null, items.map(function (i) { return i.value; }));
      if (!(max > 0)) return '';
      return '<div class="ch-bars">' + items.map(function (it, idx) {
        var pct = (it.value / max) * 100;
        var tip = it.label + ': ' + plural(it.value, unit[0], unit[1]);
        return '<div class="ch-bar" title="' + esc(tip) + '">' +
          '<span class="ch-bar-label">' + esc(it.label) + '</span>' +
          '<span class="ch-track"><span class="ch-fill" data-w="' + pct.toFixed(2) + '" style="background:' +
          PALETTE[idx % PALETTE.length] + '"></span></span>' +
          '<span class="ch-val">' + esc(it.value) + '</span></div>';
      }).join('') + '</div>';
    }

    function donutHTML(items, centerSub, unit) {
      var total = items.reduce(function (s, i) { return s + i.value; }, 0);
      if (!(total > 0)) return '';
      var R = 70, C = 2 * Math.PI * R, offset = 0;
      var segs = items.map(function (it, idx) {
        var len = (it.value / total) * C;
        var tip = it.label + ': ' + plural(it.value, unit[0], unit[1]) + ' (' + Math.round((it.value / total) * 100) + '%)';
        var s = '<circle class="ch-seg" cx="100" cy="100" r="' + R + '" stroke="' + PALETTE[idx % PALETTE.length] +
          '" stroke-dasharray="0 ' + C.toFixed(3) + '" stroke-dashoffset="' + (-offset).toFixed(3) +
          '" data-len="' + len.toFixed(3) + '" data-c="' + C.toFixed(3) + '"><title>' + esc(tip) + '</title></circle>';
        offset += len;
        return s;
      }).join('');
      var legend = items.map(function (it, idx) {
        var tip = it.label + ': ' + plural(it.value, unit[0], unit[1]);
        return '<li title="' + esc(tip) + '"><span class="ch-dot" style="background:' + PALETTE[idx % PALETTE.length] +
          '"></span><span class="ch-legend-name">' + esc(it.label) + '</span><span class="ch-legend-val">' +
          esc(it.value) + '</span></li>';
      }).join('');
      return '<div class="ch-donut-wrap"><div class="ch-donut">' +
        '<svg viewBox="0 0 200 200" role="img" aria-label="Donut chart">' +
        '<circle cx="100" cy="100" r="' + R + '" fill="none" stroke="var(--line)" stroke-width="22"></circle>' +
        segs + '</svg><div class="ch-donut-center"><span class="ch-donut-num">' + esc(total) +
        '</span><span class="ch-donut-sub">' + esc(centerSub) + '</span></div></div>' +
        '<ul class="ch-legend">' + legend + '</ul></div>';
    }

    function cardHTML(title, caption, body) {
      return '<div class="card ch-card"><div class="ch-head"><h3 class="ch-title">' + esc(title) +
        '</h3><p class="ch-cap">' + esc(caption) + '</p></div>' + body + '</div>';
    }

    var cards = [];

    // 1. Leadership by designation
    (function () {
      var t = tally(people, function (p) { return p.role_category; });
      if (!t.length) return;
      t.sort(function (a, b) {
        var ia = ROLE_ORDER.indexOf(a.label), ib = ROLE_ORDER.indexOf(b.label);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });
      var body = barsHTML(t, ['person', 'people']);
      if (body) cards.push(cardHTML('Leadership by designation', 'Number of leaders in each role category.', body));
    })();

    // 2. Leadership by tier
    (function () {
      var t = tally(people, function (p) { return (p.tier === 1 || p.tier === 2 || p.tier === 3) ? p.tier : null; })
        .sort(function (a, b) { return a.label < b.label ? -1 : 1; })
        .map(function (i) { return { label: 'Tier ' + i.label, value: i.value }; });
      var body = donutHTML(t, 'leaders', ['person', 'people']);
      if (body) cards.push(cardHTML('Leadership by tier', 'How leaders are distributed across the three tiers.', body));
    })();

    // 3. Executives vs Board
    (function () {
      var ex = people.filter(function (p) { return p.is_executive; }).length;
      var bd = people.filter(function (p) { return p.is_board; }).length;
      var tot = ex + bd;
      if (!(tot > 0)) return;
      var body = '<div class="ch-big">' +
        '<div class="ch-big-box" title="' + esc(plural(ex, 'executive', 'executives')) + '"><div class="ch-big-num">' + esc(ex) +
        '</div><div class="ch-big-lab">Executives</div></div>' +
        '<div class="ch-big-box" title="' + esc(plural(bd, 'board member', 'board members')) + '"><div class="ch-big-num">' + esc(bd) +
        '</div><div class="ch-big-lab">Board</div></div></div>' +
        '<div class="ch-split">' +
        (ex ? '<span class="ch-split-part" data-w="' + ((ex / tot) * 100).toFixed(2) + '" style="background:var(--c1)" title="' +
          esc('Executives: ' + ex) + '"></span>' : '') +
        (bd ? '<span class="ch-split-part" data-w="' + ((bd / tot) * 100).toFixed(2) + '" style="background:var(--c2)" title="' +
          esc('Board: ' + bd) + '"></span>' : '') +
        '</div>' +
        '<div class="ch-split-key"><span><i class="ch-dot" style="background:var(--c1)"></i>Executives ' +
        Math.round((ex / tot) * 100) + '%</span><span><i class="ch-dot" style="background:var(--c2)"></i>Board ' +
        Math.round((bd / tot) * 100) + '%</span></div>';
      cards.push(cardHTML('Executives vs Board', 'Roles overlap, so a person can count in both groups (for example the CEO).', body));
    })();

    // 4. Locations by country
    (function () {
      var t = sortDesc(tally(locations, function (l) { return l.country; }));
      var body = barsHTML(t, ['location', 'locations']);
      if (body) cards.push(cardHTML('Locations by country', 'Where Rocket Lab sites are located.', body));
    })();

    // 5. Locations by type
    (function () {
      var t = sortDesc(tally(locations, function (l) { return l.type; }))
        .map(function (i) { return { label: cap(i.label), value: i.value }; });
      var body = donutHTML(t, 'sites', ['site', 'sites']);
      if (body) cards.push(cardHTML('Locations by type', 'Headquarters, launch sites, factories and offices.', body));
    })();

    // 6. Network relationships by category
    (function () {
      var t = sortDesc(tally(edges, function (e) { return e.category; }))
        .map(function (i) { return { label: cap(i.label), value: i.value }; });
      var body = barsHTML(t, ['relationship', 'relationships']);
      if (body) cards.push(cardHTML('Network relationships by category', 'Connections in the company network, grouped by type.', body));
    })();

    // 7. Education listed vs not
    (function () {
      if (!people.length) return;
      var has = people.filter(function (p) {
        return Array.isArray(p.education) && p.education.some(function (e) { return e && (e.degree || e.institution); });
      }).length;
      var no = people.length - has;
      var items = [];
      if (has) items.push({ label: 'Education listed', value: has });
      if (no) items.push({ label: 'Not listed', value: no });
      var body = donutHTML(items, 'people', ['person', 'people']);
      if (body) cards.push(cardHTML('Education coverage', 'How many leaders have education listed in official sources.', body));
    })();

    // 8. Most common previous employers
    (function () {
      var map = {}, order = [];
      people.forEach(function (p) {
        var seen = {};
        (Array.isArray(p.career) ? p.career : []).forEach(function (c) {
          if (!c || !c.company) return;
          var name = String(c.company).trim();
          if (!name || /^rocket\s*lab/i.test(name)) return;
          var key = name.toLowerCase();
          if (seen[key]) return;
          seen[key] = true;
          if (!map[key]) { map[key] = { label: name, value: 0 }; order.push(key); }
          map[key].value++;
        });
      });
      var t = sortDesc(order.map(function (k) { return map[k]; }).filter(function (i) { return i.value >= 2; })).slice(0, 8);
      var body = barsHTML(t, ['person', 'people']);
      if (body) cards.push(cardHTML('Most common previous employers', 'Companies, other than Rocket Lab, that appear in two or more careers.', body));
    })();

    root.innerHTML =
      '<div class="ch-wrap">' +
      '<div class="eyebrow">Data visualizations</div>' +
      '<h2 class="sec-title">Leadership &amp; Company Analytics</h2>' +
      '<p class="sec-sub">A visual summary of who leads Rocket Lab, where it operates and how its network connects.</p>' +
      (cards.length ? '<div class="ch-grid">' + cards.join('') + '</div>' : '') +
      '</div>';

    function animate() {
      var fills = root.querySelectorAll('.ch-fill, .ch-split-part');
      for (var i = 0; i < fills.length; i++) {
        fills[i].style.width = fills[i].getAttribute('data-w') + '%';
      }
      var segs = root.querySelectorAll('.ch-seg[data-len]');
      for (var j = 0; j < segs.length; j++) {
        var len = parseFloat(segs[j].getAttribute('data-len'));
        var c = segs[j].getAttribute('data-c');
        var gap = len > 3 ? 1.5 : 0;
        segs[j].setAttribute('stroke-dasharray', Math.max(len - gap, 0.01).toFixed(3) + ' ' + c);
      }
    }
    if (window.requestAnimationFrame) {
      window.requestAnimationFrame(function () { window.requestAnimationFrame(animate); });
    } else {
      setTimeout(animate, 30);
    }
  } catch (err) {
    if (window.console) console.error('Charts section error:', err);
    try { root.innerHTML = '<p class="sec-sub">The charts section could not be displayed.</p>'; } catch (e2) {}
  }
};