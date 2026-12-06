window.Sections = window.Sections || {};

Sections.careers = function (root, DATA) {
  try {
    var people = (DATA && Array.isArray(DATA.people)) ? DATA.people.filter(Boolean) : [];

    function esc(v) {
      return String(v == null ? '' : v)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }
    function safeUrl(u) {
      return (typeof u === 'string' && /^https?:\/\//i.test(u.trim())) ? u.trim() : '';
    }
    function initials(name) {
      var parts = String(name || '').split(/\s+/).filter(function (w) {
        return w && !/^(sir|dr|mr|ms|mrs|prof)\.?$/i.test(w);
      });
      if (!parts.length) return '?';
      var a = parts[0].charAt(0);
      var b = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
      return (a + b).toUpperCase();
    }
    // Reads a year only when exactly one 4-digit year is present, or the word "present" (= 2026).
    function yr(v) {
      if (v == null) return null;
      var t = String(v).trim();
      if (!t) return null;
      if (/^present$/i.test(t)) return 2026;
      var m = t.match(/\b\d{4}\b/g);
      if (m && m.length === 1) return parseInt(m[0], 10);
      return null;
    }

    var CSS = [
      '.cr-wrap{display:block}',
      '.cr-grid{margin-top:40px;gap:24px}',
      '.cr-card{position:relative;padding:28px;display:flex;flex-direction:column;gap:22px;box-sizing:border-box;min-width:0}',
      '.cr-head{display:flex;gap:16px;align-items:center}',
      '.cr-av{width:64px;height:64px;border-radius:50%;overflow:hidden;flex:none;display:inline-flex;align-items:center;justify-content:center;background:var(--panel2);border:1px solid var(--line-strong);color:var(--text);font-weight:600;font-size:19px;letter-spacing:.04em}',
      '.cr-av img{width:100%;height:100%;object-fit:cover;display:block}',
      '.cr-name{margin:0;font-size:19px;font-weight:600;line-height:1.25;color:var(--text)}',
      '.cr-role{margin:3px 0 0;font-size:13px;line-height:1.4;color:var(--muted)}',
      '.cr-chips{display:flex;flex-wrap:wrap;gap:8px}',
      '.cr-label{display:block;margin:0 0 10px;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:var(--muted);font-weight:600}',
      '.cr-timeline{list-style:none;margin:0;padding:0 0 0 24px;position:relative}',
      '.cr-timeline::before{content:"";position:absolute;left:5px;top:8px;bottom:8px;width:1px;background:var(--line-strong)}',
      '.cr-item{position:relative;padding-bottom:22px}',
      '.cr-item:last-child{padding-bottom:0}',
      '.cr-dot{position:absolute;left:-24px;top:5px;width:9px;height:9px;border-radius:50%;background:var(--panel);border:2px solid var(--accent)}',
      '.cr-co{font-size:15px;font-weight:600;color:var(--text);line-height:1.35}',
      '.cr-title{font-size:13px;color:var(--muted);line-height:1.45;margin-top:2px}',
      '.cr-dates{font-size:12px;color:var(--muted);margin-top:4px;letter-spacing:.02em}',
      '.cr-bar{display:flex;align-items:center;gap:12px;margin-top:10px}',
      '.cr-track{position:relative;flex:1;height:6px;border-radius:999px;background:var(--line)}',
      '.cr-fill{position:absolute;top:0;bottom:0;border-radius:999px;background:linear-gradient(90deg,var(--accent),var(--accent2));min-width:4px}',
      '.cr-yrs{font-size:12px;color:var(--text);min-width:54px;text-align:right;font-variant-numeric:tabular-nums}',
      '.cr-scale{margin:18px 0 0;font-size:12px;color:var(--muted)}',
      '.cr-large{padding:36px}',
      '.cr-large .cr-av{width:88px;height:88px;font-size:26px}',
      '.cr-large .cr-name{font-size:26px}',
      '.cr-large .cr-role{font-size:15px}',
      '.cr-large .cr-co{font-size:17px}',
      '.cr-large .cr-title{font-size:14px}',
      '.cr-large .cr-item{padding-bottom:28px}',
      '.cr-explore{margin-top:64px}',
      '.cr-explore select{width:100%;max-width:520px;box-sizing:border-box}',
      '.cr-detail{margin-top:24px}',
      '.cr-note{margin:32px 0 0;font-size:13px;line-height:1.6;color:var(--muted);padding-top:18px;border-top:1px solid var(--line)}',
      '@media (max-width:860px){',
      '.cr-grid{grid-template-columns:1fr !important;margin-top:28px;gap:18px}',
      '.cr-card{padding:20px}',
      '.cr-large{padding:22px}',
      '.cr-large .cr-av{width:72px;height:72px}',
      '.cr-large .cr-name{font-size:22px}',
      '.cr-explore{margin-top:48px}',
      '}'
    ].join('\n');

    if (!document.getElementById('cr-style')) {
      var st = document.createElement('style');
      st.id = 'cr-style';
      st.textContent = CSS;
      document.head.appendChild(st);
    }

    function avatar(p) {
      var url = safeUrl(p.photo_url);
      var ini = initials(p.full_name);
      if (!url) return '<span class="cr-av">' + esc(ini) + '</span>';
      return '<span class="cr-av"><img data-cr-img="1" data-ini="' + esc(ini) + '" src="' + esc(url) +
        '" alt="' + esc(p.full_name) + '" loading="lazy" referrerpolicy="no-referrer"></span>';
    }
    root.addEventListener('error', function (e) {
      var t = e.target;
      if (t && t.tagName === 'IMG' && t.hasAttribute('data-cr-img')) {
        var par = t.parentNode;
        if (par) par.textContent = t.getAttribute('data-ini') || '';
      }
    }, true);

    function careerCard(p, large) {
      var edu = (Array.isArray(p.education) ? p.education : []).filter(function (e) {
        return e && (e.degree || e.institution);
      });
      var career = (Array.isArray(p.career) ? p.career : []).filter(function (c) {
        return c && (c.company || c.title);
      });

      var rows = career.map(function (c) { return { c: c, s: yr(c.start), e: yr(c.end) }; });
      var valid = rows.filter(function (r) { return r.s !== null && r.e !== null && r.e >= r.s; });
      var min = null, max = null;
      if (valid.length) {
        min = Math.min.apply(null, valid.map(function (r) { return r.s; }));
        max = Math.max.apply(null, valid.map(function (r) { return r.e; }));
      }
      var span = valid.length ? max - min : 0;

      var h = '<article class="card cr-card' + (large ? ' cr-large' : '') + '">' +
        '<div class="cr-head">' + avatar(p) + '<div>' +
        '<h3 class="cr-name">' + esc(p.full_name) + '</h3>' +
        (p.designation ? '<p class="cr-role">' + esc(p.designation) + '</p>' : '') +
        '</div></div>';

      if (edu.length) {
        h += '<div><span class="cr-label">Education</span><div class="cr-chips">' + edu.map(function (e) {
          return '<span class="chip">' + [e.degree, e.institution].filter(Boolean).map(esc).join(' · ') + '</span>';
        }).join('') + '</div></div>';
      }

      if (rows.length) {
        h += '<div><span class="cr-label">Career</span><ol class="cr-timeline">' + rows.map(function (r) {
          var c = r.c;
          var dates = '';
          if (c.start && c.end) dates = esc(c.start) + ' - ' + esc(c.end);
          else if (c.start) dates = 'From ' + esc(c.start);
          else if (c.end) dates = 'Until ' + esc(c.end);

          var bar = '';
          if (r.s !== null && r.e !== null && r.e >= r.s) {
            var years = r.e - r.s;
            var left = span > 0 ? ((r.s - min) / span) * 100 : 0;
            var width = span > 0 ? (years / span) * 100 : 100;
            bar = '<div class="cr-bar"><div class="cr-track"><span class="cr-fill" style="left:' +
              left.toFixed(2) + '%;width:' + width.toFixed(2) + '%"></span></div>' +
              '<span class="cr-yrs">' + years + (years === 1 ? ' yr' : ' yrs') + '</span></div>';
          }
          return '<li class="cr-item"><span class="cr-dot"></span>' +
            (c.company ? '<div class="cr-co">' + esc(c.company) + '</div>' : '') +
            (c.title ? '<div class="cr-title">' + esc(c.title) + '</div>' : '') +
            (dates ? '<div class="cr-dates">' + dates + '</div>' : '') +
            bar + '</li>';
        }).join('') + '</ol>' +
          (valid.length ? '<p class="cr-scale">Bars are scaled to this person\'s own span, ' + min + ' to ' + max + '.</p>' : '') +
          '</div>';
      }

      h += '</article>';
      return h;
    }

    // Featured: every tier-1 person plus Arjun Kampani
    var featured = people.filter(function (p) { return p.tier === 1; });
    var arjun = people.filter(function (p) {
      return /^arjun kampani$/i.test(String(p.full_name || '').trim()) || p.id === 'arjun-kampani';
    })[0];
    if (arjun && featured.indexOf(arjun) < 0) featured.push(arjun);

    var defIdx = 0;
    people.forEach(function (p, i) {
      if (/^frank klein$/i.test(String(p.full_name || '').trim())) defIdx = i;
    });

    var exploreHTML = '';
    if (people.length) {
      exploreHTML = '<div class="cr-explore">' +
        '<label class="cr-label" for="cr-select">Explore any leader\'s career</label>' +
        '<select id="cr-select" class="cr-select">' + people.map(function (p, i) {
          var t = p.full_name + (p.designation ? ' — ' + p.designation : '');
          return '<option value="' + i + '"' + (i === defIdx ? ' selected' : '') + '>' + esc(t) + '</option>';
        }).join('') + '</select>' +
        '<div class="cr-detail" aria-live="polite"></div></div>';
    }

    root.innerHTML =
      '<div class="cr-wrap">' +
      '<div class="eyebrow">Career intelligence</div>' +
      '<h2 class="sec-title">Executive Career Deep Dive</h2>' +
      '<p class="sec-sub">Follow the paths that brought Rocket Lab\'s top leaders to their current roles, from education to each stage of their careers.</p>' +
      (featured.length
        ? '<div class="grid cols-2 cr-grid">' + featured.map(function (p) { return careerCard(p, false); }).join('') + '</div>'
        : '') +
      exploreHTML +
      '<p class="cr-note">Dates are shown exactly as written in official biographies. Entries without dates have no duration bar.</p>' +
      '</div>';

    var sel = root.querySelector('.cr-select');
    var detail = root.querySelector('.cr-detail');
    function showSelected() {
      if (!sel || !detail) return;
      var p = people[parseInt(sel.value, 10)];
      detail.innerHTML = p ? careerCard(p, true) : '';
    }
    if (sel) {
      sel.addEventListener('change', showSelected);
      showSelected();
    }
  } catch (err) {
    if (window.console) console.error('Careers section error:', err);
    try { root.innerHTML = '<p class="sec-sub">The careers section could not be displayed.</p>'; } catch (e2) {}
  }
};