/* Контрольные примеры для расчётов «Помощника врача УЗИ». Запуск: node --test tests/
   Проверяется сам index.html: формулы берутся из страницы, эталоны — из tests/sources.cjs. */
const { test } = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), path = require("path"), vm = require("vm");
const SRC = require("./sources.cjs");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const between = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); assert.ok(i > 0 && j > i, `в index.html не найден участок «${a}»`); return html.slice(i, j); };

const els = {}, el = id => els[id] || (els[id] = { id, value: "", checked: false, innerHTML: "", textContent: "" });
const set = o => { for (const k in els) delete els[k]; for (const k in o) typeof o[k] === "boolean" ? el(k).checked = o[k] : el(k).value = String(o[k]); };
const ctx = vm.createContext({ $: el, Math, Date, console });
vm.runInContext([
  between("const num=id", "\n"), between("const v3=(ids,k)", "\n"), between("const f=(x,d=1)", "\n"),
  between("function calcThy()", "// Пока обязательные признаки"),
  between("const today=()", "let hText=''"),
  between("const OREC={", "const OSHOW"),
  "this.X={calcThy,calcPr,calcB,calcCRL,calcLMP,calcPU,calcIVF,hwAt,HW,ncdf,hadlockEFW,hadlockGA,IGB,igCent,uaCent,fmfCent,utaCent,dvCent,psvMoM,delphiTxt,fgStage,orads}"
].join("\n"), ctx);
const X = ctx.X, near = (a, b, d, m) => assert.ok(Math.abs(a - b) <= d, `${m || ""}: получено ${a}, ожидалось ${b} ± ${d}`);
const out = (fn, id) => { fn(); return el(id).innerHTML || el(id).textContent; };

test("ПМП: Hadlock 1985, табл. II — четыре формулы", () => {
  const b = 8, h = 29.5, a = 28, l = 6;                       // 32 нед., см
  const w = (...p) => 10 ** X.hadlockEFW(...p)[0];
  near(w(b, h, a, l), 10 ** (1.3596 - 0.00386 * 28 * 6 + 0.0064 * 29.5 + 0.00061 * 8 * 28 + 0.0424 * 28 + 0.174 * 6), 1e-6, "БПР+ОГ+ОЖ+ДБ");
  near(w(null, h, a, l), 10 ** (1.326 - 0.00326 * 28 * 6 + 0.0107 * 29.5 + 0.0438 * 28 + 0.158 * 6), 1e-6, "ОГ+ОЖ+ДБ");
  near(w(b, null, a, l), 10 ** (1.335 - 0.0034 * 28 * 6 + 0.0316 * 8 + 0.0457 * 28 + 0.1623 * 6), 1e-6, "БПР+ОЖ+ДБ");
  near(w(null, null, a, l), 10 ** (1.304 + 0.05281 * 28 + 0.1938 * 6 - 0.004 * 28 * 6), 1e-6, "ОЖ+ДБ");
  near(w(b, h, a, l), 1828, 25, "порядок величины, г");
  assert.equal(X.hadlockEFW(b, h, null, l), null, "без ОЖ массы нет");
});
test("Срок по фетометрии: Hadlock 1984, табл. 1", () => {
  const b = 8, h = 29.5, a = 28, l = 6, g = X.hadlockGA(b, h, a, l);
  near(g.one["БПР"], 9.54 + 1.482 * 8 + 0.1676 * 64, 1e-9); near(g.one["ОГ"], 8.96 + 0.54 * 29.5 + 0.0003 * 29.5 ** 3, 1e-9);
  near(g.one["ОЖ"], 8.14 + 0.753 * 28 + 0.0036 * 784, 1e-9); near(g.one["ДБ"], 10.35 + 2.46 * 6 + 0.17 * 36, 1e-9);
  near(g.comb, 10.85 + 0.06 * 29.5 * 6 + 0.67 * 8 + 0.168 * 28, 1e-9);
  near(X.hadlockGA(null, h, a, l).comb, 10.33 + 0.031 * 29.5 * 6 + 0.361 * 29.5 + 0.0298 * 28 * 6, 1e-9);
  near(X.hadlockGA(b, null, a, l).comb, 10.61 + 0.175 * 48 + 0.297 * 28 + 0.71 * 6, 1e-9);
  near(X.hadlockGA(b, h, null, l).comb, 11.38 + 0.07 * 29.5 * 6 + 0.98 * 8, 1e-9);
  near(X.hadlockGA(b, h, a, null).comb, 10.58 + 0.005 * 29.5 ** 2 + 0.3635 * 28 + 0.02864 * 8 * 28, 1e-9);
});
test("Перцентили ПМП: Hadlock 1991, табл. 1, все недели", () => {
  for (const [w, r] of Object.entries(SRC.hadlock1991)) X.hwAt(+w).forEach((v, i) => {
    if (+w === 30 && i === 4) {                               // в публикации 1649 — меньше 90-го (1824): опечатка
      const m = Math.exp(0.578 + 0.332 * 30 - 0.00354 * 900); near(v / m, 1.25, 0.005, "30 нед., 97-й"); return; }
    assert.equal(v, r[i], `${w} нед., столбец ${i}`);
  });
  for (let g = 10; g <= 40; g += 0.5) { const p = X.hwAt(g); assert.ok(p.every((v, i) => !i || v > p[i - 1]), `${g} нед.: перцентили по возрастанию`); }
  assert.equal(X.hwAt(9.9), null); assert.equal(X.hwAt(40.2), null);
});
test("Биометрия INTERGROWTH-21st: Papageorghiou 2014, табл. 2", () => {
  const L = Math.log;
  for (const g of [14, 20, 28.5, 36, 40]) {
    const E = {
      "ОГ": [-28.2849 + 1.69267 * g ** 2 - 0.397485 * g ** 2 * L(g), 1.98735 + 0.0136772 * g ** 3 - 0.00726264 * g ** 3 * L(g) + 0.000976253 * g ** 3 * L(g) ** 2],
      "БПР": [5.60878 + 0.158369 * g ** 2 - 0.00256379 * g ** 3, Math.exp(0.101242 + 0.00150557 * g ** 3 - 0.000771535 * g ** 3 * L(g) + 0.0000999638 * g ** 3 * L(g) ** 2)],
      "ОЖ": [-81.3243 + 11.6772 * g - 0.000561865 * g ** 3, -4.36302 + 0.121445 * g ** 2 - 0.0130256 * g ** 3 + 0.00282143 * g ** 3 * L(g)],
      "ДБ": [-39.9616 + 4.32298 * g - 0.0380156 * g ** 2, Math.exp(0.605843 - 42.0014 * g ** -2 + 0.00000917972 * g ** 3)] };
    for (const k in E) { const [m, sd] = X.IGB[k](g); near(m, E[k][0], 1e-6, k); near(sd, E[k][1], 1e-6, k + " SD");
      near(X.igCent(k, m, g), 50, 0.01); near(X.igCent(k, m - 1.88 * sd, g), 3, 0.05, k + " 3-й"); }
  }
  assert.equal(X.igCent("ОГ", 100, 13.9), null);
});
test("ПИ артерии пуповины: Drukker 2020, табл. 3, 24–40 нед.", () => {
  for (const [w, [p5, p50, p95]] of Object.entries(SRC.drukker2020)) {
    const r = X.uaCent(p50, +w); near(r.p5, p5, 0.0101, w + " 5-й"); near(r.p95, p95, 0.0101, w + " 95-й"); near(r.c, 50, 3, w + " медиана"); }
});
test("ПИ АП, ПИ СМА, ЦПО: Ciobanu 2019 (FMF), табл. 2, все недели", () => {
  for (const [w, r] of Object.entries(SRC.ciobanu2019)) for (let k = 0; k < 3; k++) {
    const g = +w + 3 / 7, c = X.fmfCent(k, r[k * 3 + 1], g);
    near(c.p50, r[k * 3 + 1], 0.0006); near(c.p5, r[k * 3], 0.006, `${w} нед., ${k}`); near(c.p95, r[k * 3 + 2], 0.006, `${w} нед., ${k}`); near(c.c, 50, 0.1);
  }
  assert.equal(X.fmfCent(1, 1.5, 19.9), null); assert.equal(X.fmfCent(1, 1.5, 42), null);
});
test("ПИ маточных артерий: Cavoretto 2023, табл. 3, все недели", () => {
  const P = [3, 5, 10, 25, 50, 75, 90, 95, 97];
  for (const [w, r] of Object.entries(SRC.cavoretto2023)) r.forEach((v, i) => near(X.utaCent(v, +w).c, P[i], 0.05, `${w} нед., ${P[i]}-й`));
});
test("ПИВ венозного протока: Kessler 2006, все недели", () => {
  for (const [w, [a, m, b]] of Object.entries(SRC.kessler2006)) { const r = X.dvCent(m, +w); near(r.p5, a, 1e-9); near(r.p50, m, 1e-9); near(r.p95, b, 1e-9); near(r.c, 50, 1e-3); }
});
test("ПСС СМА: Mari 2000 — медианы и пороги 1,29 / 1,50 / 1,55 МоМ", () => {
  for (const [w, v] of Object.entries(SRC.mari2000)) near(X.psvMoM(v, +w).md, v, 0.15, w + " нед.");
  const at = k => { const md = X.psvMoM(1, 28).md; return (X.psvMoM(md * k, 28).band || ["норма"])[0]; };
  assert.deepEqual([1.28, 1.30, 1.51, 1.56].map(at), ["норма", "лёгкой", "средней", "тяжёлой"]);
});
test("Сроки: КТР (Robinson), ДПМ, прежнее УЗИ, ЭКО", () => {
  near(8.052 * Math.sqrt(45 * 1.037) + 23.73, 78.7, 0.1);
  set({ crl: 45, crlDate: "2026-12-24" }); assert.match(out(X.calcCRL, "crlRes"), /11 нед\. 2 дн\./);
  set({ crl: 84, crlDate: "2026-12-24" }); assert.match(out(X.calcCRL, "crlRes"), /14 нед\. 1 дн\./);
  set({ lmp: "2026-01-01", lmpC: 28, lmpDate: "2026-03-26" }); let t = out(X.calcLMP, "lmpRes"); assert.match(t, /12 нед\. 0 дн\./); assert.match(t, /08\.10\.2026/);
  set({ lmp: "2026-01-01", lmpC: 35, lmpDate: "2026-03-26" }); assert.match(out(X.calcLMP, "lmpRes"), /11 нед\. 0 дн\./);
  set({ puDate: "2026-03-01", puW: 12, puD: 3, puNow: "2026-04-01" }); assert.match(out(X.calcPU, "puRes"), /16 нед\. 6 дн\./);
  set({ ivfDate: "2026-03-01", ivfT: 5, ivfNow: "2026-03-24" }); assert.match(out(X.calcIVF, "ivfRes"), /6 нед\. 0 дн\./);
});
test("Объёмы: щитовидная железа 0,479; простата 0,523; плотность ПСА", () => {
  set({ tr1: 50, tr2: 20, tr3: 20, tl1: 50, tl2: 20, tl3: 20, thySex: "f" }); assert.match(out(X.calcThy, "thyRes"), /Общий объём: <b>19,2 мл<\/b>.*увеличен/);
  set({ tr1: 50, tr2: 20, tr3: 20, tl1: 50, tl2: 20, tl3: 20, thySex: "m" }); assert.match(out(X.calcThy, "thyRes"), /в пределах нормы/);
  set({ p1: 40, p2: 40, p3: 40, psa: 6 }); const t = out(X.calcPr, "prRes"); assert.match(t, /33,5 см³/); assert.match(t, /0,18/);
});
test("ЗРП: критерии Delphi (Gordijn 2016)", () => {
  const D = (o, est, lt3, lt10) => { set(o); return X.delphiTxt(est, lt3, lt10, false).replace(/<\/?[a-z][^>]*>/g, ""); };
  assert.match(D({}, 28, true, true), /^Ранняя ЗРП.*изолированный/);
  assert.match(D({ hAEDF: true }, 28, false, false), /^Ранняя ЗРП.*нулевой/);
  assert.match(D({ hUtA: true }, 28, false, true), /^Ранняя ЗРП.*маточных/);
  assert.match(D({}, 28, false, true), /МГВ/);
  assert.match(D({ hCPR5: true }, 34, false, true), /^Поздняя ЗРП.*ЦПО/);
  assert.match(D({ hCross: true, hCPR5: true }, 34, false, false), /^Поздняя ЗРП/);
  assert.match(D({ hCPR5: true }, 34, false, false), /^$/);
});
test("Стадии ЗРП (Figueras–Gratacós 2014)", () => {
  const S = (o, lt3 = false) => { set(o); return (X.fgStage(30, lt3, true).match(/<b>(I|II|III|IV)<\/b>/) || [, "нет"])[1]; };
  assert.deepEqual([S({}), S({}, true), S({ hCPR5: true }), S({ hAEDF: true }), S({ hAoI: true }), S({ hREDF: true }), S({ hDV: true }), S({ hDVa: true })], ["нет", "I", "I", "II", "II", "III", "III", "IV"]);
});
test("O-RADS US v2022", () => {
  const O = (t, o = {}) => X.orads(t, !!o.meno, o.sz ?? 40, o.cs ?? 1, o.wall ?? 0, o.pp ?? 0, o.cont ?? 0, o.sh ?? 0).c;
  assert.equal(O(1, { sz: 25 }), 1); assert.equal(O(1, { sz: 25, meno: true }), 2); assert.equal(O(1, { sz: 100 }), 3);
  assert.equal(O(10), 3); assert.equal(O(11), 4);
  assert.equal(O(12), 3); assert.equal(O(12, { cs: 4 }), 4); assert.equal(O(12, { sz: 100 }), 4); assert.equal(O(12, { wall: 1 }), 4);
  assert.equal(O(13, { pp: 0 }), 4); assert.equal(O(13, { pp: 1 }), 5);
  assert.equal(O(14, { cs: 2 }), 4); assert.equal(O(14, { cs: 3 }), 5);
  assert.equal(O(15, { cs: 1 }), 3); assert.equal(O(15, { cs: 2 }), 4); assert.equal(O(15, { cs: 2, sh: 1 }), 3); assert.equal(O(15, { cs: 4 }), 5); assert.equal(O(15, { cont: 1 }), 5);
  assert.equal(O(16), 5);
});
