const { chromium } = require("playwright");
const path = require("path");
const url = "file://" + path.resolve(__dirname, "../index.html");
const out = path.resolve(__dirname, "../docs/");
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const mk = async (opts) => { const c = await b.newContext({ deviceScaleFactor: 2, ...opts }); const p = await c.newPage(); p.on("console", (m) => m.type() === "error" && errs.push(m.text())); p.on("pageerror", (e) => errs.push(String(e))); await p.goto(url); await p.waitForTimeout(500); return p; };
  const pick = async (p, g, l, topics, formats, goal) => {
    await p.click("#reset");
    await p.click(`label[for="grade-${g}"]`); await p.click(`label[for="level-${l}"]`);
    for (const t of topics) await p.click(`label[for="topic-${t}"]`);
    for (const f of formats) await p.click(`label[for="format-${f}"]`);
    if (goal) await p.click(`label[for="goal-${goal}"]`);
  };
  // 1. ნაგულისხმევი მაგალითი (7 კლასი)
  let p = await mk({ viewport: { width: 1280, height: 900 } });
  await p.screenshot({ path: out + "/01_main_grade7.png", fullPage: true });
  // 2. დეტალების ფანჯარა
  await p.click(".card:first-child .acts button");
  await p.waitForTimeout(200);
  await p.screenshot({ path: out + "/02_detail.png" });
  await p.keyboard.press("Escape");
  // 3. 11 კლასი, წარმოებული
  await pick(p, 11, 3, ["calc"], ["video"], "advance");
  await p.screenshot({ path: out + "/03_grade11_calculus.png", fullPage: true });
  // 4. წონების ლაბორატორია
  await p.click("#lab summary"); await p.click('[data-preset="original5"]');
  await p.locator("#lab").scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
  await p.locator("#lab").screenshot({ path: out + "/04_weight_lab.png" });
  // 5. ცარიელი შედეგი
  await pick(p, 2, 1, ["calc"], [], null);
  await p.selectOption("#f-lang", "en"); await p.fill("#f-q", "ზზზ");
  await p.screenshot({ path: out + "/05_empty.png", clip: { x: 0, y: 0, width: 1280, height: 700 } });
  // 6. მობილური + მუქი
  const m = await mk({ viewport: { width: 390, height: 844 }, colorScheme: "dark" });
  await m.screenshot({ path: out + "/06_mobile_dark.png", fullPage: false });
  const sw = await m.evaluate(() => document.documentElement.scrollWidth); console.log("mobile scrollWidth", sw);
  console.log("errors:", JSON.stringify(errs));
  await b.close();
})();
