/* InnoHelix — AI platform page (#platform). Classic script, no libraries, works from file://.
   Reaction screening, ionic-liquid and deep-eutectic properties, pyrolysis-oil estimate and data
   sources, drawn from js/platform-data.js and js/platform-fluids.js, which are only loaded when
   the page is first opened. */
(function () {
  "use strict";

  const view = document.querySelector('.view[data-view="platform"]');
  if (!view) return;
  const root = document.documentElement;
  const DATA_URL = "js/platform-data.js?v=1", FLUID_URL = "js/platform-fluids.js?v=1";
  const PAGE = 8;

  /* ---------- small helpers ---------- */
  const isEn = () => root.dataset.lang === "en";
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const t = (zh, en) => `<span lang="zh-CN">${zh}</span><span lang="en">${en}</span>`;
  const pair = (row) => (row[1] ? t(esc(row[0]), esc(row[1])) : esc(row[0]));
  const word = (row) => (isEn() && row[1] ? row[1] : row[0]);
  const num = (n) => n.toLocaleString("en-GB");
  const $ = (s) => view.querySelector(s);

  /* a covered value: the text behind the mist is the same placeholder everywhere */
  const veil = (unit) => `<span class="veil"><span class="veil__v" aria-hidden="true">##.#</span><span class="sr">${t("数值已遮盖", "value covered")}</span></span>${unit ? `<small>${unit}</small>` : ""}`;

  const TARGET = { "": ["全部产物", "All products"], oil: ["油品与液态烃", "Oils & liquid fuels"], jet: ["航煤范围烃", "Jet-range fuels"], chem: ["化学品与单体", "Chemicals & monomers"], other: ["其他产物", "Other products"] };
  const FAMILY = { "": ["全部催化剂", "All catalysts"], zeo: ["分子筛", "Zeolites"], supported: ["负载型金属", "Supported metals"], il: ["离子液体", "Ionic liquids"], des: ["低共熔溶剂", "Deep eutectics"], sac: ["单原子", "Single-atom"], hea: ["高熵合金", "High-entropy alloy"], blank: ["无催化剂", "No catalyst"], other: ["其他", "Other"] };
  const KIND = [["公开论文", "Published paper"], ["文献汇编", "Literature compilation"], ["公开专利", "Published patent"]];
  const FIELD = [
    ["反应时间", "Time", "min"], ["压力", "Pressure", "MPa"], ["投料比", "Feed ratio", ""],
    ["转化率", "Conversion", "%"], ["液相产物", "Liquid products", "%"], ["气相产物", "Gas products", "%"], ["固相产物", "Solid products", "%"], ["选择性 / 其他指标", "Selectivity / other metric", ""]
  ];
  const REACTOR = [["间歇式", "Batch"], ["固定床", "Fixed bed"], ["流化床", "Fluidised bed"], ["半间歇式", "Semi-batch"], ["卧式管", "Horizontal tube"]];

  /* umbrella names people type or click, and the feed labels each one covers */
  const FEED_GROUP = { PE: ["PE", "LDPE", "HDPE"], PLA: ["PLA", "PLLA"] };
  const FEED_ALIAS = {
    "聚乙烯": "PE", polyethylene: "PE", pe: "PE", "低密度聚乙烯": "LDPE", ldpe: "LDPE", "高密度聚乙烯": "HDPE", hdpe: "HDPE", "聚丙烯": "PP", polypropylene: "PP", pp: "PP",
    "聚苯乙烯": "PS", polystyrene: "PS", ps: "PS", "聚对苯二甲酸乙二醇酯": "PET", "涤纶": "PET", pet: "PET", "聚碳酸酯": "PC", polycarbonate: "PC", pc: "PC", "聚乳酸": "PLA", pla: "PLA",
    "尼龙": "PA6", "尼龙6": "PA6", nylon: "PA6", pa6: "PA6", "聚氯乙烯": "PVC", pvc: "PVC", abs: "ABS", "混合料": "混合料", "混合塑料": "混合料", mixed: "混合料"
  };
  const CHIPS = ["PE", "LDPE", "HDPE", "PP", "PS", "PET", "PC", "PLA", "PA6", "混合料"];

  let D = null;
  const state = { feed: "", target: "", family: "", q: "", shown: PAGE, open: "" };

  /* ---------- filters ---------- */
  const bit = (names, id) => 1 << names.indexOf(id);
  const plain = (s) => s.toLowerCase().replace(/[₀-₉]/g, (c) => "₀₁₂₃₄₅₆₇₈₉".indexOf(c)).replace(/[‐–—]/g, "-");
  function feedIds(feed) { return (FEED_GROUP[feed] || [feed]).map((f) => D.feeds.findIndex((x) => x[0] === f)); }
  const hasFeed = (row, feed) => { const ids = feedIds(feed); return row[1].some((i) => ids.includes(i)); };

  function matcher(token) {
    const low = token.toLowerCase();
    if (FEED_ALIAS[low]) return (row) => hasFeed(row, FEED_ALIAS[low]);
    // one- and two-letter terms are element or framework symbols: match them in the catalyst name only
    if (/^[a-z]{1,2}$/i.test(token)) {
      const symbol = new RegExp(low[0].toUpperCase() + low.slice(1) + "(?![a-z])|" + low.toUpperCase() + "(?![a-z])");
      return (row) => symbol.test(D.catalysts[row[3]].join(" "));
    }
    const needle = plain(token);
    return (row) => text(row).includes(needle);
  }
  const cache = new Map();
  function text(row) {
    if (!cache.has(row[0])) {
      const fam = D.families.filter((f, i) => row[6] & (1 << i)).flatMap((f) => FAMILY[f]);
      const src = D.sources[row[10]];
      cache.set(row[0], plain([row[0], ...D.routes[row[2]], ...D.catalysts[row[3]], ...D.products[row[4]], ...row[1].flatMap((i) => D.feeds[i]), ...fam, src[0], src[1], src[2]].join(" ")));
    }
    return cache.get(row[0]);
  }
  function select(over) {
    const s = Object.assign({}, state, over);
    const tests = s.q.trim().split(/\s+/).filter(Boolean).map(matcher);
    return D.rows.filter((r) => (!s.feed || hasFeed(r, s.feed)) && (!s.target || r[5] & bit(D.targets, s.target)) && (!s.family || r[6] & bit(D.families, s.family)) && tests.every((f) => f(r)));
  }

  /* the filters live in the address, so a filtered view can be reloaded or shared */
  function save() {
    const p = new URLSearchParams();
    ["feed", "target", "family", "q"].forEach((k) => state[k] && p.set(k, state[k]));
    const q = p.toString();
    if (/^#\/?platform/.test(location.hash)) try { history.replaceState(history.state, "", "#platform" + (q ? "?" + q : "")); } catch (e) { /* history blocked */ }
  }
  function restore() {
    const p = new URLSearchParams(location.hash.split("?")[1] || "");
    const feed = p.get("feed") || "";
    state.feed = D.feeds.some((f) => f[0] === feed) ? feed : "";
    state.target = p.get("target") in TARGET ? p.get("target") : "";
    state.family = p.get("family") in FAMILY ? p.get("family") : "";
    state.q = (p.get("q") || "").slice(0, 80);
  }

  /* ---------- reaction screening ---------- */
  const feedName = (f) => (f === "混合料" ? t("混合料", "Mixed") : pair(D.feeds.find((x) => x[0] === f)));
  function drawScreen() {
    const others = D.feeds.map((f) => f[0]).filter((f) => !CHIPS.includes(f) && f !== "PLLA");
    const box = $("[data-screen-body]");
    box.removeAttribute("aria-busy");
    box.innerHTML = `
      <div class="plat-find">
        <label class="plat-search"><span class="sr">${t("搜索反应记录", "Search reaction records")}</span>
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m12.7 12.7 4.3 4.3"/></svg>
          <input type="search" data-q maxlength="80" autocomplete="off" spellcheck="false"></label>
        <div class="chips" role="group" data-feeds></div>
      </div>
      <div class="plat-matrix" data-matrix></div>
      <div class="plat-count"><p class="d-m" data-total aria-live="polite"></p><button class="plat-link" type="button" data-reset>${t("清除筛选", "Clear filters")}</button></div>
      <ul class="runs" data-runs></ul>
      <div class="plat-more" data-more></div>`;
    const q = $("[data-q]");
    q.value = state.q;
    let wait = 0;
    q.addEventListener("input", () => { clearTimeout(wait); wait = setTimeout(() => change({ q: q.value }), 140); });
    $("[data-feeds]").innerHTML = ["", ...CHIPS].map((f) => `<button type="button" class="chip" data-feed="${f}">${f ? feedName(f) : t("全部原料", "All feedstocks")}</button>`).join("") +
      `<select class="chip chip--select" data-feed-more><option value=""></option>${others.map((f) => `<option value="${esc(f)}"></option>`).join("")}</select>`;
    $("[data-feed-more]").addEventListener("change", (e) => change({ feed: e.target.value }));
    labels();
    update();
  }

  function change(next) {
    Object.assign(state, next, { shown: PAGE, open: "" });
    save();
    update();
  }

  const narrow = matchMedia("(max-width: 900px)");
  function matrix() {
    const base = select({ target: "", family: "" });
    const targets = ["", "oil", "jet", "chem"], families = Object.keys(FAMILY);
    const count = (tg, fm) => base.reduce((n, r) => n + ((!tg || r[5] & bit(D.targets, tg)) && (!fm || r[6] & bit(D.families, fm)) ? 1 : 0), 0);
    const peak = Math.max(1, ...targets.slice(1).flatMap((a) => families.slice(1).map((b) => count(a, b))));
    const cell = (tg, fm) => {
      const n = count(tg, fm), on = state.target === tg && state.family === fm;
      const heat = tg && fm ? Math.sqrt(n / peak) : 0;
      return `<td><button type="button" data-cell="${tg}|${fm}" aria-pressed="${on}" ${n ? "" : "disabled"} style="--heat:${heat.toFixed(3)}" class="${tg && fm ? "" : "is-sum"}">${n ? num(n) : `<i aria-hidden="true"></i><span class="sr">0</span>`}<span class="sr"> ${t("条，", "records, ")}${t(...TARGET[tg])}, ${t(...FAMILY[fm])}</span></button></td>`;
    };
    const flip = narrow.matches;                       // phones: catalysts run down the side
    const cols = flip ? targets : families, rows = flip ? families : targets;
    const colName = flip ? TARGET : FAMILY, rowName = flip ? FAMILY : TARGET;
    return `<table><caption class="sr">${t("各产物与催化剂类别的记录数，点击可筛选", "Number of records by product and catalyst type. Select a cell to filter.")}</caption>
      <thead><tr><td></td>${cols.map((c) => `<th scope="col">${t(...colName[c])}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((r) => `<tr><th scope="row">${t(...rowName[r])}</th>${cols.map((c) => (flip ? cell(c, r) : cell(r, c))).join("")}</tr>`).join("")}</tbody></table>
      <p class="plat-key">${t("数字是收录的公开记录条数，点击可筛选。短横线表示这种组合还没有收录记录。", "Numbers are counts of published records. Select one to filter. A dash means no records for that combination yet.")}${F ? ` ${t(`离子液体和低共熔溶剂另有 ${num(systems.length)} 个体系的物性数据。`, `Property data for ${num(systems.length)} ionic liquids and deep eutectics is listed separately.`)} <button type="button" class="plat-link" data-jump="fluids">${t("查看物性数据", "See property data")}</button>` : ""}</p>`;
  }

  const temp = (v) => (v == null ? t("温度未报告", "Temperature not reported") : `${v} °C`);
  const feedText = (row) => row[1].map((i) => D.feeds[i]);
  const reported = (row, from, to) => FIELD.map((f, i) => [f, i]).filter(([, i]) => i >= from && i < to && row[8] & (1 << i)).map(([f]) => f);

  function run(row) {
    const on = state.open === row[0], src = D.sources[row[10]];
    const results = reported(row, 3, 8);
    const dl = (items) => `<dl>${items.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
    const covered = (fields) => fields.map((f) => [t(f[0], f[1]), veil(f[2])]);
    return `<li class="run${on ? " is-open" : ""}">
      <button type="button" class="run__head" data-run="${row[0]}" aria-expanded="${on}">
        <span class="run__cat"><b>${pair(D.catalysts[row[3]])}</b><small>${feedText(row).map(pair).join(" · ")}</small></span>
        <span class="run__way"><span>${pair(D.products[row[4]])}</span><small>${pair(D.routes[row[2]])}　${temp(row[7])}</small></span>
        <span class="run__out">${results.slice(0, 2).map((f) => `<span><small>${t(f[0], f[1])}</small><b>${veil(f[2])}</b></span>`).join("") || `<small>${t("未报告结果数值", "No result values reported")}</small>`}</span>
        <span class="run__src"><small>${t(...KIND[src[3]])}</small><span>${pair(src)}</span></span>
        <svg class="run__arr" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5"/></svg>
      </button>
      ${on ? `<div class="run__body">
        <div><h3>${t("反应条件", "Conditions")}</h3>${dl([[t("温度", "Temperature"), temp(row[7])], ...covered(reported(row, 0, 3))])}</div>
        <div><h3>${t("报告结果", "Reported results")}</h3>${results.length ? dl(covered(results)) : `<p>${t("来源没有报告可比较的数值。", "The source gives no comparable values.")}</p>`}</div>
        <div><h3>${t("催化剂表征", "Catalyst characterisation")}</h3>${row[9].length ? dl(row[9].map((i) => [pair(D.props[i]), veil("")])) : `<p>${t("来源没有报告表征数据。", "The source reports no characterisation data.")}</p>`}</div>
        <div class="run__foot"><p>${t(`来源：${KIND[src[3]][0]}，${esc(src[0])}。记录号 ${row[0]}。`, `Source: ${KIND[src[3]][1].toLowerCase()}, ${esc(src[1] || src[0])}. Record ${row[0]}.`)}</p>
          <button type="button" class="btn btn--solid btn--sm" data-ask-run="${row[0]}">${t("联系我们查看数值", "Contact us for the values")}<span class="arr">→</span></button></div>
      </div>` : ""}
    </li>`;
  }

  let found = [];
  function update() {
    found = select();
    view.querySelectorAll("[data-feed]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.feed === state.feed)));
    const more = $("[data-feed-more]");
    more.value = CHIPS.includes(state.feed) ? "" : state.feed;
    more.classList.toggle("is-on", more.value !== "");
    $("[data-matrix]").innerHTML = matrix();
    $("[data-reset]").hidden = !(state.feed || state.target || state.family || state.q.trim());
    list();
  }
  function list() {
    $("[data-total]").innerHTML = t(`${num(found.length)} 条记录`, `${num(found.length)} ${found.length === 1 ? "record" : "records"}`);
    $("[data-runs]").innerHTML = found.slice(0, state.shown).map(run).join("") || empty();
    const left = found.length - state.shown;
    $("[data-more]").innerHTML = (left > 0 ? `<button type="button" class="btn btn--quiet" data-next>${t(`再看 ${Math.min(PAGE, left)} 条`, `Show ${Math.min(PAGE, left)} more`)}</button>` : "") +
      (found.length ? `<button type="button" class="btn btn--solid" data-ask-set>${t("联系我们获取完整数据", "Contact us for the full data")}<span class="arr">→</span></button>` : "");
  }
  function empty() {
    const fixes = [["q", state.q.trim() && t(`去掉搜索词“${esc(state.q.trim())}”`, `Remove “${esc(state.q.trim())}”`)], ["feed", state.feed && t("不限原料", "Any feedstock")],
      ["target", state.target && t("不限产物", "Any product")], ["family", state.family && t("不限催化剂", "Any catalyst")]].filter(([k, label]) => label && select({ [k]: "" }).length);
    return `<li class="run-none"><p>${t("没有同时符合这些条件的记录。", "No record meets all of these conditions.")}</p><div class="chips">${
      fixes.map(([k, label]) => `<button type="button" class="chip" data-drop="${k}">${label}</button>`).join("") || `<button type="button" class="chip" data-reset>${t("清除筛选", "Clear filters")}</button>`}</div></li>`;
  }

  /* ---------- ionic liquids and deep eutectics ---------- */
  let F = null, systems = [], hits = [];
  const fluid = { kind: "", prop: -1, cls: -1, q: "", shown: PAGE, open: "" };
  const NATURE = { "": ["全部", "All"], il: ["离子液体", "Ionic liquids"], des: ["低共熔溶剂", "Deep eutectics"] };
  function buildSystems() {
    const ions = F.il.map(([[c, a], props]) => {
      const cat = F.cations[c], an = F.anions[a], cls = F.classes[cat[2]], name = `[${cat[1]}][${an[1]}]`;
      return { id: `${cat[0]}_${an[0]}`, kind: "il", cls: cat[2], name: [name, name], sub: [cat[3] || cls[0], cls[1]], props };
    });
    const mixes = F.des.map(([[id, a, b, ratio], props]) => {
      const p = F.parts[a], q = F.parts[b];
      return { id, kind: "des", cls: -1, name: [`${p[0]} + ${q[0]}`, `${p[1]} + ${q[1]}`], sub: [`低共熔溶剂 · ${ratio}`, `Deep eutectic · ${ratio}`], props };
    });
    systems = [...ions, ...mixes];
    systems.forEach((s) => {
      s.points = s.props.reduce((n, p) => n + p[1], 0);
      s.text = plain([s.id, ...s.name, ...s.sub, ...(s.cls < 0 ? ["低共熔溶剂 deep eutectic des"] : ["离子液体 ionic liquid", ...F.classes[s.cls]]), /Choline chloride/.test(s.name[1]) ? "chcl" : ""].join(" "));
    });
    systems.sort((a, b) => b.points - a.points);
  }
  function findSystems(over) {
    const f = Object.assign({}, fluid, over), words = plain(f.q.trim()).split(/\s+/).filter(Boolean);
    return systems.filter((s) => (!f.kind || s.kind === f.kind) && (f.cls < 0 || s.cls === f.cls) && (f.prop < 0 || s.props.some((p) => p[0] === f.prop)) && words.every((w) => s.text.includes(w)));
  }
  function drawFluids() {
    const points = systems.reduce((n, s) => n + s.points, 0), box = $("[data-fluid-body]");
    box.removeAttribute("aria-busy");
    box.innerHTML = `
      <p class="lead plat-sub" lang="zh-CN">${num(F.il.length)} 种离子液体和 ${num(F.des.length)} 个低共熔体系的密度、黏度、电导率等物性，共 ${num(points)} 个公开数据点。</p>
      <p class="lead plat-sub" lang="en">Density, viscosity, conductivity and other properties of ${num(F.il.length)} ionic liquids and ${num(F.des.length)} deep eutectics, from ${num(points)} published data points.</p>
      <div class="plat-find">
        <label class="plat-search"><span class="sr">${t("搜索离子液体或低共熔溶剂", "Search ionic liquids or deep eutectics")}</span>
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m12.7 12.7 4.3 4.3"/></svg>
          <input type="search" data-fq maxlength="80" autocomplete="off" spellcheck="false"></label>
        <div class="chips" role="group" data-fkinds>${Object.keys(NATURE).map((k) => `<button type="button" class="chip" data-fkind="${k}">${t(...NATURE[k])}</button>`).join("")}<select class="chip chip--select" data-fclass><option value="-1"></option>${F.classes.map((c, i) => `<option value="${i}"></option>`).join("")}</select></div>
      </div>
      <div class="fluid">
        <div class="fluid__props"><h3>${t("按物性筛选", "Filter by property")}</h3><div data-fprops></div><p class="plat-key">${t("数字是有公开数据的体系数。", "Numbers are systems with published data.")}</p></div>
        <div class="fluid__list"><div class="plat-count"><p class="d-m" data-ftotal aria-live="polite"></p><button class="plat-link" type="button" data-freset>${t("清除筛选", "Clear filters")}</button></div>
          <ul class="runs runs--fluid" data-flist></ul><div class="plat-more" data-fmore></div></div>
      </div>`;
    let wait = 0;
    const q = $("[data-fq]");
    q.addEventListener("input", () => { clearTimeout(wait); wait = setTimeout(() => changeFluid({ q: q.value }), 140); });
    $("[data-fclass]").addEventListener("change", (e) => { const cls = Number(e.target.value); changeFluid({ cls, kind: cls < 0 ? fluid.kind : "il" }); });
    labels();
    changeFluid({});
  }
  function changeFluid(next) {
    Object.assign(fluid, next, { shown: PAGE, open: "" });
    hits = findSystems();
    const pool = findSystems({ prop: -1 }), per = F.props.map(() => 0);
    pool.forEach((s) => s.props.forEach((p) => per[p[0]]++));
    const peak = Math.max(1, ...per);
    view.querySelectorAll("[data-fkind]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.fkind === fluid.kind)));
    $("[data-fclass]").value = fluid.cls;
    $("[data-fclass]").classList.toggle("is-on", fluid.cls >= 0);
    $("[data-fprops]").innerHTML = F.props.map((p, i) => `<button type="button" data-fprop="${i}" aria-pressed="${fluid.prop === i}" ${per[i] ? "" : "disabled"} style="--w:${(per[i] / peak * 100).toFixed(1)}%"><span>${t(p[0], p[1])}</span><b>${per[i] ? num(per[i]) : `<i aria-hidden="true"></i><span class="sr">0</span>`}</b></button>`).join("");
    $("[data-freset]").hidden = !(fluid.kind || fluid.q.trim() || fluid.prop >= 0 || fluid.cls >= 0);
    listFluids();
  }
  // measuring range and number of points for one property; melting-type properties have no measuring temperature
  function span(p) {
    const range = p[2] == null ? null : p[2] === p[3] ? [`${p[2]} °C`, `${p[2]} °C`] : [`${p[2]} 至 ${p[3]} °C`, `${p[2]} to ${p[3]} °C`];
    return t(`${num(p[1])} 个数据点${range ? "，" + range[0] : ""}`, `${num(p[1])} ${p[1] === 1 ? "point" : "points"}${range ? ", " + range[1] : ""}`);
  }
  function fluidRow(s) {
    const on = fluid.open === s.id, top = s.props.find((p) => p[0] === fluid.prop) || s.props[0], name = F.props[top[0]];
    return `<li class="run${on ? " is-open" : ""}">
      <button type="button" class="run__head" data-fopen="${s.id}" aria-expanded="${on}">
        <span class="run__cat"><b>${s.name[0] === s.name[1] ? esc(s.name[0]) : t(esc(s.name[0]), esc(s.name[1]))}</b><small>${t(esc(s.sub[0]), esc(s.sub[1]))}</small></span>
        <span class="run__way"><span>${t(name[0], name[1])}</span><small>${span(top)}</small></span>
        <span class="run__out"><b>${veil(name[2])}</b></span>
        <svg class="run__arr" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5"/></svg>
      </button>
      ${on ? `<div class="run__body"><dl>${s.props.map((p) => `<div><dt>${t(F.props[p[0]][0], F.props[p[0]][1])}<small>${span(p)}</small></dt><dd>${veil(F.props[p[0]][2])}</dd></div>`).join("")}</dl>
        <div class="run__foot"><p>${t(`来源：${s.kind === "il" ? "Venkatraman 等 2019" : "Faraji 等 2026"}，公开数据集。编号 ${s.id}。`, `Source: ${s.kind === "il" ? "Venkatraman et al. 2019" : "Faraji et al. 2026"}, open dataset. ID ${s.id}.`)}</p>
          <button type="button" class="btn btn--solid btn--sm" data-ask-fluid="${s.id}">${t("联系我们查看数值", "Contact us for the values")}<span class="arr">→</span></button></div></div>` : ""}
    </li>`;
  }
  function listFluids() {
    $("[data-ftotal]").innerHTML = t(`${num(hits.length)} 个体系`, `${num(hits.length)} ${hits.length === 1 ? "system" : "systems"}`);
    $("[data-flist]").innerHTML = hits.slice(0, fluid.shown).map(fluidRow).join("") || `<li class="run-none"><p>${t("没有同时符合这些条件的体系。", "No system meets all of these conditions.")}</p><button type="button" class="chip" data-freset>${t("清除筛选", "Clear filters")}</button></li>`;
    const left = hits.length - fluid.shown;
    $("[data-fmore]").innerHTML = (left > 0 ? `<button type="button" class="btn btn--quiet" data-fnext>${t(`再看 ${Math.min(PAGE, left)} 个`, `Show ${Math.min(PAGE, left)} more`)}</button>` : "") +
      (hits.length ? `<button type="button" class="btn btn--solid" data-ask-fluids>${t("联系我们获取完整数据", "Contact us for the full data")}<span class="arr">→</span></button>` : "");
  }

  /* ---------- pyrolysis-oil estimate ---------- */
  const TEMPS = Array.from({ length: 13 }, (_, i) => 250 + i * 50);
  const oil = { mix: [0, 100, 0, 0, 0, 0], temp: 500, cat: 0, reactor: 0 };
  const PRESET = [["HDPE", [100, 0, 0, 0, 0, 0], 500, 0, 1], ["LDPE", [0, 100, 0, 0, 0, 0], 500, 0, 0], ["PP", [0, 0, 100, 0, 0, 0], 500, 0, 0], ["PS", [0, 0, 0, 100, 0, 0], 450, 0, 0], ["mix", [31.25, 31.25, 7.29, 13.54, 11.46, 5.21], 700, 0, 1]];
  // "similar" = same reactor and catalytic state, within 50 °C and 15 points of the composition
  function similar(at) {
    return D.oil.obs.filter((o) => o[7] === oil.cat && o[8] === oil.reactor && Math.abs(o[6] - at) <= 50 && oil.mix.reduce((s, v, i) => s + Math.abs(v - o[i]), 0) / 2 <= 15);
  }
  function drawOil() {
    $("[data-oil-body]").innerHTML = `<div class="est">
      <form class="est__form" novalidate>
        <div class="est__row"><h3>${t("原料配比", "Feed mix")} <small>wt%</small></h3><span data-sum aria-live="polite"></span></div>
        <div class="chips" role="group">${PRESET.map((p, i) => `<button type="button" class="chip" data-preset="${i}">${p[0] === "mix" ? t("混合料示例", "Mixed example") : p[0]}</button>`).join("")}</div>
        <div class="est__mix">${D.oil.feeds.map((f, i) => `<label class="fld"><span class="fld__k">${f}</span><input type="number" inputmode="decimal" min="0" max="100" step="any" data-mix="${i}"></label>`).join("")}</div>
        <h3>${t("反应条件", "Conditions")}</h3>
        <div class="est__cond">
          <label class="fld"><span class="fld__k">${t("温度 °C", "Temperature °C")}</span><input type="number" inputmode="numeric" min="250" max="850" step="10" data-temp></label>
          <label class="fld"><span class="fld__k">${t("催化剂", "Catalyst")}</span><select data-cat><option value="0"></option><option value="1"></option></select></label>
          <label class="fld est__wide"><span class="fld__k">${t("反应器", "Reactor")}</span><select data-reactor>${REACTOR.map((r, i) => `<option value="${i}"></option>`).join("")}</select></label>
        </div>
        <p class="est__err" data-err role="alert"></p>
      </form>
      <div class="est__out" data-est></div>
    </div>`;
    fillOil();
    labels();
    estimate();
  }
  function fillOil() {
    view.querySelectorAll("[data-mix]").forEach((el, i) => (el.value = oil.mix[i] || "")); // a feedstock that is not in the mix stays blank
    $("[data-temp]").value = oil.temp; $("[data-cat]").value = oil.cat; $("[data-reactor]").value = oil.reactor;
  }
  function readOil() {
    const mix = [...view.querySelectorAll("[data-mix]")].map((el) => (el.value === "" ? 0 : Number(el.value)));
    const sum = mix.reduce((a, b) => a + b, 0), at = $("[data-temp]").value === "" ? NaN : Number($("[data-temp]").value);
    const badMix = mix.some((v) => !(v >= 0 && v <= 100)) || Math.abs(sum - 100) > 0.05, badTemp = !(at >= 250 && at <= 850);
    $("[data-sum]").innerHTML = t(`合计 ${+sum.toFixed(2)}%`, `Total ${+sum.toFixed(2)}%`);
    $("[data-sum]").classList.toggle("is-err", badMix);
    $("[data-temp]").setAttribute("aria-invalid", String(badTemp));
    $("[data-err]").innerHTML = badMix ? t("六种原料的合计需要等于 100%。", "The six feedstocks need to add up to 100%.") : badTemp ? t("温度请填 250 到 850 °C 之间。", "Enter a temperature between 250 and 850 °C.") : "";
    oil.mix = mix; oil.temp = at; oil.cat = Number($("[data-cat]").value); oil.reactor = Number($("[data-reactor]").value);
    return !(badMix || badTemp);
  }
  function estimate() {
    const ok = readOil(), out = $("[data-est]");
    view.querySelectorAll("[data-preset]").forEach((b, i) => { const p = PRESET[i]; b.setAttribute("aria-pressed", String(p[1].every((v, j) => v === oil.mix[j]) && p[2] === oil.temp && p[3] === oil.cat && p[4] === oil.reactor)); });
    const near = ok ? similar(oil.temp) : [], studies = new Set(near.map((o) => o[9])).size;
    const open = ok ? TEMPS.map((x) => similar(x).length) : TEMPS.map(() => 0);
    const nearest = TEMPS.filter((x, i) => open[i]).sort((a, b) => Math.abs(a - oil.temp) - Math.abs(b - oil.temp))[0];
    const line = !ok ? t("补全左侧条件后，这里会显示可用的实验依据。", "Complete the conditions to see which published runs support them.")
      : near.length ? t(`附近有 <b>${near.length} 组</b>相近的公开实验，来自 ${studies} 项研究。`, `<b>${near.length}</b> similar published ${near.length === 1 ? "run" : "runs"} nearby, from ${studies} ${studies === 1 ? "study" : "studies"}.`)
      : nearest ? t(`${oil.temp} °C 附近没有相近的公开实验，不给出估计。`, `No similar published runs near ${oil.temp} °C, so no estimate is given.`)
      : t("这组配比和反应器没有相近的公开实验，不给出估计。可以换一种反应器或配比。", "No similar published runs for this mix and reactor, so no estimate is given. Try another reactor or mix.");
    out.innerHTML = `<h3>${t("油收率估计", "Estimated oil yield")}</h3>
      <p class="est__num">${near.length ? veil("wt%") : `<span class="est__dash">—</span><small>wt%</small>`}</p>
      <p class="est__line" aria-live="polite">${line}</p>
      <div class="scan" role="group" data-scan>${TEMPS.map((x, i) => `<button type="button" data-at="${x}" aria-pressed="${x === oil.temp}" ${open[i] ? "" : "disabled"}><i></i><span>${x}</span><span class="sr">°C, ${open[i] ? t(`${open[i]} 组相近实验`, `${open[i]} similar runs`) : t("没有相近实验", "no similar runs")}</span></button>`).join("")}</div>
      <p class="est__note">${t("温度 °C，亮起的温度附近有公开实验。", "Temperature °C. Lit bars have published runs nearby.")}</p>
      ${near.length ? `<button type="button" class="btn btn--solid" data-ask-oil>${t("联系我们获取估计值", "Contact us for the estimate")}<span class="arr">→</span></button>`
        : ok && nearest ? `<button type="button" class="btn btn--line" data-at="${nearest}">${t(`改用 ${nearest} °C`, `Use ${nearest} °C instead`)}</button>` : ""}
      <p class="est__note">${t(`探索性模型，跨文献平均误差约 ${D.oil.mae} 个百分点，不区分具体催化剂。`, `Exploratory model. Mean error across studies is about ${D.oil.mae} percentage points, and it does not tell catalysts apart.`)}</p>`;
  }

  /* ---------- sources ---------- */
  function drawSources() {
    const by = [0, 1, 2].map((k) => D.rows.filter((r) => D.sources[r[10]][3] === k).length);
    const what = [t("数值取自论文正文、表格或补充材料。", "Values taken from the paper's text, tables or supplement."), t("数值转录自综述或汇总表，未逐篇回查原文。", "Values transcribed from reviews or compilations, not re-checked against each original."), t("数值取自公开专利的实施例。", "Values taken from the examples in a published patent.")];
    const seen = new Set();
    const items = D.sources.filter((s) => !seen.has(s[2]) && seen.add(s[2]));
    $("[data-source-body]").innerHTML = `
      <p class="lead plat-sub" lang="zh-CN">${num(D.rows.length)} 条反应记录来自公开论文和专利，每条都标注出处。物性数据来自两个公开数据集。目前都不包含新碳纪元的自有实验数据。</p>
      <p class="lead plat-sub" lang="en">The ${num(D.rows.length)} reaction records come from published papers and patents, each with its source. The property data comes from two open datasets. Neither currently includes InnoHelix's own experimental data.</p>
      <dl class="kinds">${KIND.map((k, i) => `<div><dt>${t(...k)}</dt><dd><b>${num(by[i])}</b> ${t("条", "records")}</dd><dd>${what[i]}</dd></div>`).join("")}
        <div><dt>${t("公开数据集", "Open datasets")}</dt>${F ? `<dd><b>${num(systems.reduce((n, s) => n + s.points, 0))}</b> ${t("个物性数据点", "property data points")}</dd>` : ""}<dd>${t("离子液体", "Ionic liquids")} <a href="https://doi.org/10.5281/zenodo.3251643" target="_blank" rel="noopener">${t("Venkatraman 等 2019", "Venkatraman et al. 2019")}</a>${t("，", ", ")}${t("低共熔溶剂", "deep eutectics")} <a href="https://doi.org/10.5281/zenodo.20783451" target="_blank" rel="noopener">${t("Faraji 等 2026", "Faraji et al. 2026")}</a>${t("。按", ". Used under")} <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>${t(" 使用，经过筛选和单位整理。", ", filtered and with units standardised.")}</dd></div></dl>
      <details class="refs"><summary>${t(`查看 ${items.length} 个反应记录来源`, `See all ${items.length} reaction sources`)}</summary>
        <ul>${items.map((s) => `<li><a href="${esc(s[2])}" target="_blank" rel="noopener">${t(esc(s[0].replace("（转引）", "")), esc(s[1] || s[0]))}</a></li>`).join("")}</ul></details>`;
  }

  /* ---------- text inside attributes and options follows the language switch ---------- */
  function labels() {
    const en = isEn(), L = (zh, e) => (en ? e : zh);
    const q = $("[data-q]");
    if (q) {
      q.placeholder = L("搜索原料、催化剂或文献", "Feedstock, catalyst or source");
      $("[data-feeds]").setAttribute("aria-label", L("塑料原料", "Plastic feedstock"));
      const more = $("[data-feed-more]");
      more.setAttribute("aria-label", L("更多原料", "More feedstocks"));
      [...more.options].forEach((o) => (o.textContent = o.value ? word(D.feeds.find((f) => f[0] === o.value)) : L("更多原料", "More")));
    }
    if ($("[data-fq]")) {
      $("[data-fq]").placeholder = L("如 BMIM、氯化胆碱", "e.g. BMIM, choline chloride");
      const cls = $("[data-fclass]");
      cls.setAttribute("aria-label", L("阳离子类别", "Cation class"));
      [...cls.options].forEach((o, i) => (o.textContent = i ? L(...F.classes[i - 1]) : L("阳离子类别", "Cation class")));
      $("[data-fkinds]").setAttribute("aria-label", L("体系类型", "System type"));
    }
    view.querySelectorAll("[data-mix]").forEach((el) => (el.placeholder = L("不含", "None")));
    const cat = $("[data-cat]");
    if (cat) {
      cat.options[0].textContent = L("无催化剂", "No catalyst"); cat.options[1].textContent = L("有催化剂", "With catalyst");
      [...$("[data-reactor]").options].forEach((o, i) => (o.textContent = L(...REACTOR[i])));
    }
  }

  /* ---------- requests: hand the visitor's selection to the contact form ---------- */
  const ask = (message) => dispatchEvent(new CustomEvent("site:enquire", { detail: { area: "platform-data", message } }));
  function askRun(id) {
    const r = D.rows.find((x) => x[0] === id), at = r[7] == null ? "" : `${r[7]} °C`;
    const feeds = feedText(r).map(word).join(" / "), cat = word(D.catalysts[r[3]]), prod = word(D.products[r[4]]), route = word(D.routes[r[2]]);
    ask(isEn() ? `I'd like the full data for platform record ${id}:\n${feeds} → ${prod}\n${[cat, route, at].filter(Boolean).join(", ")}\n\nWhat I need it for: `
      : `想查看平台记录 ${id} 的完整数据：\n${feeds} → ${prod}\n${[cat, route, at].filter(Boolean).join("，")}\n\n我的用途：`);
  }
  function askSet() {
    const k = isEn() ? 1 : 0, bits = [state.feed && word(D.feeds.find((f) => f[0] === state.feed)), state.target && TARGET[state.target][k], state.family && FAMILY[state.family][k], state.q.trim()].filter(Boolean);
    const what = bits.join(isEn() ? ", " : "，") || (isEn() ? "all records" : "全部记录");
    ask(isEn() ? `I'd like the full data for these platform records:\n${what} (${num(found.length)} records)\n\nWhat I need it for: ` : `想获取平台上这组记录的完整数据：\n${what}（${num(found.length)} 条）\n\n我的用途：`);
  }
  function askFluid(id) {
    const s = systems.find((x) => x.id === id), k = isEn() ? 1 : 0, props = s.props.map((p) => F.props[p[0]][k]).join(k ? ", " : "、");
    ask(k ? `I'd like the property data for ${s.name[1]} (${s.sub[1]}, ID ${id}):\n${props}\n\nWhat I need it for: ` : `想查看 ${s.name[0]}（${s.sub[0]}，编号 ${id}）的物性数据：\n${props}\n\n我的用途：`);
  }
  function askFluids() {
    const k = isEn() ? 1 : 0, bits = [fluid.cls >= 0 ? F.classes[fluid.cls][k] : NATURE[fluid.kind || "il"][k] + (fluid.kind ? "" : k ? " and deep eutectics" : "与低共熔溶剂"), fluid.prop >= 0 && F.props[fluid.prop][k], fluid.q.trim()].filter(Boolean).join(k ? ", " : "，");
    ask(k ? `I'd like the full property data for:\n${bits} (${num(hits.length)} systems)\n\nWhat I need it for: ` : `想获取这组体系的完整物性数据：\n${bits}（${num(hits.length)} 个体系）\n\n我的用途：`);
  }
  function askOil() {
    const k = isEn() ? 1 : 0, mix = oil.mix.map((v, i) => v && `${D.oil.feeds[i]} ${v}%`).filter(Boolean).join(" / ");
    const cond = [`${oil.temp} °C`, [["无催化剂", "no catalyst"], ["有催化剂", "with catalyst"]][oil.cat][k], REACTOR[oil.reactor][k]].join(k ? ", " : "，");
    ask(k ? `I'd like the estimated pyrolysis-oil yield for:\n${mix}\n${cond}\n\nWhat I need it for: ` : `想获取这组条件的裂解油收率估计：\n${mix}\n${cond}\n\n我的用途：`);
  }

  /* ---------- events ---------- */
  view.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || !D) return;
    const d = b.dataset;
    const refocus = (s) => { const el = $(s); if (el) el.focus({ preventScroll: true }); };
    if ("feed" in d) return change({ feed: d.feed });
    if ("cell" in d) { const [target, family] = d.cell.split("|"); change({ target, family }); return refocus(`[data-cell="${d.cell}"]`); }
    if ("reset" in d) { $("[data-q]").value = ""; change({ feed: "", target: "", family: "", q: "" }); return refocus("[data-q]"); }
    if ("drop" in d) { if (d.drop === "q") $("[data-q]").value = ""; change({ [d.drop]: "" }); return refocus("[data-q]"); }
    if ("run" in d) { state.open = state.open === d.run ? "" : d.run; list(); return refocus(`[data-run="${d.run}"]`); }
    if ("next" in d) { const first = found[state.shown][0]; state.shown += PAGE; list(); return refocus(`[data-run="${first}"]`); }
    if ("preset" in d) { const p = PRESET[+d.preset]; Object.assign(oil, { mix: [...p[1]], temp: p[2], cat: p[3], reactor: p[4] }); fillOil(); return estimate(); }
    if ("at" in d) { $("[data-temp]").value = d.at; estimate(); return refocus(`[data-scan] [data-at="${d.at}"]`); }
    if ("askRun" in d) return askRun(d.askRun);
    if ("askSet" in d) return askSet();
    if ("askOil" in d) return askOil();
    if ("askFluid" in d) return askFluid(d.askFluid);
    if ("askFluids" in d) return askFluids();
    if ("fkind" in d) return changeFluid({ kind: d.fkind, cls: d.fkind === "des" ? -1 : fluid.cls });
    if ("fprop" in d) { const i = Number(d.fprop); changeFluid({ prop: fluid.prop === i ? -1 : i }); return refocus(`[data-fprop="${i}"]`); }
    if ("fopen" in d) { fluid.open = fluid.open === d.fopen ? "" : d.fopen; listFluids(); return refocus(`[data-fopen="${d.fopen}"]`); }
    if ("fnext" in d) { const first = hits[fluid.shown].id; fluid.shown += PAGE; listFluids(); return refocus(`[data-fopen="${first}"]`); }
    if ("freset" in d) { $("[data-fq]").value = ""; changeFluid({ kind: "", prop: -1, cls: -1, q: "" }); return refocus("[data-fq]"); }
    if ("jump" in d) return document.getElementById(d.jump).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    if ("retry" in d) return d.retry === "fluids" ? loadFluids() : load();
  });
  view.addEventListener("input", (e) => { if (e.target.matches("[data-mix], [data-temp]")) estimate(); });
  view.addEventListener("change", (e) => { if (e.target.matches("[data-cat], [data-reactor]")) estimate(); });
  view.addEventListener("submit", (e) => e.preventDefault());

  /* ---------- load on first visit ---------- */
  let asked = false;
  function load() {
    asked = true;
    fetchScript(DATA_URL, "[data-screen-body]", "main", () => {
      D = window.PLATFORM_DATA;
      restore();
      drawScreen(); drawOil(); drawSources(); loadFluids();
      narrow.addEventListener("change", () => ($("[data-matrix]").innerHTML = matrix()));
      new MutationObserver(labels).observe(root, { attributes: true, attributeFilter: ["data-lang"] });
      dispatchEvent(new Event("resize"));
    });
  }
  function loadFluids() {
    fetchScript(FLUID_URL, "[data-fluid-body]", "fluids", () => {
      F = window.PLATFORM_FLUIDS;
      buildSystems();
      drawFluids(); drawSources();
      $("[data-matrix]").innerHTML = matrix();
      dispatchEvent(new Event("resize"));
    });
  }
  function fetchScript(url, box, retry, done) {
    const s = document.createElement("script");
    s.src = url;
    s.onload = done;
    s.onerror = () => {
      s.remove();
      D = D || {}; // lets the retry button through the click handler
      $(box).innerHTML = `<p class="body plat-wait">${t("数据没有载入成功。", "The data didn't load.")}</p><button type="button" class="btn btn--solid" data-retry="${retry}">${t("重新载入", "Try again")}</button>`;
    };
    document.body.appendChild(s);
  }
  const enter = () => { if (!view.hidden && !asked) load(); };
  new MutationObserver(enter).observe(view, { attributes: true, attributeFilter: ["hidden"] });
  enter();
})();
