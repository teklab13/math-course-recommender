/**
 * recommender.js - მათემატიკის კურსების რეკომენდაციის ბირთვი.
 * შინაარსზე დაფუძნებული (content-based) ორეტაპიანი ალგორითმი:
 *   1) მკაცრი ფილტრი კლასის მიხედვით;
 *   2) შეწონილი ქულა S = Σ w_i * C_i  (T, L, G, F, O, R).
 * მოდული არ არის დამოკიდებული DOM-ზე, ამიტომ მუშაობს როგორც ბრაუზერში, ისე Node.js-ში (ტესტებისთვის).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Recommender = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /** წონები. original5 = წინა ეტაპზე (დავალება 2) შემოთავაზებული მოდელი. */
  const WEIGHT_PRESETS = {
    original5: { topic: 0.35, level: 0.25, grade: 0.20, format: 0.10, goal: 0.0, rating: 0.10 },
    extended6: { topic: 0.30, level: 0.20, grade: 0.20, format: 0.10, goal: 0.10, rating: 0.10 },
  };
  const DEFAULT_WEIGHTS = WEIGHT_PRESETS.extended6;
  const MAX_GRADE_GAP = 2; // მკაცრი ფილტრი: დიაპაზონამდე მანძილი > 2 -> გამოირიცხება

  const COMPONENT_LABELS = {
    topic: "თემა (T)", level: "დონე (L)", grade: "კლასი (G)",
    format: "ფორმატი (F)", goal: "მიზანი (O)", rating: "შეფასება (R)",
  };

  // ---------- პროფილის მოდული ----------
  /** ფორმის პასუხებიდან სტრუქტურირებული პროფილის აგება + ვალიდაცია. */
  function buildProfile(raw) {
    const grade = Number(raw && raw.grade);
    if (!Number.isInteger(grade) || grade < 1 || grade > 12) throw new Error("კლასი უნდა იყოს 1-12");
    const level = Number(raw.level);
    if (![1, 2, 3].includes(level)) throw new Error("დონე უნდა იყოს 1, 2 ან 3");
    const uniq = (a) => Array.from(new Set(Array.isArray(a) ? a : []));
    return {
      grade, level,
      topics: uniq(raw.topics),
      formats: uniq(raw.formats),
      goal: raw.goal || null,
    };
  }

  // ---------- ფილტრაციის მოდული ----------
  /** მანძილი მოსწავლის კლასიდან კურსის [grade_min, grade_max] დიაპაზონამდე (0 თუ დიაპაზონშია). */
  function gradeDistance(grade, course) {
    if (grade < course.grade_min) return course.grade_min - grade;
    if (grade > course.grade_max) return grade - course.grade_max;
    return 0;
  }
  function filterByGrade(profile, courses, maxGap = MAX_GRADE_GAP) {
    return courses.filter((c) => gradeDistance(profile.grade, c) <= maxGap);
  }

  // ---------- ქულების კომპონენტები (ყველა [0,1]) ----------
  /** T: ბინარული ვექტორების კოსინუსური მსგავსება = |A∩B| / sqrt(|A|·|B|). null თუ თემა არ არჩეულა. */
  function topicScore(userTopics, courseTopics) {
    if (!userTopics.length) return null;
    if (!courseTopics.length) return 0;
    const set = new Set(courseTopics);
    const inter = userTopics.filter((t) => set.has(t)).length;
    return inter / Math.sqrt(userTopics.length * courseTopics.length);
  }
  /** L = 1 − |lu − lc| / 2 */
  function levelScore(lu, lc) { return 1 - Math.abs(lu - lc) / 2; }
  /** G = 1 დიაპაზონში; სხვაგან max(0, 1 − d/3) */
  function gradeScore(d) { return d === 0 ? 1 : Math.max(0, 1 - d / 3); }
  /** F: არჩეული ფორმატებიდან კურსში არსებულთა წილი. null თუ პრეფერენცია არ არის. */
  function formatScore(userFormats, courseFormats) {
    if (!userFormats.length) return null;
    const set = new Set(courseFormats);
    return userFormats.filter((f) => set.has(f)).length / userFormats.length;
  }
  /** O: კურსი ემსახურება არჩეულ მიზანს (1/0). null თუ მიზანი არ არის არჩეული. */
  function goalScore(userGoal, courseGoals) {
    if (!userGoal) return null;
    return courseGoals.includes(userGoal) ? 1 : 0;
  }
  /** R = rating / 5 */
  function ratingScore(r) { return Math.min(1, Math.max(0, r / 5)); }

  // ---------- ქულების მოდული ----------
  /**
   * ნულოვანი წონის კომპონენტები და ის კომპონენტები, რომლებიც მომხმარებელმა არ მიუთითა (null),
   * გამოირიცხება, დარჩენილი წონები კი ისე ნორმირდება, რომ ჯამი 1 იყოს.
   */
  function scoreCourse(profile, course, weights = DEFAULT_WEIGHTS) {
    const d = gradeDistance(profile.grade, course);
    const comps = {
      topic: topicScore(profile.topics, course.topics),
      level: levelScore(profile.level, course.level),
      grade: gradeScore(d),
      format: formatScore(profile.formats, course.format),
      goal: goalScore(profile.goal, course.goal),
      rating: ratingScore(course.rating),
    };
    let wSum = 0;
    for (const k in comps) if (comps[k] !== null && weights[k] > 0) wSum += weights[k];
    const contributions = {};
    let score = 0;
    for (const k in comps) {
      const active = comps[k] !== null && weights[k] > 0 && wSum > 0;
      contributions[k] = active ? (weights[k] / wSum) * comps[k] : 0;
      score += contributions[k];
    }
    return { score, components: comps, contributions, distance: d };
  }

  // ---------- ახსნის მოდული ----------
  function explain(profile, course, scored, vocab) {
    const tl = (k) => (vocab && vocab.topics && vocab.topics[k]) || k;
    const parts = [];
    if (scored.distance === 0) parts.push(`შეესაბამება თქვენს კლასს (${profile.grade})`);
    else parts.push(`კლასის დიაპაზონს ${scored.distance} კლასით სცდება (${course.grade_min}-${course.grade_max})`);
    if (scored.components.level === 1) parts.push("დონე ემთხვევა");
    else if (scored.components.level === 0.5) parts.push("დონე ერთი საფეხურით განსხვავდება");
    const common = profile.topics.filter((t) => course.topics.includes(t));
    if (common.length) parts.push("ემთხვევა თემები: " + common.map(tl).join(", "));
    if (scored.components.goal === 1) parts.push("ემსახურება არჩეულ მიზანს");
    if (scored.components.format > 0 && profile.formats.length) {
      const fc = profile.formats.filter((f) => course.format.includes(f)).length;
      parts.push(`ფორმატი: ${fc}/${profile.formats.length} სასურველიდან`);
    }
    return parts.join(" · ");
  }

  /**
   * მთავარი ფუნქცია.
   * @param profile  buildProfile-ის შედეგი
   * @param courses  კურსების სია
   * @param opts     { weights, k, vocab, extraFilter(course)->bool }
   */
  function recommend(profile, courses, opts = {}) {
    const weights = opts.weights || DEFAULT_WEIGHTS;
    const candidates = filterByGrade(profile, courses).filter(opts.extraFilter || (() => true));
    const ranked = candidates
      .map((c) => {
        const s = scoreCourse(profile, c, weights);
        return { course: c, ...s, explanation: explain(profile, c, s, opts.vocab) };
      })
      .sort((a, b) => b.score - a.score || b.course.rating - a.course.rating || a.course.id.localeCompare(b.course.id));
    return { total: courses.length, candidates: candidates.length, results: opts.k ? ranked.slice(0, opts.k) : ranked };
  }

  return {
    WEIGHT_PRESETS, DEFAULT_WEIGHTS, MAX_GRADE_GAP, COMPONENT_LABELS,
    buildProfile, gradeDistance, filterByGrade,
    topicScore, levelScore, gradeScore, formatScore, goalScore, ratingScore,
    scoreCourse, explain, recommend,
  };
});
