window.Sections = window.Sections || {};

Sections.leadership = function (root, DATA) {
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
    function nice(s) {
      s = String(s || '');
      return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
    }

    var ORDER = ['CEO', 'CFO', 'COO', 'Other C-suite', 'VP', 'Director', 'Board', 'Other'];

    var CSS = [
      '.ld-wrap{display:block}',
      '.ld-tree{margin-top:44px;display:flex;flex-direction:column;align-items:center;width:100%}',
      '.ld-vline{width:1px;height:28px;background:var(--line-strong);flex:none}',
      '.ld-ceo{width:100%;max-width:440px}',
      '.ld-branch{display:flex;justify-content:center;width:100%}',
      '.ld-branch-item{position:relative;padding:28px 10px 0;flex:0 1 360px;min-width:0}',
      '.ld-branch-item::before{content:"";position:absolute;top:0;left:50%;width:1px;height:28px;background:var(--line-strong)}',
      '.ld-branch-item::after{content:"";position:absolute;top:0;left:0;right:0;height:1px;background:var(--line-strong)}',
      '.ld-branch-item:first-child::after{left:50%}',
      '.ld-branch-item:last-child::after{right:50%}',
      '.ld-branch-item:only-child::after{display:none}',
      '.ld-group{width:100%;border:1px solid var(--line);border-radius:var(--radius);background:var(--card-bg);padding:28px}',
      '.ld-group-title{display:flex;align-items:center;gap:14px;margin:0 0 22px;font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:var(--muted)}',
      '.ld-group-title::after{content:"";flex:1;height:1px;background:var(--line)}',
      '.ld-sub{margin-top:26px}',
      '.ld-sub:first-of-type{margin-top:0}',
      '.ld-sub-title{margin:0 0 12px;font-size:13px;font-weight:600;color:var(--text);display:flex;align-items:center;gap:8px}',
      '.ld-sub-title span{font-weight:400;color:var(--muted)}',
      '.ld-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:16px}',
      '.ld-card{position:relative;padding:22px;cursor:pointer;display:flex;flex-direction:column;gap:14px;height:100%;text-align:left;box-sizing:border-box}',
      '.ld-card:focus-visible{outline:2px solid var(--accent);outline-offset:2px}',
      '.ld-compact{padding:16px;gap:12px}',
      '.ld-card-top{display:flex;gap:14px;align-items:center}',
      '.ld-id{min-width:0}',
      '.ld-av{width:60px;height:60px;border-radius:50%;overflow:hidden;flex:none;display:inline-flex;align-items:center;justify-content:center;background:var(--panel2);border:1px solid var(--line-strong);color:var(--text);font-weight:600;font-size:18px;letter-spacing:.04em}',
      '.ld-av img{width:100%;height:100%;object-fit:cover;display:block}',
      '.ld-compact .ld-av{width:46px;height:46px;font-size:14px}',
      '.ld-name{margin:0;font-size:17px;font-weight:600;line-height:1.25;color:var(--text)}',
      '.ld-role{margin:3px 0 0;font-size:13px;line-height:1.4;color:var(--muted)}',
      '.ld-summary{margin:0;font-size:14px;line-height:1.55;color:var(--muted);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}',
      '.ld-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:auto}',
      '.ld-actions .btn{font-size:12px;padding:6px 12px;text-decoration:none}',
      '.ld-dir{margin-top:80px}',
      '.ld-dir-title{margin:0 0 6px;font-size:22px;font-weight:600;color:var(--text)}',
      '.ld-toolbar{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-top:20px}',
      '.ld-toolbar input[type=search]{flex:1 1 260px;min-width:0}',
      '.ld-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}',
      '.ld-chips .chip{cursor:pointer}',
      '.ld-count{margin:18px 0 16px;font-size:13px;color:var(--muted)}',
      '.ld-empty{padding:40px 20px;text-align:center;color:var(--muted);border:1px dashed var(--line-strong);border-radius:var(--radius)}',
      '.ld-overlay{position:fixed;top:0;right:0;bottom:0;left:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;background:var(--bg);background:color-mix(in srgb,var(--bg) 72%,transparent);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}',
      '.ld-modal{position:relative;width:min(760px,100%);max-height:90vh;overflow:auto;box-sizing:border-box;background:var(--panel);color:var(--text);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow);padding:36px}',
      '.ld-close{position:absolute;top:14px;right:14px;width:38px;height:38px;border-radius:50%;border:1px solid var(--line-strong);background:var(--panel2);color:var(--text);cursor:pointer;font-size:18px;line-height:1;display:inline-flex;align-items:center;justify-content:center}',
      '.ld-close:hover{border-color:var(--accent)}',
      '.ld-m-head{display:flex;gap:22px;align-items:center;padding-right:40px}',
      '.ld-m-head .ld-av{width:96px;height:96px;font-size:28px}',
      '.ld-m-name{margin:0 0 6px;font-size:26px;font-weight:600;line-height:1.2;color:var(--text)}',
      '.ld-m-role{margin:0 0 10px;font-size:15px;color:var(--muted)}',
      '.ld-m-sec{margin-top:28px}',
      '.ld-m-sec h4{margin:0 0 10px;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:var(--muted);font-weight:600}',
      '.ld-m-sum{margin:24px 0 0;font-size:17px;line-height:1.55;color:var(--text)}',
      '.ld-m-bio p{margin:0 0 12px;font-size:14px;line-height:1.7;color:var(--muted)}',
      '.ld-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}',
      '.ld-list li{padding-left:16px;border-left:2px solid var(--line-strong);font-size:14px;line-height:1.5;color:var(--text)}',
      '.ld-list .ld-sm{display:block;color:var(--muted);font-size:13px}',
      '.ld-link{color:var(--accent);text-decoration:none;border-bottom:1px solid var(--line-strong);font-size:14px}',
      '.ld-link:hover{border-bottom-color:var(--accent)}',
      '.ld-small{margin:6px 0 0;font-size:12px;color:var(--muted);line-height:1.5}',
      '.ld-lowconf{display:inline-block;margin-top:8px;padding:3px 10px;border-radius:999px;border:1px solid var(--amber);color:var(--amber);font-size:11px;letter-spacing:.04em}',
      '@media (max-width:860px){',
      '.ld-tree{margin-top:32px}',
      '.ld-branch{flex-direction:column;align-items:center}',
      '.ld-branch-item{width:100%;max-width:440px;flex:none;padding:28px 0 0;box-sizing:border-box}',
      '.ld-branch-item::after{display:none}',
      '.ld-group{padding:18px}',
      '.ld-cards{grid-template-columns:1fr}',
      '.ld-overlay{padding:10px}',
      '.ld-modal{padding:24px 20px}',
      '.ld-m-head{flex-direction:column;align-items:flex-start;gap:14px}',
      '.ld-m-head .ld-av{width:80px;height:80px}',
      '.ld-dir{margin-top:56px}',
      '}'
    ].join('\n');

    if (!document.getElementById('ld-style')) {
      var st = document.createElement('style');
      st.id = 'ld-style';
      st.textContent = CSS;
      document.head.appendChild(st);
    }

    function avatar(p) {
      var url = safeUrl(p.photo_url);
      var ini = initials(p.full_name);
      if (!url) return '<span class="ld-av">' + esc(ini) + '</span>';
      return '<span class="ld-av"><img data-ld-img="1" data-ini="' + esc(ini) + '" src="' + esc(url) +
        '" alt="' + esc(p.full_name) + '" loading="lazy" referrerpolicy="no-referrer"></span>';
    }
    function onImgError(e) {
      var t = e.target;
      if (t && t.tagName === 'IMG' && t.hasAttribute('data-ld-img')) {
        var par = t.parentNode;
        if (par) par.textContent = t.getAttribute('data-ini') || '';
      }
    }
    root.addEventListener('error', onImgError, true);

    function actions(p) {
      var li = safeUrl(p.linkedin_search_url);
      var ob = safeUrl(p.official_bio_url);
      var h = '';
      if (li) h += '<a class="btn" href="' + esc(li) + '" target="_blank" rel="noopener">LinkedIn search</a>';
      if (ob) h += '<a class="btn" href="' + esc(ob) + '" target="_blank" rel="noopener">Official bio</a>';
      return h ? '<div class="ld-actions">' + h + '</div>' : '';
    }

    function card(p, compact) {
      var idx = people.indexOf(p);
      return '<article class="card hover ld-card' + (compact ? ' ld-compact' : '') + '" tabindex="0" data-ld-i="' + idx +
        '" aria-label="Open details for ' + esc(p.full_name) + '">' +
        '<div class="ld-card-top">' + avatar(p) +
        '<div class="ld-id"><h3 class="ld-name">' + esc(p.full_name) + '</h3>' +
        (p.designation ? '<p class="ld-role">' + esc(p.designation) + '</p>' : '') + '</div></div>' +
        (p.role_category ? '<div><span class="chip">' + esc(p.role_category) + '</span></div>' : '') +
        (!compact && p.summary ? '<p class="ld-summary">' + esc(p.summary) + '</p>' : '') +
        actions(p) + '</article>';
    }

    // ---------- Tree ----------
    var ceo = people.filter(function (p) { return p.role_category === 'CEO'; })[0] || null;
    var tier1 = people.filter(function (p) { return p.tier === 1 && p !== ceo && p.role_category !== 'CEO'; });
    var execs = people.filter(function (p) { return p.is_executive && p.tier > 1; });
    var board = people.filter(function (p) { return p.is_board && p.role_category !== 'CEO'; });

    var parts = [];
    if (ceo) parts.push('<div class="ld-ceo">' + card(ceo, false) + '</div>');
    if (tier1.length) {
      parts.push('<div class="ld-branch">' + tier1.map(function (p) {
        return '<div class="ld-branch-item">' + card(p, false) + '</div>';
      }).join('') + '</div>');
    }
    if (execs.length) {
      var cats = [];
      execs.forEach(function (p) {
        var c = p.role_category || 'Other';
        if (cats.indexOf(c) < 0) cats.push(c);
      });
      cats.sort(function (a, b) {
        var ia = ORDER.indexOf(a), ib = ORDER.indexOf(b);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });
      var execHTML = cats.map(function (c) {
        var list = execs.filter(function (p) { return (p.role_category || 'Other') === c; });
        return '<div class="ld-sub"><h4 class="ld-sub-title">' + esc(c) + ' <span>' + list.length + '</span></h4>' +
          '<div class="ld-cards">' + list.map(function (p) { return card(p, true); }).join('') + '</div></div>';
      }).join('');
      parts.push('<div class="ld-group"><h3 class="ld-group-title">Executive team</h3>' + execHTML + '</div>');
    }
    if (board.length) {
      parts.push('<div class="ld-group"><h3 class="ld-group-title">Board of Directors</h3><div class="ld-cards">' +
        board.map(function (p) { return card(p, true); }).join('') + '</div></div>');
    }
    var treeHTML = parts.length
      ? '<div class="ld-tree">' + parts.join('<div class="ld-vline"></div>') + '</div>' : '';

    // ---------- Directory ----------
    var counts = {};
    people.forEach(function (p) {
      var c = p.role_category || 'Other';
      counts[c] = (counts[c] || 0) + 1;
    });
    var catList = Object.keys(counts).sort(function (a, b) {
      var ia = ORDER.indexOf(a), ib = ORDER.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });

    var state = { q: '', cat: 'All', scope: 'all' };

    function chipsHTML() {
      var h = '<button type="button" class="chip' + (state.cat === 'All' ? ' active' : '') +
        '" data-ld-cat="All">All · ' + people.length + '</button>';
      catList.forEach(function (c) {
        h += '<button type="button" class="chip' + (state.cat === c ? ' active' : '') +
          '" data-ld-cat="' + esc(c) + '">' + esc(c) + ' · ' + counts[c] + '</button>';
      });
      return h;
    }

    function filtered() {
      var q = state.q.trim().toLowerCase();
      return people.filter(function (p) {
        if (state.cat !== 'All' && (p.role_category || 'Other') !== state.cat) return false;
        if (state.scope === 'exec' && !p.is_executive) return false;
        if (state.scope === 'board' && !p.is_board) return false;
        if (!q) return true;
        var companies = (Array.isArray(p.career) ? p.career : []).map(function (c) { return c && c.company; });
        var hay = [p.full_name, p.designation, p.summary].concat(companies)
          .filter(Boolean).join(' \n ').toLowerCase();
        return hay.indexOf(q) !== -1;
      });
    }

    root.innerHTML =
      '<div class="ld-wrap">' +
      '<div class="eyebrow">Leadership</div>' +
      '<h2 class="sec-title">Executive Leadership Hierarchy</h2>' +
      '<p class="sec-sub">Rocket Lab is led by its founder and CEO, supported by tier-1 officers, a wider executive team and an independent Board of Directors.</p>' +
      treeHTML +
      '<div class="ld-dir">' +
      '<h3 class="ld-dir-title">Leadership directory</h3>' +
      '<p class="sec-sub">Search by name, role, summary or past employer.</p>' +
      '<div class="ld-toolbar">' +
      '<input type="search" class="ld-search" placeholder="Search leadership" aria-label="Search leadership">' +
      '<select class="ld-scope" aria-label="Filter by group">' +
      '<option value="all">All</option><option value="exec">Executives</option><option value="board">Board</option>' +
      '</select></div>' +
      '<div class="ld-chips">' + chipsHTML() + '</div>' +
      '<div class="ld-count" aria-live="polite"></div>' +
      '<div class="ld-results"></div>' +
      '</div></div>';

    var elSearch = root.querySelector('.ld-search');
    var elScope = root.querySelector('.ld-scope');
    var elChips = root.querySelector('.ld-chips');
    var elCount = root.querySelector('.ld-count');
    var elResults = root.querySelector('.ld-results');

    function renderResults() {
      var list = filtered();
      elChips.innerHTML = chipsHTML();
      elCount.textContent = list.length === 1 ? '1 person' : list.length + ' people';
      if (!list.length) {
        elResults.innerHTML = '<div class="ld-empty">No matches</div>';
      } else {
        elResults.innerHTML = '<div class="grid cols-3 ld-cards">' +
          list.map(function (p) { return card(p, false); }).join('') + '</div>';
      }
    }

    elSearch.addEventListener('input', function () { state.q = elSearch.value; renderResults(); });
    elScope.addEventListener('change', function () { state.scope = elScope.value; renderResults(); });
    elChips.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ld-cat]');
      if (!b) return;
      state.cat = b.getAttribute('data-ld-cat');
      renderResults();
    });
    renderResults();

    // ---------- Modal ----------
    var overlay = null, lastFocus = null, prevOverflow = '';

    function onKey(e) {
      if (!overlay) return;
      if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
      if (e.key === 'Tab') {
        var f = overlay.querySelectorAll('a[href],button,[tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }

    function closeModal() {
      if (!overlay) return;
      document.removeEventListener('keydown', onKey);
      overlay.removeEventListener('error', onImgError, true);
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      overlay = null;
      document.body.style.overflow = prevOverflow;
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    function modalHTML(p) {
      var edu = (Array.isArray(p.education) ? p.education : []).filter(function (e) {
        return e && (e.degree || e.institution);
      });
      var career = (Array.isArray(p.career) ? p.career : []).filter(function (c) {
        return c && (c.title || c.company);
      });
      var statusCls = /^(reported|estimated|unverified)$/i.test(p.status || '') ? ' ' + String(p.status).toLowerCase() : '';
      var li = safeUrl(p.linkedin_search_url);
      var ob = safeUrl(p.official_bio_url);
      var src = p.independent_source || null;
      var srcUrl = src ? safeUrl(src.url) : '';

      var h = '<div class="ld-m-head">' + avatar(p) + '<div>' +
        '<h3 class="ld-m-name">' + esc(p.full_name) + '</h3>' +
        (p.designation ? '<p class="ld-m-role">' + esc(p.designation) + '</p>' : '') +
        '<div class="row">' +
        (p.role_category ? '<span class="chip">' + esc(p.role_category) + '</span>' : '') +
        (p.status ? '<span class="badge' + statusCls + '">' + esc(nice(p.status)) + '</span>' : '') +
        '</div></div></div>';

      if (p.summary) h += '<p class="ld-m-sum">' + esc(p.summary) + '</p>';

      if (p.bio_text) {
        var paras = String(p.bio_text).split(/\n+/).filter(function (s) { return s.trim(); });
        h += '<div class="ld-m-sec ld-m-bio"><h4>Biography</h4>' +
          paras.map(function (s) { return '<p>' + esc(s) + '</p>'; }).join('') + '</div>';
      }

      if (edu.length) {
        h += '<div class="ld-m-sec"><h4>Education</h4><ul class="ld-list">' + edu.map(function (e) {
          return '<li>' + [e.degree, e.institution].filter(Boolean).map(esc).join(' · ') + '</li>';
        }).join('') + '</ul></div>';
      }

      if (career.length) {
        h += '<div class="ld-m-sec"><h4>Career</h4><ul class="ld-list">' + career.map(function (c) {
          var dates = '';
          if (c.start && c.end) dates = esc(c.start) + ' - ' + esc(c.end);
          else if (c.start) dates = 'From ' + esc(c.start);
          else if (c.end) dates = 'Until ' + esc(c.end);
          return '<li><strong>' + esc(c.title || '') + '</strong>' +
            (c.company ? '<span class="ld-sm">' + esc(c.company) + '</span>' : '') +
            (dates ? '<span class="ld-sm">' + dates + '</span>' : '') + '</li>';
        }).join('') + '</ul></div>';
      }

      if (src && (srcUrl || src.note)) {
        h += '<div class="ld-m-sec"><h4>Independent source</h4>' +
          (srcUrl ? '<a class="ld-link" href="' + esc(srcUrl) + '" target="_blank" rel="noopener">Independent source ↗</a>' : '') +
          (src.note ? '<p class="ld-small">' + esc(src.note) + '</p>' : '') +
          (/^directory/i.test(String(src.type || '')) ? '<span class="ld-lowconf">lower-confidence source</span>' : '') +
          '</div>';
      }

      if (li || ob) {
        h += '<div class="ld-m-sec"><h4>Links</h4>' +
          (li ? '<a class="ld-link" href="' + esc(li) + '" target="_blank" rel="noopener">LinkedIn search ↗</a>' +
            '<p class="ld-small">Direct profile URL not found in public sources</p>' : '') +
          (ob ? '<p style="margin:12px 0 0"><a class="ld-link" href="' + esc(ob) + '" target="_blank" rel="noopener">Official bio ↗</a></p>' : '') +
          '</div>';
      }
      return h;
    }

    function openModal(p) {
      if (!p) return;
      closeModal();
      var stray = document.querySelectorAll('.ld-overlay');
      for (var i = 0; i < stray.length; i++) {
        if (stray[i].parentNode) stray[i].parentNode.removeChild(stray[i]);
      }
      lastFocus = document.activeElement;
      overlay = document.createElement('div');
      overlay.className = 'ld-overlay';
      overlay.innerHTML = '<div class="ld-modal" role="dialog" aria-modal="true" aria-label="' + esc(p.full_name) + '">' +
        '<button type="button" class="ld-close" aria-label="Close">✕</button>' + modalHTML(p) + '</div>';
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay || e.target.closest('.ld-close')) closeModal();
      });
      overlay.addEventListener('error', onImgError, true);
      document.body.appendChild(overlay);
      prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      document.addEventListener('keydown', onKey);
      var cb = overlay.querySelector('.ld-close');
      if (cb) cb.focus();
    }

    root.addEventListener('click', function (e) {
      var c = e.target.closest('.ld-card');
      if (!c || !root.contains(c)) return;
      if (e.target.closest('a')) return;
      openModal(people[parseInt(c.getAttribute('data-ld-i'), 10)]);
    });
    root.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('ld-card')) {
        e.preventDefault();
        openModal(people[parseInt(e.target.getAttribute('data-ld-i'), 10)]);
      }
    });
  } catch (err) {
    if (window.console) console.error('Leadership section error:', err);
    try { root.innerHTML = '<p class="sec-sub">The leadership section could not be displayed.</p>'; } catch (e2) {}
  }
};