/* app.js - ინტერფეისი: ფორმა -> პროფილი -> რეკომენდაცია -> ბარათები + ახსნა + წონების ლაბორატორია */
(function () {
  "use strict";
  const R = window.Recommender;
  const DATA = window.COURSES_DATA;
  const V = DATA.vocab;
  const COURSES = DATA.courses;
  const $ = (s) => document.querySelector(s);

  const EXAMPLE = { grade: 7, level: 2, topics: ["eq", "alg"], formats: ["video", "test"], goal: "reinforce" };
  const state = { profile: { ...EXAMPLE }, weights: { ...R.DEFAULT_WEIGHTS }, filters: { lang: "", minRating: 0, k: 10, q: "" } };
  const COLORS = { topic: "var(--c-topic)", level: "var(--c-level)", grade: "var(--c-grade)", format: "var(--c-format)", goal: "var(--c-goal)", rating: "var(--c-rating)" };
  const KEYS = Object.keys(COLORS);

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const k in attrs || {}) {
      if (k === "class") el.className = attrs[k];
      else if (k === "text") el.textContent = attrs[k];
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== false && attrs[k] != null) el.setAttribute(k, attrs[k]);
    }
    for (const kid of kids.flat()) if (kid != null) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  }
  const safe = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* წვდომა შეზღუდულია */ } },
  };

  // ---------- ფორმის აგება ----------
  function option(type, name, value, label, checked) {
    const id = `${name}-${value}`;
    const input = h("input", { type, name, value: String(value), id, checked: checked ? "" : false });
    return h("label", { class: "opt", for: id }, input, h("span", { text: label }));
  }
  function buildForm() {
    const g = $("#grade-group");
    for (let i = 1; i <= 12; i++) g.append(option("radio", "grade", i, String(i)));
    const lv = $("#level-group");
    for (const k in V.levels) lv.append(option("radio", "level", k, V.levels[k]));
    for (const k in V.topics) $("#topic-group").append(option("checkbox", "topic", k, V.topics[k]));
    for (const k in V.formats) $("#format-group").append(option("checkbox", "format", k, V.formats[k]));
    for (const k in V.goals) $("#goal-group").append(option("radio", "goal", k, V.goals[k]));
  }
  function writeForm(p) {
    document.querySelectorAll('input[name="grade"]').forEach((i) => (i.checked = Number(i.value) === p.grade));
    document.querySelectorAll('input[name="level"]').forEach((i) => (i.checked = Number(i.value) === p.level));
    document.querySelectorAll('input[name="topic"]').forEach((i) => (i.checked = p.topics.includes(i.value)));
    document.querySelectorAll('input[name="format"]').forEach((i) => (i.checked = p.formats.includes(i.value)));
    document.querySelectorAll('input[name="goal"]').forEach((i) => (i.checked = p.goal === i.value));
  }
  function readForm() {
    const val = (n) => (document.querySelector(`input[name="${n}"]:checked`) || {}).value;
    const all = (n) => Array.from(document.querySelectorAll(`input[name="${n}"]:checked`)).map((i) => i.value);
    return { grade: val("grade"), level: val("level"), topics: all("topic"), formats: all("format"), goal: val("goal") || null };
  }

  // ---------- ლეგენდა ----------
  function buildLegend() {
    const L = $("#legend");
    L.replaceChildren(...KEYS.map((k) => h("span", {}, h("i", { style: `background:${COLORS[k]}` }), R.COMPONENT_LABELS[k])));
  }

  // ---------- რენდერი ----------
  function matchesFilters(c) {
    const f = state.filters;
    if (f.lang && c.language !== f.lang) return false;
    if (c.rating < f.minRating) return false;
    if (f.q && !c.title.toLowerCase().includes(f.q.toLowerCase())) return false;
    return true;
  }
  const gradeText = (c) => (c.grade_min === c.grade_max ? `${c.grade_min} კლ.` : `${c.grade_min}-${c.grade_max} კლ.`);
  const pct = (x) => Math.round(x * 100);

  function render() {
    let profile;
    try { profile = R.buildProfile(state.profile); } catch (e) {
      $("#cards").replaceChildren(); $("#res-meta").textContent = "";
      const em = $("#empty"); em.hidden = false; em.textContent = "აირჩიეთ კლასი და დონე, რომ რეკომენდაციები გამოჩნდეს."; return;
    }
    const out = R.recommend(profile, COURSES, { weights: state.weights, k: state.filters.k, vocab: V, extraFilter: matchesFilters });
    $("#res-meta").textContent = `ბაზაში ${out.total} კურსია; კლასის ფილტრის შემდეგ დარჩა ${R.filterByGrade(profile, COURSES).length}, ფილტრებით ${out.candidates}. ნაჩვენებია ${out.results.length}.`;
    const list = $("#cards"); const em = $("#empty");
    if (!out.results.length) {
      list.replaceChildren(); em.hidden = false;
      em.textContent = "ამ პირობებით კურსი ვერ მოიძებნა. სცადეთ ენის ან შეფასების ფილტრის მოხსნა.";
      return;
    }
    em.hidden = true;
    list.replaceChildren(...out.results.map((r, i) => card(r, i + 1)));
  }

  function stackBar(r) {
    const bar = h("div", { class: "stack", role: "img", "aria-label": "ქულის დაშლა კომპონენტებად" });
    for (const k of KEYS) if (r.contributions[k] > 0) bar.append(h("i", { style: `width:${(r.contributions[k] * 100).toFixed(2)}%;background:${COLORS[k]}`, title: `${R.COMPONENT_LABELS[k]}: ${pct(r.contributions[k])}%` }));
    return bar;
  }
  function card(r, rank) {
    const c = r.course;
    const badges = [gradeText(c), V.levels[c.level], c.format.map((f) => V.formats[f]).join(", "), c.language === "ka" ? "ქართული" : "English", `★ ${c.rating.toFixed(1)}`]
      .map((t) => h("span", { class: "badge", text: t }));
    if (c.kind === "demo") badges.push(h("span", { class: "badge demo", text: "ნიმუში", title: "ნიმუშის ჩანაწერი, რეალური რესურსით ჩასანაცვლებელი" }));
    const acts = [h("button", { type: "button", text: "ქულის დეტალები", onclick: () => openDetail(r) })];
    if (c.url) acts.push(h("a", { href: c.url, target: "_blank", rel: "noopener", text: "კურსის გახსნა ↗" }));
    return h("li", { class: "card" },
      h("div", { class: "rank", text: String(rank) }),
      h("div", {}, h("h3", { text: c.title }), h("div", { class: "badges" }, badges)),
      h("div", { class: "score" }, h("b", { text: pct(r.score) + "%" }), h("small", { text: "შესაბამისობა" })),
      stackBar(r),
      h("p", { class: "why", text: r.explanation }),
      h("div", { class: "acts" }, acts));
  }

  function openDetail(r) {
    const c = r.course; const dlg = $("#detail");
    const wsum = KEYS.reduce((s, k) => s + (r.components[k] !== null && state.weights[k] > 0 ? state.weights[k] : 0), 0);
    const rows = KEYS.map((k) => {
      const v = r.components[k]; const w = v !== null && state.weights[k] > 0 && wsum ? state.weights[k] / wsum : 0;
      return h("tr", {}, h("td", {}, h("span", { class: "dot", style: `display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;background:${COLORS[k]}` }), R.COMPONENT_LABELS[k]),
        h("td", { text: v === null ? "—" : v.toFixed(2) }), h("td", { text: pct(w) + "%" }), h("td", { text: r.contributions[k].toFixed(3) }));
    });
    const dl = [["პროვაიდერი", c.provider], ["კლასები", gradeText(c)], ["დონე", V.levels[c.level]], ["თემები", c.topics.map((t) => V.topics[t]).join(", ")],
      ["ფორმატი", c.format.map((f) => V.formats[f]).join(", ")], ["მიზანი", c.goal.map((g) => V.goals[g]).join(", ")], ["ენა", c.language === "ka" ? "ქართული" : "English"],
      ["შეფასება", c.rating.toFixed(1) + " / 5 (საწყისი)"], ["წყარო", c.source]];
    const dlEl = h("dl", { class: "dl" }); dl.forEach(([a, b]) => dlEl.append(h("dt", { text: a }), h("dd", { text: b })));
    if (c.url) { dlEl.append(h("dt", { text: "ბმული" }), h("dd", {}, h("a", { href: c.url, target: "_blank", rel: "noopener", text: c.url }))); }
    dlg.replaceChildren(h("div", { class: "dlg" },
      h("h3", { text: c.title }), dlEl,
      h("div", { class: "tw" }, h("table", {}, h("thead", {}, h("tr", {}, ["კომპონენტი", "მნიშვნელობა", "წონა", "წვლილი"].map((t) => h("th", { text: t })))), h("tbody", {}, rows),
        h("tfoot", {}, h("tr", {}, h("th", { text: "ჯამი S" }), h("th", {}), h("th", {}), h("th", { text: r.score.toFixed(3) }))))),
      h("p", { class: "note", text: "„—“ ნიშნავს, რომ მომხმარებელმა პარამეტრი არ მიუთითა; ასეთი კომპონენტი ქულაში არ მონაწილეობს და დარჩენილი წონები ნორმირდება." }),
      h("button", { class: "btn", type: "button", text: "დახურვა", onclick: () => dlg.close() })));
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
  }

  // ---------- წონების ლაბორატორია ----------
  function buildSliders() {
    const box = $("#sliders"); box.replaceChildren();
    for (const k of KEYS) {
      const out = h("output", { id: `wv-${k}`, text: "" });
      const input = h("input", { type: "range", min: "0", max: "100", step: "5", id: `w-${k}`, value: String(Math.round(state.weights[k] * 100)),
        oninput: (e) => { state.weights[k] = Number(e.target.value) / 100; syncSliderText(); render(); } });
      box.append(h("div", { class: "sl" }, h("label", { for: `w-${k}` }, h("span", {}, h("span", { class: "dot", style: `background:${COLORS[k]}` }), R.COMPONENT_LABELS[k]), out), input));
    }
    syncSliderText();
  }
  function syncSliderText() {
    const sum = KEYS.reduce((s, k) => s + state.weights[k], 0);
    for (const k of KEYS) {
      $(`#wv-${k}`).textContent = sum ? `${pct(state.weights[k] / sum)}%` : "0%";
      $(`#w-${k}`).value = String(Math.round(state.weights[k] * 100));
    }
    $("#w-note").textContent = sum ? "წონები ავტომატურად ნორმირდება ისე, რომ ჯამი 100% იყოს." : "ყველა წონა ნულია: ქულები ვერ დაითვლება, აირჩიეთ ერთი მაინც.";
  }
  function setPreset(name) {
    state.weights = name === "equal" ? Object.fromEntries(KEYS.map((k) => [k, 1 / 6])) : { ...R.WEIGHT_PRESETS[name] };
    syncSliderText(); render();
  }

  // ---------- ინიციალიზაცია ----------
  function init() {
    buildForm(); buildLegend(); buildSliders();
    const saved = safe.get("mcr-profile");
    if (saved) { try { const p = JSON.parse(saved); if (p && p.grade) state.profile = p; } catch (e) { /* უგულებელყოფა */ } }
    writeForm(state.profile);

    $("#profile").addEventListener("change", () => {
      const f = readForm();
      state.profile = { grade: f.grade ? Number(f.grade) : null, level: f.level ? Number(f.level) : null, topics: f.topics, formats: f.formats, goal: f.goal };
      safe.set("mcr-profile", JSON.stringify(state.profile)); render();
    });
    $("#reset").addEventListener("click", () => { state.profile = { grade: null, level: null, topics: [], formats: [], goal: null }; writeForm({ grade: 0, level: 0, topics: [], formats: [], goal: null }); safe.set("mcr-profile", JSON.stringify(state.profile)); render(); });
    $("#f-lang").addEventListener("change", (e) => { state.filters.lang = e.target.value; render(); });
    $("#f-rating").addEventListener("change", (e) => { state.filters.minRating = Number(e.target.value); render(); });
    $("#f-k").addEventListener("change", (e) => { state.filters.k = Number(e.target.value); render(); });
    $("#f-q").addEventListener("input", (e) => { state.filters.q = e.target.value.trim(); render(); });
    document.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => setPreset(b.dataset.preset)));
    $("#theme-toggle").addEventListener("click", () => {
      const root = document.documentElement; const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
      root.dataset.theme = dark ? "light" : "dark";
    });
    $("#detail").addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
    render();
  }
  init();
})();
