window.Sections = window.Sections || {};

Sections.network = function (root, DATA) {
  try {
    if (!root) return;

    const esc = (value) => String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

    const network = DATA && DATA.network ? DATA.network : {};
    const rawNodes = Array.isArray(network.nodes) ? network.nodes : [];
    const rawEdges = Array.isArray(network.edges) ? network.edges : [];

    const categoryOrder = [
      "leadership",
      "board",
      "subsidiary",
      "acquisition",
      "customer",
      "shareholder",
      "other"
    ];

    const categoryColors = {
      leadership: "var(--c1)",
      board: "var(--c2)",
      subsidiary: "var(--c3)",
      acquisition: "var(--c4)",
      customer: "var(--c5)",
      shareholder: "var(--c6)",
      other: "var(--muted)"
    };

    const normalize = (value) => {
      const text = String(value == null ? "" : value).trim().toLowerCase();
      return text || "other";
    };

    const endpointId = (value) => {
      if (value && typeof value === "object") {
        return value.id == null ? "" : String(value.id);
      }
      return value == null ? "" : String(value);
    };

    const nodeId = (node) => node && node.id != null ? String(node.id) : "";

    const nodes = rawNodes
      .filter((node) => node && node.id != null)
      .map((node) => ({
        ...node,
        id: nodeId(node),
        name: String(node.name || node.label || node.id),
        type: normalize(node.type)
      }));

    const nodeMap = new Map(nodes.map((node) => [node.id, node]));

    const edges = rawEdges
      .filter((edge) => edge && typeof edge === "object")
      .map((edge, index) => {
        const from = endpointId(edge.from ?? edge.source);
        const to = endpointId(edge.to ?? edge.target);
        return {
          ...edge,
          _index: index,
          _from: from,
          _to: to,
          _category: normalize(edge.category)
        };
      })
      .filter((edge) => nodeMap.has(edge._from) && nodeMap.has(edge._to));

    const degree = new Map(nodes.map((node) => [node.id, 0]));
    edges.forEach((edge) => {
      degree.set(edge._from, (degree.get(edge._from) || 0) + 1);
      degree.set(edge._to, (degree.get(edge._to) || 0) + 1);
    });

    const centralNode = nodes.reduce((best, node) => {
      if (!best || (degree.get(node.id) || 0) > (degree.get(best.id) || 0)) {
        return node;
      }
      return best;
    }, null);

    const categoryCounts = new Map();
    edges.forEach((edge) => {
      const category = edge._category;
      categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1);
    });

    const categories = Array.from(categoryCounts.keys()).sort((a, b) => {
      const ai = categoryOrder.indexOf(a);
      const bi = categoryOrder.indexOf(b);
      if (ai === -1 && bi === -1) return a.localeCompare(b);
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    });

    const categoryLabel = (category) => {
      if (!category || category === "other") return "Other";
      return category.charAt(0).toUpperCase() + category.slice(1);
    };

    const colorFor = (category) => categoryColors[category] || "var(--muted)";

    const getNodeCategory = (node) => {
      if (!node || !centralNode || node.id === centralNode.id) return "other";

      const counts = new Map();
      edges.forEach((edge) => {
        if (edge._from === node.id || edge._to === node.id) {
          counts.set(edge._category, (counts.get(edge._category) || 0) + 1);
        }
      });

      let chosen = "other";
      let highest = -1;
      counts.forEach((count, category) => {
        if (count > highest) {
          highest = count;
          chosen = category;
        }
      });
      return chosen;
    };

    const getSourceUrl = (edge) => {
      const url = edge && typeof edge.source_url === "string"
        ? edge.source_url.trim()
        : "";
      return /^https?:\/\//i.test(url) ? url : "";
    };

    const simpleFields = (node) => {
      return Object.entries(node || {}).filter(([key, value]) => {
        if (key.startsWith("_") || key === "id" || key === "name" ||
            key === "label" || key === "type") return false;
        return typeof value === "string" || typeof value === "number";
      });
    };

    const style = `
      #nw-style {}
      .nw-shell { display:flex; flex-direction:column; gap:20px; min-width:0; color:var(--text); }
      .nw-header { display:flex; flex-direction:column; gap:7px; }
      .nw-header .eyebrow { margin:0; }
      .nw-header .sec-title { margin:0; }
      .nw-header .sec-sub { margin:0; max-width:760px; }
      .nw-stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(130px,1fr)); gap:10px; }
      .nw-stat { min-width:0; padding:13px 15px; border:1px solid var(--line); border-radius:var(--radius); background:var(--panel); box-shadow:var(--shadow); }
      .nw-stat-label { color:var(--muted); font-size:11px; letter-spacing:.09em; text-transform:uppercase; }
      .nw-stat-value { margin-top:5px; font-size:23px; line-height:1.15; font-weight:700; font-variant-numeric:tabular-nums; }
      .nw-workspace { display:grid; grid-template-columns:minmax(0,1.7fr) minmax(260px,.8fr); gap:14px; align-items:stretch; }
      .nw-graph-card,.nw-detail-card,.nw-table-card { min-width:0; border:1px solid var(--line); border-radius:var(--radius); background:var(--panel); box-shadow:var(--shadow); }
      .nw-graph-card { padding:15px; }
      .nw-graph-top { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; margin-bottom:10px; }
      .nw-graph-heading { font-size:13px; font-weight:700; letter-spacing:.02em; }
      .nw-graph-help { color:var(--muted); font-size:11px; }
      .nw-graph-wrap { position:relative; width:100%; min-height:300px; overflow:hidden; border-radius:calc(var(--radius) - 4px); background:var(--bg); }
      .nw-svg { display:block; width:100%; height:auto; min-height:300px; }
      .nw-edge { stroke:var(--line-strong); stroke-width:1.15; opacity:.55; transition:opacity .18s,stroke-width .18s; }
      .nw-edge.nw-dimmed { opacity:.07; }
      .nw-edge.nw-highlight { opacity:1; stroke:var(--accent); stroke-width:2.3; }
      .nw-node { cursor:pointer; outline:none; }
      .nw-node circle { stroke:var(--panel); stroke-width:2; transition:opacity .18s,stroke-width .18s,r .18s; }
      .nw-node text { fill:var(--text); font-size:10px; pointer-events:none; paint-order:stroke; stroke:var(--bg); stroke-width:3px; stroke-linejoin:round; }
      .nw-node.nw-dimmed { opacity:.13; }
      .nw-node.nw-highlight circle { stroke:var(--accent); stroke-width:3.5; }
      .nw-node.nw-selected circle { stroke:var(--accent); stroke-width:4; }
      .nw-node:focus-visible circle { stroke:var(--accent-ink); stroke-width:4; }
      .nw-center circle { stroke:var(--accent); stroke-width:3; }
      .nw-center text { font-weight:800; font-size:12px; }
      .nw-tooltip { position:absolute; z-index:3; display:none; max-width:240px; padding:7px 10px; border:1px solid var(--line-strong); border-radius:8px; background:var(--panel2); color:var(--text); font-size:11px; line-height:1.4; pointer-events:none; box-shadow:var(--shadow); }
      .nw-filters { display:flex; align-items:center; flex-wrap:wrap; gap:7px; margin-top:13px; }
      .nw-filter { display:inline-flex; align-items:center; gap:7px; padding:6px 10px; border:1px solid var(--line); border-radius:99px; background:var(--panel2); color:var(--muted); font:inherit; font-size:11px; cursor:pointer; transition:background .15s,border-color .15s,color .15s; }
      .nw-filter:hover { border-color:var(--line-strong); color:var(--text); }
      .nw-filter[aria-pressed="true"] { background:var(--accent); border-color:var(--accent); color:var(--accent-ink); }
      .nw-filter-count { font-size:10px; opacity:.8; font-variant-numeric:tabular-nums; }
      .nw-detail-card { padding:17px; display:flex; flex-direction:column; gap:13px; }
      .nw-detail-kicker { color:var(--muted); font-size:10px; letter-spacing:.1em; text-transform:uppercase; }
      .nw-detail-name { margin:0; font-size:19px; line-height:1.25; overflow-wrap:anywhere; }
      .nw-detail-meta { display:flex; align-items:center; flex-wrap:wrap; gap:7px; }
      .nw-type,.nw-status { display:inline-flex; padding:4px 8px; border:1px solid var(--line); border-radius:99px; color:var(--muted); font-size:10px; }
      .nw-status { color:var(--text); }
      .nw-status-reported { border-color:var(--green); }
      .nw-status-estimated { border-color:var(--amber); }
      .nw-status-unverified { border-color:var(--red); }
      .nw-detail-empty { margin:0; color:var(--muted); font-size:13px; line-height:1.6; }
      .nw-detail-section { display:flex; flex-direction:column; gap:8px; }
      .nw-detail-section h3 { margin:0; color:var(--muted); font-size:10px; letter-spacing:.1em; text-transform:uppercase; }
      .nw-rel-list { display:flex; flex-direction:column; gap:8px; max-height:300px; overflow:auto; padding-right:3px; }
      .nw-rel { padding:10px; border:1px solid var(--line); border-radius:9px; background:var(--panel2); }
      .nw-rel-name { font-size:12px; font-weight:700; overflow-wrap:anywhere; }
      .nw-rel-category { margin-top:4px; color:var(--muted); font-size:10px; }
      .nw-rel-text { margin-top:6px; color:var(--text); font-size:11px; line-height:1.5; overflow-wrap:anywhere; }
      .nw-rel-source { display:inline-block; margin-top:7px; color:var(--accent); font-size:10px; text-decoration:none; }
      .nw-rel-source:hover,.nw-table a:hover { text-decoration:underline; }
      .nw-fields { display:grid; grid-template-columns:1fr; gap:6px; }
      .nw-field { display:flex; justify-content:space-between; gap:12px; padding-bottom:6px; border-bottom:1px solid var(--line); font-size:11px; }
      .nw-field-key { color:var(--muted); overflow-wrap:anywhere; }
      .nw-field-value { text-align:right; overflow-wrap:anywhere; }
      .nw-search-row { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; margin:0 0 12px; }
      .nw-search { width:min(100%,320px); min-height:36px; padding:8px 11px; border:1px solid var(--line-strong); border-radius:9px; background:var(--bg); color:var(--text); font:inherit; font-size:12px; outline:none; }
      .nw-search:focus { border-color:var(--accent); }
      .nw-table-card { padding:16px; }
      .nw-table-heading { margin:0 0 12px; font-size:14px; font-weight:700; }
      .nw-table-wrap { overflow:auto; }
      .nw-table { width:100%; border-collapse:collapse; text-align:left; font-size:11px; }
      .nw-table th { padding:10px 9px; border-bottom:1px solid var(--line-strong); color:var(--muted); font-size:10px; font-weight:600; letter-spacing:.08em; text-transform:uppercase; white-space:nowrap; }
      .nw-table td { padding:11px 9px; border-bottom:1px solid var(--line); vertical-align:top; line-height:1.45; overflow-wrap:anywhere; }
      .nw-table tbody tr:hover { background:var(--panel2); }
      .nw-table a { color:var(--accent); text-decoration:none; }
      .nw-table-empty { padding:18px 10px; color:var(--muted); text-align:center; }
      .nw-category-dot { display:inline-block; width:7px; height:7px; margin-right:6px; border-radius:50%; vertical-align:middle; }
      .nw-note { margin:0; color:var(--muted); font-size:11px; line-height:1.5; }
      @media (max-width:860px) {
        .nw-workspace { grid-template-columns:1fr; }
        .nw-detail-card { order:2; }
        .nw-graph-card { order:1; }
        .nw-svg { min-height:280px; }
      }
      @media (max-width:520px) {
        .nw-shell { gap:14px; }
        .nw-graph-card,.nw-table-card { padding:11px; }
        .nw-stat { padding:11px; }
        .nw-stat-value { font-size:20px; }
        .nw-graph-wrap,.nw-svg { min-height:250px; }
        .nw-table { min-width:600px; }
      }
    `;

    if (!document.getElementById("nw-style")) {
      const styleEl = document.createElement("style");
      styleEl.id = "nw-style";
      styleEl.textContent = style;
      document.head.appendChild(styleEl);
    }

    root.innerHTML = `
      <section class="nw-shell">
        <header class="nw-header">
          <p class="eyebrow">Company network</p>
          <h2 class="sec-title">Corporate &amp; Leadership Network</h2>
          <p class="sec-sub">Explore the documented relationships connecting Rocket Lab with its people, partners, investors, and corporate entities.</p>
        </header>

        <div class="nw-stats" data-nw-stats></div>

        <div class="nw-workspace">
          <div class="nw-graph-card">
            <div class="nw-graph-top">
              <div class="nw-graph-heading">Relationship map</div>
              <div class="nw-graph-help">Hover to highlight · Select a node for details</div>
            </div>
            <div class="nw-graph-wrap">
              <svg class="nw-svg" data-nw-graph viewBox="0 0 900 650" role="img" aria-label="Rocket Lab corporate and leadership relationship graph"></svg>
              <div class="nw-tooltip" data-nw-tooltip></div>
            </div>
            <div class="nw-filters" data-nw-filters aria-label="Filter relationships by category"></div>
          </div>

          <aside class="nw-detail-card" data-nw-detail aria-live="polite">
            <p class="nw-detail-empty">Select a node to see its relationships.</p>
          </aside>
        </div>

        <div class="nw-table-card">
          <div class="nw-search-row">
            <h3 class="nw-table-heading">All relationships</h3>
            <input class="nw-search" type="search" data-nw-search placeholder="Search a company or person..." aria-label="Search network nodes">
          </div>
          <div class="nw-table-wrap">
            <table class="nw-table">
              <thead>
                <tr>
                  <th>From</th>
                  <th>To</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody data-nw-rows></tbody>
            </table>
          </div>
        </div>

        <p class="nw-note">Relationships are drawn only where a public source documents them.</p>
      </section>
    `;

    const statsEl = root.querySelector("[data-nw-stats]");
    const graphEl = root.querySelector("[data-nw-graph]");
    const filtersEl = root.querySelector("[data-nw-filters]");
    const detailEl = root.querySelector("[data-nw-detail]");
    const rowsEl = root.querySelector("[data-nw-rows]");
    const searchEl = root.querySelector("[data-nw-search]");
    const tooltipEl = root.querySelector("[data-nw-tooltip]");

    const makeStat = (label, value) => `
      <div class="nw-stat">
        <div class="nw-stat-label">${esc(label)}</div>
        <div class="nw-stat-value">${esc(value)}</div>
      </div>
    `;

    statsEl.innerHTML =
      makeStat("Nodes", nodes.length) +
      makeStat("Relationships", edges.length) +
      categories.map((category) =>
        makeStat(categoryLabel(category), categoryCounts.get(category) || 0)
      ).join("");

    const activeCategory = { value: "all" };
    let selectedId = null;
    let hoveredId = null;

    const nodePositions = new Map();
    const nodeCategory = new Map();

    const svgNS = "http://www.w3.org/2000/svg";
    const svgEl = (tag, attrs, textContent) => {
      const el = document.createElementNS(svgNS, tag);
      Object.entries(attrs || {}).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          el.setAttribute(key, String(value));
        }
      });
      if (textContent !== undefined) el.textContent = String(textContent);
      return el;
    };

    const setFilterButtons = () => {
      const items = [
        { key: "all", label: "All", count: edges.length },
        ...categories.map((category) => ({
          key: category,
          label: categoryLabel(category),
          count: categoryCounts.get(category) || 0
        }))
      ];

      filtersEl.innerHTML = items.map((item) => `
        <button type="button" class="nw-filter" data-category="${esc(item.key)}"
          aria-pressed="${activeCategory.value === item.key ? "true" : "false"}">
          <span>${esc(item.label)}</span>
          <span class="nw-filter-count">${esc(item.count)}</span>
        </button>
      `).join("");

      filtersEl.querySelectorAll("[data-category]").forEach((button) => {
        button.addEventListener("click", () => {
          activeCategory.value = button.getAttribute("data-category") || "all";
          setFilterButtons();
          renderGraph();
          renderRows();
          if (selectedId) renderDetail(selectedId);
        });
      });
    };

    const visibleEdges = () => activeCategory.value === "all"
      ? edges
      : edges.filter((edge) => edge._category === activeCategory.value);

    const layoutNodes = () => {
      nodePositions.clear();
      nodeCategory.clear();

      if (!centralNode) return;

      const cx = 450;
      const cy = 325;
      nodePositions.set(centralNode.id, { x: cx, y: cy });
      nodeCategory.set(centralNode.id, "other");

      const grouped = new Map();
      nodes.forEach((node) => {
        if (node.id === centralNode.id) return;
        const category = getNodeCategory(node);
        nodeCategory.set(node.id, category);
        if (!grouped.has(category)) grouped.set(category, []);
        grouped.get(category).push(node);
      });

      const sectorCategories = categories.filter((category) =>
        grouped.has(category)
      );
      if (grouped.has("other") && !sectorCategories.includes("other")) {
        sectorCategories.push("other");
      }

      const allGroupedCategories = Array.from(grouped.keys()).filter(
        (category) => !sectorCategories.includes(category)
      );
      allGroupedCategories.forEach((category) => sectorCategories.push(category));

      const total = sectorCategories.length || 1;
      const sectorSize = (Math.PI * 2) / total;
      const startAngle = -Math.PI / 2;

      sectorCategories.forEach((category, categoryIndex) => {
        const group = grouped.get(category) || [];
        const start = startAngle + categoryIndex * sectorSize;
        const count = group.length;
        const maxPerRing = Math.max(5, Math.floor((sectorSize * 310) / 76));
        const ringCount = Math.max(1, Math.ceil(count / maxPerRing));

        group.forEach((node, index) => {
          const ring = Math.floor(index / maxPerRing);
          const indexInRing = index % maxPerRing;
          const nodesInRing = Math.min(maxPerRing, count - ring * maxPerRing);
          const innerRadius = 135;
          const radius = innerRadius + ring * 88;
          const angle = start + (indexInRing + 0.5) * (sectorSize / nodesInRing);
          nodePositions.set(node.id, {
            x: cx + Math.cos(angle) * radius,
            y: cy + Math.sin(angle) * radius
          });
        });
      });
    };

    const edgeIsVisible = (edge) => activeCategory.value === "all" ||
      edge._category === activeCategory.value;

    const renderGraph = () => {
      layoutNodes();
      graphEl.innerHTML = "";

      const defs = svgEl("defs");
      const glow = svgEl("filter", { id: "nw-glow", x: "-80%", y: "-80%", width: "260%", height: "260%" });
      glow.appendChild(svgEl("feGaussianBlur", { stdDeviation: "3", result: "blur" }));
      const merge = svgEl("feMerge");
      merge.appendChild(svgEl("feMergeNode", { in: "blur" }));
      merge.appendChild(svgEl("feMergeNode", { in: "SourceGraphic" }));
      glow.appendChild(merge);
      defs.appendChild(glow);
      graphEl.appendChild(defs);

      const edgeLayer = svgEl("g", { "aria-hidden": "true" });
      const nodeLayer = svgEl("g");

      edges.forEach((edge) => {
        const from = nodePositions.get(edge._from);
        const to = nodePositions.get(edge._to);
        if (!from || !to) return;

        const line = svgEl("line", {
          x1: from.x,
          y1: from.y,
          x2: to.x,
          y2: to.y,
          class: "nw-edge",
          "data-edge": edge._index
        });

        if (!edgeIsVisible(edge)) line.classList.add("nw-dimmed");
        edgeLayer.appendChild(line);
      });

      nodes.forEach((node) => {
        const position = nodePositions.get(node.id);
        if (!position) return;

        const category = nodeCategory.get(node.id) || "other";
        const isCenter = centralNode && node.id === centralNode.id;
        const isPerson = node.type === "person";
        const radius = isCenter ? 20 : isPerson ? 7 : 10;

        const group = svgEl("g", {
          class: `nw-node${isCenter ? " nw-center" : ""}`,
          "data-node": node.id,
          tabindex: "0",
          role: "button",
          "aria-label": `${node.name}, ${node.type}`,
          transform: `translate(${position.x},${position.y})`
        });

        if (activeCategory.value !== "all" && category !== activeCategory.value && !isCenter) {
          group.classList.add("nw-dimmed");
        }
        if (selectedId === node.id) group.classList.add("nw-selected");

        const circle = svgEl("circle", {
          r: radius,
          fill: isCenter ? "var(--accent)" : colorFor(category),
          filter: isCenter ? "url(#nw-glow)" : undefined
        });
        group.appendChild(circle);

        const label = svgEl("text", {
          x: 0,
          y: radius + 14,
          "text-anchor": "middle"
        }, node.name);
        group.appendChild(label);

        const title = svgEl("title", {}, `${node.name} · ${node.type}`);
        group.appendChild(title);

        group.addEventListener("mouseenter", (event) => {
          hoveredId = node.id;
          highlightNode(node.id);
          showTooltip(event, node.name);
        });

        group.addEventListener("mousemove", (event) => showTooltip(event, node.name));

        group.addEventListener("mouseleave", () => {
          hoveredId = null;
          tooltipEl.style.display = "none";
          clearHighlight();
        });

        group.addEventListener("click", () => selectNode(node.id));

        group.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            selectNode(node.id);
          }
        });

        nodeLayer.appendChild(group);
      });

      graphEl.appendChild(edgeLayer);
      graphEl.appendChild(nodeLayer);

      if (!nodes.length) {
        const empty = svgEl("text", {
          x: 450,
          y: 325,
          "text-anchor": "middle",
          fill: "var(--muted)"
        }, "No network nodes available");
        graphEl.appendChild(empty);
      }
    };

    const showTooltip = (event, name) => {
      const wrap = root.querySelector(".nw-graph-wrap");
      if (!wrap) return;
      const rect = wrap.getBoundingClientRect();
      tooltipEl.textContent = name;
      tooltipEl.style.display = "block";
      tooltipEl.style.left = `${Math.max(8, Math.min(event.clientX - rect.left + 12, rect.width - 250))}px`;
      tooltipEl.style.top = `${Math.max(8, event.clientY - rect.top + 12)}px`;
    };

    const highlightNode = (id) => {
      graphEl.querySelectorAll(".nw-node").forEach((element) => {
        const match = element.getAttribute("data-node") === id;
        element.classList.toggle("nw-highlight", match);
      });

      graphEl.querySelectorAll(".nw-edge").forEach((element) => {
        const edgeIndex = Number(element.getAttribute("data-edge"));
        const edge = edges.find((item) => item._index === edgeIndex);
        const match = edge && (edge._from === id || edge._to === id);
        element.classList.toggle("nw-highlight", Boolean(match));
      });
    };

    const clearHighlight = () => {
      graphEl.querySelectorAll(".nw-highlight").forEach((element) => {
        element.classList.remove("nw-highlight");
      });
    };

    const statusMarkup = (status) => {
      if (status == null || status === "") return "";
      const value = String(status);
      const className = value.toLowerCase() === "reported"
        ? "nw-status-reported"
        : value.toLowerCase() === "estimated"
          ? "nw-status-estimated"
          : value.toLowerCase() === "unverified"
            ? "nw-status-unverified"
            : "";
      return `<span class="nw-status ${className}">${esc(value)}</span>`;
    };

    const renderDetail = (id) => {
      const node = nodeMap.get(id);
      if (!node) {
        detailEl.innerHTML = `<p class="nw-detail-empty">Select a node to see its relationships.</p>`;
        return;
      }

      const related = edges.filter((edge) => edge._from === id || edge._to === id);
      const fields = simpleFields(node);

      detailEl.innerHTML = `
        <div>
          <div class="nw-detail-kicker">Selected node</div>
          <h3 class="nw-detail-name">${esc(node.name)}</h3>
          <div class="nw-detail-meta">
            <span class="nw-type">${esc(categoryLabel(node.type))}</span>
            <span class="nw-type">${esc(related.length)} relationships</span>
          </div>
        </div>

        ${fields.length ? `
          <div class="nw-detail-section">
            <h3>Details</h3>
            <div class="nw-fields">
              ${fields.map(([key, value]) => `
                <div class="nw-field">
                  <span class="nw-field-key">${esc(key)}</span>
                  <span class="nw-field-value">${esc(value)}</span>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}

        <div class="nw-detail-section">
          <h3>Relationships (${related.length})</h3>
          <div class="nw-rel-list">
            ${related.length ? related.map((edge) => {
              const otherId = edge._from === id ? edge._to : edge._from;
              const other = nodeMap.get(otherId);
              const relation = edge.relation == null ? "" : String(edge.relation);
              const source = getSourceUrl(edge);
              return `
                <article class="nw-rel">
                  <div class="nw-rel-name">${esc(other ? other.name : otherId)}</div>
                  <div class="nw-rel-category">
                    <span class="nw-category-dot" style="background:${esc(colorFor(edge._category))}"></span>
                    ${esc(categoryLabel(edge._category))}
                    ${edge.year != null ? ` · ${esc(edge.year)}` : ""}
                  </div>
                  ${relation ? `<div class="nw-rel-text">${esc(relation)}</div>` : ""}
                  ${edge.status != null && edge.status !== "" ? `<div class="nw-detail-meta" style="margin-top:7px">${statusMarkup(edge.status)}</div>` : ""}
                  ${source ? `<a class="nw-rel-source" href="${esc(source)}" target="_blank" rel="noopener">View source ↗</a>` : ""}
                </article>
              `;
            }).join("") : `<p class="nw-detail-empty">No relationships are recorded for this node.</p>`}
          </div>
        </div>
      `;
    };

    const selectNode = (id) => {
      if (!nodeMap.has(id)) return;
      selectedId = id;
      renderGraph();
      renderDetail(id);
    };

    const renderRows = () => {
      const filtered = visibleEdges();

      if (!filtered.length) {
        rowsEl.innerHTML = `<tr><td class="nw-table-empty" colspan="5">No relationships in this category.</td></tr>`;
        return;
      }

      rowsEl.innerHTML = filtered.map((edge) => {
        const from = nodeMap.get(edge._from);
        const to = nodeMap.get(edge._to);
        const source = getSourceUrl(edge);
        return `
          <tr>
            <td>${esc(from ? from.name : edge._from)}</td>
            <td>${esc(to ? to.name : edge._to)}</td>
            <td>
              <span class="nw-category-dot" style="background:${esc(colorFor(edge._category))}"></span>
              ${esc(categoryLabel(edge._category))}
            </td>
            <td>${edge.status != null && edge.status !== "" ? statusMarkup(edge.status) : "—"}</td>
            <td>${source ? `<a href="${esc(source)}" target="_blank" rel="noopener">Source ↗</a>` : "—"}</td>
          </tr>
        `;
      }).join("");
    };

    searchEl.addEventListener("input", () => {
      const query = searchEl.value.trim().toLowerCase();
      if (!query) return;

      const match = nodes.find((node) => node.name.toLowerCase().includes(query));
      if (match) {
        selectNode(match.id);
      }
    });

    setFilterButtons();
    renderGraph();
    renderRows();
    renderDetail(null);

  } catch (error) {
    if (root) {
      root.textContent = "The network section could not be rendered.";
    }
    console.error("Sections.network error:", error);
  }
};