// გაშვება: node tests/evaluate.js  -> results/evaluation.json + კონსოლის ცხრილი
// Precision@5 ითვლება მკაცრი (rule-based) რელევანტურობის კრიტერიუმით, რომელიც ალგორითმისგან დამოუკიდებლად,
// "მკაცრი AND" წესით არის განსაზღვრული. ეს ტექნიკური შემოწმებაა და არა მომხმარებელთა რეალური გამოკითხვა.
const fs = require("fs");
const R = require("../js/recommender.js");
const DATA = require("../data/courses.json");
const K = 5;

const PERSONAS = [
  { name: "P1  2 კლ., საბაზისო, რიცხვები, თამაში", grade: 2, level: 1, topics: ["num"], formats: ["game"], goal: "reinforce" },
  { name: "P2  4 კლ., საბაზისო, წილადები, ვიდეო", grade: 4, level: 1, topics: ["frac"], formats: ["video"], goal: "reinforce" },
  { name: "P3  5 კლ., საშუალო, ათწილადები+წილადები", grade: 5, level: 2, topics: ["dec", "frac"], formats: ["video", "practice"], goal: "reinforce" },
  { name: "P4  6 კლ., გაღრმავებული, ოლიმპიადური", grade: 6, level: 3, topics: ["olymp", "word"], formats: ["practice"], goal: "advance" },
  { name: "P5  7 კლ., საშუალო, განტოლებები+ალგებრა", grade: 7, level: 2, topics: ["eq", "alg"], formats: ["video", "test"], goal: "reinforce" },
  { name: "P6  8 კლ., საშუალო, გეომეტრია, გამოცდა", grade: 8, level: 2, topics: ["geo"], formats: ["video"], goal: "exam" },
  { name: "P7  8 კლ., გაღრმავებული, ფუნქციები", grade: 8, level: 3, topics: ["func"], formats: ["practice"], goal: "advance" },
  { name: "P8  9 კლ., საშუალო, განტოლებები, ტესტი", grade: 9, level: 2, topics: ["eq", "alg"], formats: ["test"], goal: "exam" },
  { name: "P9  10 კლ., გაღრმავებული, ტრიგონომეტრია", grade: 10, level: 3, topics: ["trig"], formats: ["video", "practice"], goal: "advance" },
  { name: "P10 11 კლ., გაღრმავებული, წარმოებული", grade: 11, level: 3, topics: ["calc"], formats: ["video"], goal: "advance" },
  { name: "P11 12 კლ., საშუალო, ეროვნული გამოცდები", grade: 12, level: 2, topics: ["alg", "func", "geo"], formats: ["test"], goal: "exam" },
  { name: "P12 3 კლ., საბაზისო, პრეფერენციების გარეშე", grade: 3, level: 1, topics: [], formats: [], goal: null },
];

// მკაცრი რელევანტურობა (AND): კლასი დიაპაზონშია, დონე ზუსტად ემთხვევა, თემა/მიზანი/ფორმატი - თუ არჩეულია, უნდა ემთხვეოდეს
function relevant(p, c) {
  return p.grade >= c.grade_min && p.grade <= c.grade_max && c.level === p.level &&
    (!p.topics.length || p.topics.some((t) => c.topics.includes(t))) &&
    (!p.goal || c.goal.includes(p.goal)) &&
    (!p.formats.length || p.formats.some((f) => c.format.includes(f)));
}
const hits = (p, list) => list.slice(0, K).filter((c) => relevant(p, c)).length;

// დეტერმინისტული PRNG (mulberry32)
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const byRating = (a, b) => b.rating - a.rating || a.id.localeCompare(b.id);
const methods = {
  "შემთხვევითი (საშუალო 500 გაშვებაზე)": (p) => { let s = 0; for (let i = 0; i < 500; i++) { const r = rng(i + 1); const a = DATA.courses.map((c) => [r(), c]).sort((x, y) => x[0] - y[0]).map((x) => x[1]); s += hits(p, a); } return s / 500; },
  "მხოლოდ რეიტინგი": (p) => hits(p, [...DATA.courses].sort(byRating)),
  "კლასის ფილტრი + რეიტინგი": (p) => hits(p, R.filterByGrade(p, DATA.courses).sort(byRating)),
  "ჩვენი სისტემა: საწყისი 5 კომპონენტი (დავ. 2)": (p) => hits(p, R.recommend(p, DATA.courses, { weights: R.WEIGHT_PRESETS.original5 }).results.map((x) => x.course)),
  "ჩვენი სისტემა: გაფართოებული 6 კომპონენტი": (p) => hits(p, R.recommend(p, DATA.courses, { weights: R.WEIGHT_PRESETS.extended6 }).results.map((x) => x.course)),
};

const out = { K, courses: DATA.courses.length, personas: [], methodMeans: {}, ablation: {} };
for (const p of PERSONAS) {
  const pr = R.buildProfile(p);
  const nRel = DATA.courses.filter((c) => relevant(pr, c)).length;
  const row = { persona: p.name, relevantInDb: nRel, candidates: R.filterByGrade(pr, DATA.courses).length, hits: {} };
  for (const m in methods) row.hits[m] = +methods[m](pr).toFixed(2);
  out.personas.push(row);
}
for (const m in methods) {
  const mean = out.personas.reduce((s, r) => s + r.hits[m], 0) / out.personas.length;
  out.methodMeans[m] = { "Precision@5": +(mean / K).toFixed(3) };
  // ნორმირებული: hits / min(K, #რელევანტური)
  const norm = out.personas.reduce((s, r) => s + (r.relevantInDb ? Math.min(1, r.hits[m] / Math.min(K, r.relevantInDb)) : 0), 0) / out.personas.filter((r) => r.relevantInDb).length;
  out.methodMeans[m]["ნორმირებული P@5"] = +norm.toFixed(3);
}
// აბლაცია: გაფართოებული მოდელიდან თითო კომპონენტის გამოთიშვა
const base = R.WEIGHT_PRESETS.extended6;
for (const k of Object.keys(base)) {
  const w = { ...base, [k]: 0 };
  let s = 0;
  for (const p of PERSONAS) { const pr = R.buildProfile(p); s += hits(pr, R.recommend(pr, DATA.courses, { weights: w }).results.map((x) => x.course)); }
  out.ablation[k] = +(s / PERSONAS.length / K).toFixed(3);
}
// წონების მგრძნობელობა: ტოპ-5 გადაფარვა საწყის პრესეტთან
const variants = {
  "ტოლი წონები (1/6)": Object.fromEntries(Object.keys(base).map((k) => [k, 1 / 6])),
  "თემა ×2 (0.45/0.15/0.15/0.10/0.05/0.10)": { topic: .45, level: .15, grade: .15, format: .10, goal: .05, rating: .10 },
  "რეიტინგი ×3 (0.20/0.15/0.15/0.10/0.10/0.30)": { topic: .20, level: .15, grade: .15, format: .10, goal: .10, rating: .30 },
};
out.sensitivity = {};
for (const v in variants) {
  let ov = 0, ph = 0;
  for (const p of PERSONAS) {
    const pr = R.buildProfile(p);
    const a = R.recommend(pr, DATA.courses, { weights: base, k: K }).results.map((x) => x.course.id);
    const b = R.recommend(pr, DATA.courses, { weights: variants[v], k: K }).results.map((x) => x.course.id);
    ov += a.filter((id) => b.includes(id)).length / K;
    ph += hits(pr, R.recommend(pr, DATA.courses, { weights: variants[v] }).results.map((x) => x.course));
  }
  out.sensitivity[v] = { "ტოპ-5 გადაფარვა საწყისთან": +(ov / PERSONAS.length).toFixed(3), "Precision@5": +(ph / PERSONAS.length / K).toFixed(3) };
}
// ჩვენებისთვის: ტიპური პერსონის ტოპ-5
const demo = PERSONAS[4]; const dpr = R.buildProfile(demo);
out.demoTop5 = R.recommend(dpr, DATA.courses, { k: 5, vocab: DATA.vocab }).results.map((x) => ({ title: x.course.title, score: +x.score.toFixed(3), explanation: x.explanation }));
// დროის გაზომვა
const t0 = process.hrtime.bigint(); for (let i = 0; i < 1000; i++) R.recommend(dpr, DATA.courses, { k: 10 }); 
out.msPerRecommendation = +(Number(process.hrtime.bigint() - t0) / 1e6 / 1000).toFixed(4);

fs.writeFileSync(__dirname + "/../results/evaluation.json", JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
