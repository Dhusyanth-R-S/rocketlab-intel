window.Sections = window.Sections || {};

Sections.map = function (root, DATA) {
  try {
    if (!root) return;

    var LEAFLET_CSS = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css";
    var LEAFLET_JS = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js";
   var TILE_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}";
var TILE_ATTR = "Tiles &copy; Esri, HERE, Garmin, OpenStreetMap contributors";
    var KNOWN_KEYS = {
      name: true,
      type: true,
      city: true,
      country: true,
      lat: true,
      lng: true,
      description: true,
      source_url: true,
      status: true,
      approximate: true,
      note: true
    };

    var TYPE_VAR_MAP = {
      "hq": "--c1",
      "launch site": "--c2",
      "factory": "--c3",
      "office": "--c4"
    };

    function esc(val) {
      if (val === null || val === undefined) return "";
      return String(val)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function normalizeType(t) {
      return String(t || "").trim().toLowerCase();
    }

    function formatTypeLabel(t) {
      var s = String(t || "").trim();
      if (!s) return "Other";
      if (s.toLowerCase() === "hq") return "HQ";
      return s.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    }

    function isValidCoord(lat, lng) {
      return (
        typeof lat === "number" &&
        typeof lng === "number" &&
        !isNaN(lat) &&
        !isNaN(lng) &&
        isFinite(lat) &&
        isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180
      );
    }

    function isApproximate(loc) {
      if (!loc) return false;
      if (loc.approximate === true) return true;
      if (typeof loc.approximate === "string" && /true|yes|approx/i.test(loc.approximate)) return true;
      if (typeof loc.note === "string" && /approx/i.test(loc.note)) return true;
      if (typeof loc.status === "string" && /approx/i.test(loc.status)) return true;
      return false;
    }

    function getCssVar(varName) {
      var val = getComputedStyle(document.documentElement).getPropertyValue(varName);
      return (val || "").trim() || getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
    }

    function getColorForType(typeStr) {
      var norm = normalizeType(typeStr);
      var varName = TYPE_VAR_MAP[norm] || "--c5";
      return getCssVar(varName);
    }

    function cleanupPrevious() {
      if (root._mpState) {
        if (root._mpState.observer) {
          try { root._mpState.observer.disconnect(); } catch (e) {}
        }
        if (root._mpState.map) {
          try { root._mpState.map.remove(); } catch (e) {}
        }
        if (root._mpState.timer) {
          clearTimeout(root._mpState.timer);
        }
      }
      root._mpState = {};
      root.innerHTML = "";
    }

    function injectStyles() {
      if (document.getElementById("mp-style")) return;
      var style = document.createElement("style");
      style.id = "mp-style";
      style.textContent = [
        ".mp-wrap { display: flex; flex-direction: column; gap: 1.5rem; }",
        ".mp-header { display: flex; flex-direction: column; gap: 0.35rem; }",
        ".mp-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 0.85rem; }",
        ".mp-stat-card { padding: 1rem 1.15rem; display: flex; flex-direction: column; gap: 0.25rem; }",
        ".mp-stat-val { font-size: 1.65rem; font-weight: 700; line-height: 1.1; color: var(--text); letter-spacing: -0.02em; }",
        ".mp-stat-lbl { font-size: 0.78rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; font-weight: 600; display: flex; align-items: center; gap: 0.4rem; }",
        ".mp-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; flex-shrink: 0; }",
        ".mp-controls { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.85rem; }",
        ".mp-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }",
        ".mp-chip-dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; margin-right: 0.35rem; }",
        ".mp-search-wrap { flex: 1 1 240px; max-width: 340px; min-width: 200px; }",
        ".mp-search { width: 100%; }",
        ".mp-stage { display: grid; grid-template-columns: minmax(0, 1.65fr) minmax(0, 1fr); gap: 1rem; align-items: stretch; }",
        ".mp-map-shell { position: relative; border-radius: var(--radius); overflow: hidden; border: 1px solid var(--line); background: var(--panel); min-height: 520px; height: 520px; }",
        ".mp-map-canvas { width: 100%; height: 100%; z-index: 1; background: var(--panel); }",
        "html[data-theme='dark'] .mp-map-canvas .leaflet-tile-pane { filter: invert(1) hue-rotate(180deg) brightness(0.9) contrast(0.9); }",
        ".mp-map-canvas .leaflet-control-attribution { background: var(--panel); color: var(--muted); font-size: 11px; border-top-left-radius: 4px; }",
        ".mp-map-canvas .leaflet-control-attribution a { color: var(--accent); }",
        ".mp-map-canvas .leaflet-control-zoom a { background: var(--panel); color: var(--text); border-color: var(--line); }",
        ".mp-map-canvas .leaflet-control-zoom a:hover { background: var(--panel2); color: var(--accent); }",
        ".mp-map-hint { position: absolute; bottom: 26px; left: 10px; z-index: 500; background: var(--panel); color: var(--muted); border: 1px solid var(--line); border-radius: var(--radius); padding: 0.25rem 0.6rem; font-size: 0.75rem; pointer-events: none; opacity: 0.9; }",
        ".mp-detail { padding: 1.35rem; display: flex; flex-direction: column; justify-content: space-between; gap: 1rem; min-height: 520px; }",
        ".mp-detail-empty { margin: auto; text-align: center; color: var(--muted); font-size: 0.95rem; padding: 2rem 1rem; }",
        ".mp-detail-top { display: flex; flex-direction: column; gap: 0.75rem; }",
        ".mp-detail-badges { display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem; }",
        ".mp-detail-title { font-size: 1.25rem; font-weight: 700; color: var(--text); line-height: 1.25; margin: 0; }",
        ".mp-detail-loc { font-size: 0.9rem; color: var(--muted); font-weight: 500; }",
        ".mp-detail-desc { font-size: 0.92rem; line-height: 1.55; color: var(--text); margin: 0; }",
        ".mp-detail-meta { display: flex; flex-direction: column; gap: 0.45rem; padding-top: 0.75rem; border-top: 1px solid var(--line); font-size: 0.84rem; }",
        ".mp-meta-row { display: flex; justify-content: space-between; gap: 0.75rem; }",
        ".mp-meta-k { color: var(--muted); text-transform: capitalize; }",
        ".mp-meta-v { color: var(--text); font-weight: 500; text-align: right; word-break: break-word; }",
        ".mp-detail-foot { padding-top: 0.75rem; border-top: 1px solid var(--line); display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; }",
        ".mp-fallback-banner { padding: 0.75rem 1rem; border-radius: var(--radius); border: 1px solid var(--line-strong); background: var(--panel2); color: var(--muted); font-size: 0.88rem; display: flex; align-items: center; gap: 0.5rem; }",
        ".mp-cards-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.9rem; }",
        ".mp-loc-card { padding: 1.05rem 1.15rem; cursor: pointer; display: flex; flex-direction: column; justify-content: space-between; gap: 0.65rem; transition: border-color 0.15s ease, transform 0.15s ease; border: 1px solid var(--line); }",
        ".mp-loc-card.mp-selected { border-color: var(--accent); box-shadow: var(--shadow); }",
        ".mp-loc-card-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.5rem; }",
        ".mp-loc-name { font-size: 0.96rem; font-weight: 600; color: var(--text); line-height: 1.3; margin: 0; }",
        ".mp-loc-sub { font-size: 0.83rem; color: var(--muted); display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }",
        ".mp-empty-filter { padding: 1.5rem; text-align: center; color: var(--muted); font-size: 0.92rem; }",
        ".mp-footnote { font-size: 0.8rem; color: var(--muted); margin: 0; }",
        ".mp-badge-approx { border-color: var(--amber); color: var(--amber); }",
        ".mp-tooltip { background: var(--panel); color: var(--text); border: 1px solid var(--line-strong); box-shadow: var(--shadow); font-size: 0.8rem; font-weight: 600; padding: 4px 8px; border-radius: 4px; }",
        ".mp-tooltip::before { display: none; }",
        "@media (max-width: 860px) {",
        "  .mp-stage { grid-template-columns: minmax(0, 1fr); }",
        "  .mp-map-shell { min-height: 360px; height: 360px; }",
        "  .mp-detail { min-height: auto; }",
        "  .mp-cards-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }",
        "}",
        "@media (max-width: 560px) {",
        "  .mp-cards-grid { grid-template-columns: minmax(0, 1fr); }",
        "}"
      ].join("\n");
      document.head.appendChild(style);
    }

    function loadLeaflet(onReady, onFail) {
      if (window.L && typeof window.L.map === "function") {
        onReady();
        return;
      }

      if (!document.querySelector('link[href="' + LEAFLET_CSS + '"]')) {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = LEAFLET_CSS;
        document.head.appendChild(link);
      }

      var finished = false;
      function done(ok) {
        if (finished) return;
        finished = true;
        if (root._mpState && root._mpState.timer) {
          clearTimeout(root._mpState.timer);
          root._mpState.timer = null;
        }
        if (ok && window.L && typeof window.L.map === "function") {
          onReady();
        } else {
          onFail();
        }
      }

      root._mpState.timer = setTimeout(function () {
        done(false);
      }, 6000);

      var existing = document.querySelector('script[src="' + LEAFLET_JS + '"]');
      if (existing) {
        existing.addEventListener("load", function () { done(true); });
        existing.addEventListener("error", function () { done(false); });
        return;
      }

      var script = document.createElement("script");
      script.src = LEAFLET_JS;
      script.async = true;
      script.onload = function () { done(true); };
      script.onerror = function () { done(false); };
      document.head.appendChild(script);
    }

    cleanupPrevious();
    injectStyles();

    var rawLocations = (DATA && Array.isArray(DATA.locations)) ? DATA.locations : [];
    var locations = rawLocations
      .filter(function (item) { return item && typeof item === "object" && item.name; })
      .map(function (item, idx) {
        return {
          _idx: idx,
          raw: item,
          name: String(item.name || ""),
          type: String(item.type || "other"),
          normType: normalizeType(item.type || "other"),
          city: String(item.city || ""),
          country: String(item.country || ""),
          lat: typeof item.lat === "number" ? item.lat : Number(item.lat),
          lng: typeof item.lng === "number" ? item.lng : Number(item.lng),
          hasCoords: item.lat !== null && item.lat !== undefined && item.lat !== "" &&
                     item.lng !== null && item.lng !== undefined && item.lng !== "" &&
                     isValidCoord(Number(item.lat), Number(item.lng)),
          description: item.description ? String(item.description) : "",
          source_url: item.source_url ? String(item.source_url) : "",
          status: item.status ? String(item.status) : "",
          note: item.note ? String(item.note) : "",
          approximate: isApproximate(item)
        };
      });

    if (locations.length === 0) {
      root.style.display = "none";
      return;
    }
    root.style.display = "";

    var countriesMap = {};
    var typeCounts = {};
    var typeOrder = [];

    locations.forEach(function (loc) {
      if (loc.country) {
        countriesMap[loc.country.toLowerCase()] = true;
      }
      if (!typeCounts[loc.normType]) {
        typeCounts[loc.normType] = { count: 0, label: formatTypeLabel(loc.type) };
        typeOrder.push(loc.normType);
      }
      typeCounts[loc.normType].count += 1;
    });

    var countryCount = Object.keys(countriesMap).length;

    var state = {
      activeType: "all",
      searchQuery: "",
      selectedIdx: null,
      mapAvailable: false,
      map: null,
      markersByIdx: {},
      markerLayer: null
    };
    root._mpState.ui = state;

    var statsHtml = [
      '<div class="card mp-stat-card">',
      '  <div class="mp-stat-val">' + esc(locations.length) + '</div>',
      '  <div class="mp-stat-lbl">Total Locations</div>',
      '</div>',
      '<div class="card mp-stat-card">',
      '  <div class="mp-stat-val">' + esc(countryCount) + '</div>',
      '  <div class="mp-stat-lbl">Countries</div>',
      '</div>'
    ];

    typeOrder.forEach(function (nt) {
      var varName = TYPE_VAR_MAP[nt] || "--c5";
      statsHtml.push(
        '<div class="card mp-stat-card">' +
          '<div class="mp-stat-val">' + esc(typeCounts[nt].count) + '</div>' +
          '<div class="mp-stat-lbl"><span class="mp-dot" style="background: var(' + esc(varName) + ');"></span>' + esc(typeCounts[nt].label) + '</div>' +
        '</div>'
      );
    });

    var chipsHtml = [
      '<button type="button" class="chip active" data-type="all">All (' + esc(locations.length) + ')</button>'
    ];
    typeOrder.forEach(function (nt) {
      var varName = TYPE_VAR_MAP[nt] || "--c5";
      chipsHtml.push(
        '<button type="button" class="chip" data-type="' + esc(nt) + '">' +
          '<span class="mp-chip-dot" style="background: var(' + esc(varName) + ');"></span>' +
          esc(typeCounts[nt].label) + ' (' + esc(typeCounts[nt].count) + ')' +
        '</button>'
      );
    });

    root.innerHTML = [
      '<div class="mp-wrap">',
      '  <div class="mp-header">',
      '    <div class="eyebrow">Global presence</div>',
      '    <h2 class="sec-title">Locations &amp; Operations Map</h2>',
      '    <p class="sec-sub">Global footprint spanning corporate headquarters, orbital launch complexes, propulsion test sites, and spacecraft manufacturing facilities.</p>',
      '  </div>',
      '  <div class="mp-stats">' + statsHtml.join("") + '</div>',
      '  <div class="mp-controls">',
      '    <div class="mp-chips" role="tablist" aria-label="Filter locations by type">' + chipsHtml.join("") + '</div>',
      '    <div class="mp-search-wrap">',
      '      <input type="search" class="mp-search" placeholder="Search name, city, or country..." aria-label="Search locations" />',
      '    </div>',
      '  </div>',
      '  <div class="mp-fallback-container" style="display:none;"></div>',
      '  <div class="mp-stage">',
      '    <div class="mp-map-shell">',
      '      <div class="mp-map-canvas"></div>',
      '      <div class="mp-map-hint">Click map to enable scroll zoom</div>',
      '    </div>',
      '    <aside class="card mp-detail" aria-live="polite">',
      '      <div class="mp-detail-empty">Select a pin to see details.</div>',
      '    </aside>',
      '  </div>',
      '  <div class="mp-cards-grid"></div>',
      '  <div class="card mp-empty-filter" style="display:none;">No locations match the current filter.</div>',
      '  <p class="mp-footnote">Coordinates are city-level and approximate. Each location cites a public source.</p>',
      '</div>'
    ].join("");

    var chipsWrap = root.querySelector(".mp-chips");
    var searchInput = root.querySelector(".mp-search");
    var stageEl = root.querySelector(".mp-stage");
    var mapShellEl = root.querySelector(".mp-map-shell");
    var mapCanvasEl = root.querySelector(".mp-map-canvas");
    var mapHintEl = root.querySelector(".mp-map-hint");
    var detailEl = root.querySelector(".mp-detail");
    var cardsGridEl = root.querySelector(".mp-cards-grid");
    var emptyFilterEl = root.querySelector(".mp-empty-filter");
    var fallbackContainerEl = root.querySelector(".mp-fallback-container");

    function getFilteredLocations() {
      var q = state.searchQuery.trim().toLowerCase();
      return locations.filter(function (loc) {
        if (state.activeType !== "all" && loc.normType !== state.activeType) {
          return false;
        }
        if (q) {
          var hay = (loc.name + " " + loc.city + " " + loc.country).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });
    }

    function renderDetailPanel(loc) {
      if (!loc) {
        detailEl.innerHTML = '<div class="mp-detail-empty">Select a pin to see details.</div>';
        return;
      }

      var varName = TYPE_VAR_MAP[loc.normType] || "--c5";
      var placeLine = [loc.city, loc.country].filter(Boolean).join(", ");

      var extraRows = [];
      Object.keys(loc.raw).forEach(function (key) {
        if (KNOWN_KEYS[key]) return;
        var val = loc.raw[key];
        if (typeof val === "string" && val.trim() !== "") {
          extraRows.push(
            '<div class="mp-meta-row">' +
              '<span class="mp-meta-k">' + esc(key.replace(/_/g, " ")) + '</span>' +
              '<span class="mp-meta-v">' + esc(val) + '</span>' +
            '</div>'
          );
        }
      });

      if (loc.status && !/approx/i.test(loc.status)) {
        extraRows.push(
          '<div class="mp-meta-row">' +
            '<span class="mp-meta-k">Status</span>' +
            '<span class="mp-meta-v">' + esc(loc.status) + '</span>' +
          '</div>'
        );
      }

      if (loc.note) {
        extraRows.push(
          '<div class="mp-meta-row">' +
            '<span class="mp-meta-k">Note</span>' +
            '<span class="mp-meta-v">' + esc(loc.note) + '</span>' +
          '</div>'
        );
      }

      var badges = [
        '<span class="badge"><span class="mp-dot" style="background: var(' + esc(varName) + '); margin-right: 0.35rem;"></span>' + esc(formatTypeLabel(loc.type)) + '</span>'
      ];
      if (loc.approximate) {
        badges.push('<span class="badge mp-badge-approx">Approximate location</span>');
      }

      var footHtml = "";
      if (loc.source_url) {
        footHtml =
          '<div class="mp-detail-foot">' +
            '<a class="btn" href="' + esc(loc.source_url) + '" target="_blank" rel="noopener">View public source &nearr;</a>' +
          '</div>';
      }

      detailEl.innerHTML = [
        '<div class="mp-detail-top">',
        '  <div class="mp-detail-badges">' + badges.join("") + '</div>',
        '  <h3 class="mp-detail-title">' + esc(loc.name) + '</h3>',
        placeLine ? '  <div class="mp-detail-loc">' + esc(placeLine) + '</div>' : '',
        loc.description ? '  <p class="mp-detail-desc">' + esc(loc.description) + '</p>' : '',
        extraRows.length ? '  <div class="mp-detail-meta">' + extraRows.join("") + '</div>' : '',
        '</div>',
        footHtml
      ].join("");
    }

    function updateMarkerStyles() {
      if (!state.mapAvailable || !state.markersByIdx) return;
      Object.keys(state.markersByIdx).forEach(function (idxStr) {
        var idx = Number(idxStr);
        var marker = state.markersByIdx[idx];
        var loc = locations[idx];
        if (!marker || !loc) return;
        var color = getColorForType(loc.type);
        var isHq = loc.normType === "hq";
        var isSel = state.selectedIdx === idx;
        marker.setStyle({
          color: isSel ? getCssVar("--text") : color,
          fillColor: color,
          fillOpacity: isSel ? 1 : 0.85,
          weight: isSel ? 3 : (isHq ? 2.5 : 1.75)
        });
        marker.setRadius(isHq ? (isSel ? 13 : 11) : (isSel ? 10 : 7.5));
        if (isSel && marker.bringToFront) {
          marker.bringToFront();
        }
      });
    }

    function syncMapMarkers(filtered) {
      if (!state.mapAvailable || !state.map || !state.markerLayer) return;

      state.markerLayer.clearLayers();
      state.markersByIdx = {};

      var boundsPoints = [];
      filtered.forEach(function (loc) {
        if (!loc.hasCoords) return;
        var color = getColorForType(loc.type);
        var isHq = loc.normType === "hq";
        var isSel = state.selectedIdx === loc._idx;

        var marker = window.L.circleMarker([loc.lat, loc.lng], {
          radius: isHq ? (isSel ? 13 : 11) : (isSel ? 10 : 7.5),
          color: isSel ? getCssVar("--text") : color,
          fillColor: color,
          fillOpacity: isSel ? 1 : 0.85,
          weight: isSel ? 3 : (isHq ? 2.5 : 1.75)
        });

        marker.bindTooltip(esc(loc.name), {
          direction: "top",
          offset: [0, -6],
          className: "mp-tooltip"
        });

        marker.on("click", function () {
          selectLocation(loc._idx, false);
        });

        marker.addTo(state.markerLayer);
        state.markersByIdx[loc._idx] = marker;
        boundsPoints.push([loc.lat, loc.lng]);
      });

      if (boundsPoints.length === 1) {
        state.map.setView(boundsPoints[0], 6);
      } else if (boundsPoints.length > 1) {
        var bounds = window.L.latLngBounds(boundsPoints);
        state.map.fitBounds(bounds, { padding: [36, 36], maxZoom: 6 });
      }
    }

    function renderCards(filtered) {
      if (filtered.length === 0) {
        cardsGridEl.style.display = "none";
        cardsGridEl.innerHTML = "";
        emptyFilterEl.style.display = "";
        return;
      }

      emptyFilterEl.style.display = "none";
      cardsGridEl.style.display = "";

      cardsGridEl.innerHTML = filtered.map(function (loc) {
        var varName = TYPE_VAR_MAP[loc.normType] || "--c5";
        var placeLine = [loc.city, loc.country].filter(Boolean).join(", ");
        var selClass = state.selectedIdx === loc._idx ? " mp-selected" : "";

        return [
          '<div class="card hover mp-loc-card' + selClass + '" role="button" tabindex="0" data-idx="' + esc(loc._idx) + '">',
          '  <div class="mp-loc-card-top">',
          '    <h4 class="mp-loc-name">' + esc(loc.name) + '</h4>',
          '    <span class="badge"><span class="mp-dot" style="background: var(' + esc(varName) + '); margin-right: 0.35rem;"></span>' + esc(formatTypeLabel(loc.type)) + '</span>',
          '  </div>',
          '  <div class="mp-loc-sub">',
          '    <span>' + esc(placeLine) + '</span>',
          !loc.hasCoords ? '    <span>No map pin</span>' : '',
          '  </div>',
          '</div>'
        ].join("");
      }).join("");
    }

    function selectLocation(idx, panMap) {
      state.selectedIdx = idx;
      var loc = locations[idx] || null;
      renderDetailPanel(loc);

      var cardNodes = cardsGridEl.querySelectorAll(".mp-loc-card");
      for (var i = 0; i < cardNodes.length; i++) {
        var cardIdx = Number(cardNodes[i].getAttribute("data-idx"));
        if (cardIdx === idx) {
          cardNodes[i].classList.add("mp-selected");
        } else {
          cardNodes[i].classList.remove("mp-selected");
        }
      }

      updateMarkerStyles();

      if (panMap && loc && loc.hasCoords && state.mapAvailable && state.map) {
        var targetZoom = Math.max(state.map.getZoom(), 6);
        state.map.setView([loc.lat, loc.lng], targetZoom, { animate: true });
      }
    }

    function applyFilters() {
      var filtered = getFilteredLocations();
      renderCards(filtered);
      syncMapMarkers(filtered);
    }

    chipsWrap.addEventListener("click", function (e) {
      var btn = e.target.closest(".chip");
      if (!btn) return;
      var typeVal = btn.getAttribute("data-type") || "all";
      state.activeType = typeVal;

      var allChips = chipsWrap.querySelectorAll(".chip");
      for (var i = 0; i < allChips.length; i++) {
        allChips[i].classList.toggle("active", allChips[i] === btn);
      }
      applyFilters();
    });

    searchInput.addEventListener("input", function () {
      state.searchQuery = searchInput.value || "";
      applyFilters();
    });

    cardsGridEl.addEventListener("click", function (e) {
      var card = e.target.closest(".mp-loc-card");
      if (!card) return;
      var idx = Number(card.getAttribute("data-idx"));
      if (!isNaN(idx)) {
        selectLocation(idx, true);
      }
    });

    cardsGridEl.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        var card = e.target.closest(".mp-loc-card");
        if (!card) return;
        e.preventDefault();
        var idx = Number(card.getAttribute("data-idx"));
        if (!isNaN(idx)) {
          selectLocation(idx, true);
        }
      }
    });

    function initMap() {
      try {
        var L = window.L;
        var map = L.map(mapCanvasEl, {
          zoomControl: true,
          scrollWheelZoom: false
        });

        L.tileLayer(TILE_URL, {
          attribution: TILE_ATTR,
          maxZoom: 18
        }).addTo(map);

        map.on("click", function () {
          if (!map.scrollWheelZoom.enabled()) {
            map.scrollWheelZoom.enable();
            if (mapHintEl) mapHintEl.style.display = "none";
          }
        });

        map.on("mouseout", function () {
          if (map.scrollWheelZoom.enabled()) {
            map.scrollWheelZoom.disable();
            if (mapHintEl) mapHintEl.style.display = "";
          }
        });

        var markerLayer = L.layerGroup().addTo(map);

        state.mapAvailable = true;
        state.map = map;
        state.markerLayer = markerLayer;
        root._mpState.map = map;

        var observer = new MutationObserver(function (mutations) {
          for (var i = 0; i < mutations.length; i++) {
            if (mutations[i].attributeName === "data-theme") {
              updateMarkerStyles();
              break;
            }
          }
        });
        observer.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["data-theme"]
        });
        root._mpState.observer = observer;

        applyFilters();
        setTimeout(function () {
          if (state.map) {
            state.map.invalidateSize();
            syncMapMarkers(getFilteredLocations());
          }
        }, 120);
      } catch (err) {
        initFallback();
      }
    }

    function initFallback() {
      state.mapAvailable = false;
      if (mapShellEl) {
        mapShellEl.style.display = "none";
      }
      if (stageEl) {
        stageEl.style.gridTemplateColumns = "minmax(0, 1fr)";
      }
      if (detailEl) {
        detailEl.style.minHeight = "auto";
        if (state.selectedIdx === null) {
          detailEl.innerHTML = '<div class="mp-detail-empty">Select a location card below to see details.</div>';
        }
      }
      if (fallbackContainerEl) {
        fallbackContainerEl.style.display = "";
        fallbackContainerEl.innerHTML =
          '<div class="mp-fallback-banner">' +
            '<span class="badge">Notice</span>' +
            '<span>Interactive map unavailable</span>' +
          '</div>';
      }
      applyFilters();
    }

    renderCards(locations);
    loadLeaflet(initMap, initFallback);
  } catch (e) {
    if (root) {
      root.innerHTML = '<div class="card" style="padding:1rem;color:var(--muted);">Unable to render locations section.</div>';
    }
  }
};
window.Sections.locations = window.Sections.map;