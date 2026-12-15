// გაშვება: node tests/test_recommender.js
const assert = require("assert");
const R = require("../js/recommender.js");
const DATA = require("../data/courses.json");
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("  ✓ " + name); }
  catch (e) { failed++; console.log("  ✗ " + name + "\n      " + e.message); }
}
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const C = (o) => Object.assign({ id: "x", grade_min: 5, grade_max: 6, level: 2, topics: ["frac"], format: ["video"], goal: ["reinforce"], rating: 4 }, o);

console.log("კომპონენტების ტესტები");
test("T: იდენტური თემები -> 1", () => close(R.topicScore(["frac", "geo"], ["frac", "geo"]), 1));
test("T: საერთო არ არის -> 0", () => close(R.topicScore(["frac"], ["geo"]), 0));
test("T: კოსინუსი {a,b} vs {a} = 1/√2", () => close(R.topicScore(["a", "b"], ["a"]), 1 / Math.SQRT2));
test("T: თემა არ არჩეულა -> null", () => assert.strictEqual(R.topicScore([], ["a"]), null));
test("L: ერთნაირი=1, ±1=0.5, ±2=0", () => { close(R.levelScore(2, 2), 1); close(R.levelScore(1, 2), .5); close(R.levelScore(1, 3), 0); });
test("G: დიაპაზონში=1, d=1 -> 2/3, d=2 -> 1/3, d=3 -> 0", () => { close(R.gradeScore(0), 1); close(R.gradeScore(1), 2 / 3); close(R.gradeScore(2), 1 / 3); close(R.gradeScore(3), 0); });
test("F: არჩეული ფორმატების წილი", () => { close(R.formatScore(["video", "test"], ["video"]), .5); assert.strictEqual(R.formatScore([], ["video"]), null); });
test("O: მიზანი ემთხვევა/არა/არ არის არჩეული", () => { assert.strictEqual(R.goalScore("exam", ["exam"]), 1); assert.strictEqual(R.goalScore("exam", ["advance"]), 0); assert.strictEqual(R.goalScore(null, ["exam"]), null); });
test("R: 4/5 = 0.8", () => close(R.ratingScore(4), .8));

console.log("პროფილისა და ფილტრის ტესტები");
test("buildProfile: არასწორი კლასი -> შეცდომა", () => { assert.throws(() => R.buildProfile({ grade: 0, level: 1 })); assert.throws(() => R.buildProfile({ grade: 13, level: 1 })); });
test("buildProfile: არასწორი დონე -> შეცდომა", () => assert.throws(() => R.buildProfile({ grade: 5, level: 4 })));
test("buildProfile: დუბლიკატი თემები იშლება", () => assert.deepStrictEqual(R.buildProfile({ grade: 5, level: 1, topics: ["a", "a", "b"] }).topics, ["a", "b"]));
test("ფილტრი: d=2 რჩება, d=3 გამოირიცხება", () => {
  const p = R.buildProfile({ grade: 5, level: 2 });
  const r = R.filterByGrade(p, [C({ id: "in", grade_min: 5, grade_max: 5 }), C({ id: "d2", grade_min: 7, grade_max: 8 }), C({ id: "d3", grade_min: 8, grade_max: 9 }), C({ id: "lo", grade_min: 1, grade_max: 2 })]);
  assert.deepStrictEqual(r.map((c) => c.id), ["in", "d2"]);
});

console.log("ქულებისა და დალაგების ტესტები");
test("იდეალური კურსი (rating = 5) -> ქულა = 1", () => {
  const p = R.buildProfile({ grade: 5, level: 2, topics: ["frac"], formats: ["video"], goal: "reinforce" });
  const s = R.scoreCourse(p, C({ rating: 5 }));
  close(s.score, 1);
});
test("ქულა ყოველთვის [0,1]-ში", () => {
  for (let g = 1; g <= 12; g++) for (let l = 1; l <= 3; l++) {
    const p = R.buildProfile({ grade: g, level: l, topics: ["frac", "geo"], formats: ["video", "game"], goal: "exam" });
    for (const c of DATA.courses) { const s = R.scoreCourse(p, c).score; assert.ok(s >= -1e-12 && s <= 1 + 1e-12, `${c.id}: ${s}`); }
  }
});
test("წონების ჯამი = 1 ორივე პრესეტში", () => { for (const k in R.WEIGHT_PRESETS) close(Object.values(R.WEIGHT_PRESETS[k]).reduce((a, b) => a + b, 0), 1); });
test("უკეთესი თემის დამთხვევა -> მაღალი ადგილი (სხვა თანაბარ პირობებში)", () => {
  const p = R.buildProfile({ grade: 5, level: 2, topics: ["frac"] });
  const { results } = R.recommend(p, [C({ id: "a", topics: ["geo"] }), C({ id: "b", topics: ["frac"] })]);
  assert.strictEqual(results[0].course.id, "b");
});
test("დაახლოებული დონე სჯობს შორეულს", () => {
  const p = R.buildProfile({ grade: 5, level: 1 });
  const { results } = R.recommend(p, [C({ id: "far", level: 3 }), C({ id: "near", level: 1 })]);
  assert.strictEqual(results[0].course.id, "near");
});
test("არჩეული პარამეტრების გარეშე წონები ნორმირდება (ქულა მაინც ≤ 1)", () => {
  const p = R.buildProfile({ grade: 5, level: 2 });
  const s = R.scoreCourse(p, C({ rating: 5 }));
  close(s.score, 1); close(Object.values(s.contributions).reduce((a, b) => a + b, 0), s.score);
});
test("ტოლი ქულისას ჯერ უფრო მაღალი რეიტინგი", () => {
  const p = R.buildProfile({ grade: 5, level: 2 });
  const { results } = R.recommend(p, [C({ id: "a", rating: 4 }), C({ id: "b", rating: 4.5 })], { weights: { topic: 0, level: 1, grade: 0, format: 0, goal: 0, rating: 0 } });
  assert.strictEqual(results[0].course.id, "b");
});
test("k ზღვარი მუშაობს და candidates ითვლება", () => {
  const p = R.buildProfile({ grade: 7, level: 2 });
  const out = R.recommend(p, DATA.courses, { k: 5 });
  assert.strictEqual(out.results.length, 5); assert.ok(out.candidates >= 5 && out.candidates < DATA.courses.length);
});
test("ახსნა შეიცავს დამთხვეულ თემას", () => {
  const p = R.buildProfile({ grade: 5, level: 2, topics: ["frac"] });
  const { results } = R.recommend(p, [C()], { vocab: DATA.vocab });
  assert.ok(results[0].explanation.includes("წილადები"), results[0].explanation);
});

console.log("მონაცემთა ბაზის ვალიდაცია");
test("ყველა ჩანაწერს აქვს სავალდებულო ველები და სწორი დიაპაზონები", () => {
  const ids = new Set();
  for (const c of DATA.courses) {
    assert.ok(!ids.has(c.id), "დუბლიკატი id " + c.id); ids.add(c.id);
    assert.ok(c.title && c.topics.length && c.format.length && c.goal.length, c.id);
    assert.ok(c.grade_min >= 1 && c.grade_max <= 12 && c.grade_min <= c.grade_max, c.id);
    assert.ok([1, 2, 3].includes(c.level) && c.rating >= 0 && c.rating <= 5, c.id);
    c.topics.forEach((t) => assert.ok(t in DATA.vocab.topics, c.id + " უცნობი თემა " + t));
    c.format.forEach((t) => assert.ok(t in DATA.vocab.formats, c.id + " უცნობი ფორმატი " + t));
    c.goal.forEach((t) => assert.ok(t in DATA.vocab.goals, c.id + " უცნობი მიზანი " + t));
  }
});
test("ყველა კლასს (1-12) აქვს მინიმუმ 5 კანდიდატი ფილტრის შემდეგ", () => {
  for (let g = 1; g <= 12; g++) { const n = R.filterByGrade({ grade: g }, DATA.courses).length; assert.ok(n >= 5, `კლასი ${g}: ${n}`); }
});

console.log(`\nგავიდა: ${passed}, ჩავარდა: ${failed}`);
process.exit(failed ? 1 : 0);
