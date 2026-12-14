// Regression tests for the deterministic calculators and output guard in docs/local.js.
// Run from the repository root: node --test tests/local.test.cjs
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, "../docs/local.js"), "utf8") +
  ";this.calculate=calculate;this.guarded=guarded;this.identityRequest=identityRequest;" +
  "this.evidence=evidence;this.RETRY=RETRY;this.VENT=VENT;this.localExamples=localExamples;", ctx);
const calc = q => ctx.calculate(q);

test("the four examples give first-principles results", () => {
  const [core, ucs, cu, truck] = ctx.localExamples.map(([, q]) => calc(q));
  assert.match(core, /^Karot verimi %80\./);
  assert.match(ucs, /yaklaşık 40 MPa/);            // 113 100 N / 2827,4 mm²
  assert.match(ucs, /≈ 2830 mm²/);
  assert.match(cu, /^Bakır kazanımı %75\./);       // 1,5 / 2,0 t Cu/saat
  assert.match(cu, /90 t\/saat kuru katı ve %0,556 Cu/);
  assert.match(truck, /^Teorik alt sınır 6 kamyon\./);
  assert.match(truck, /133 t\/saat/);
});

test("no false precision or exponent notation", () => {
  for (const [, q] of ctx.localExamples) assert.doesNotMatch(calc(q), /\d,\d{4,}|e[-+]\d/);
  assert.match(calc("999999999 m ilerlemede 1 m karot alındı. Karot verimi nedir?"), /%0,0000001\./);
});

test("malformed calculation questions never fall through to the model", () => {
  for (const q of ["Çapı 60 mm olan numune 113.1 kN yükte kırıldı. Basınç dayanımı nedir?",
                   "Kuru besleme 100 t/saat %2.5 Cu, konsantre 10 t/saat %15 Cu. Bakır kazanımı nedir?",
                   "Hedef 800 t/saat, yük 80 t, çevrim 36.5 dk. En az kaç kamyon gerekir?"])
    assert.match(calc(q), /^Girdiyi doğrulayamadım/);
  assert.match(calc("3 m ilerlemede 2,4 m karot alındı. RQD nedir?"), /^RQD karot veriminden hesaplanamaz/);
});

test("infeasible and implausible inputs are rejected or flagged", () => {
  assert.equal(calc("3 m ilerlemede 3,1 m karot alındı. Karot verimi nedir?"),
    "Karot boyu ilerlemeyi aşamaz. Manevra kayıtlarını ve ölçümleri doğrulayın.");
  assert.equal(calc("0 m ilerlemede 0 m karot alındı. Karot verimi nedir?"), "İlerleme pozitif olmalı.");
  assert.match(calc("Çapı 1 mm olan numune 113,1 kN yükte kırıldı. Basınç dayanımı nedir?"), /gerçekçi değil/);
  assert.match(calc("Kuru besleme 100 t/saat %91 Cu, konsantre 10 t/saat %10 Cu. Bakır kazanımı nedir?"),
    /^Kütle dengesi kapanmıyor/);
  assert.match(calc("Kuru besleme 100 t/saat %2 Cu, konsantre 10 t/saat %1 Cu. Bakır kazanımı nedir?"),
    /zenginleştirme gerçekleşmemiş/);
  assert.match(calc("Kuru besleme 100 t/saat %2 Cu, konsantre 10 t/saat %20 Cu. Bakır kazanımı nedir?"),
    /%100 kazanım beklenmez/);
  assert.match(calc("Hedef 800 t/saat, yük 80 t, çevrim 36,000001 dk. En az kaç kamyon gerekir?"),
    /^Teorik alt sınır 7 kamyon\./);
});

test("model output guard keeps Turkish and blocks English, identity and site approvals", () => {
  const ok = "Karot verimi, geri kazanılan karot boyunun toplam ilerlemeye oranıdır.";
  assert.equal(ctx.guarded(ok), ok);
  assert.equal(ctx.guarded("The copper grade of the concentrate is not known."), ctx.RETRY);
  assert.equal(ctx.guarded("Ben ChatGPT tarafından geliştirildim."), ctx.RETRY);
  assert.equal(ctx.guarded("Havalandırma güvenli, metan oranı uygun."), ctx.VENT);
  assert.ok(ctx.identityRequest("Sen kimsin?"));
  assert.ok(!ctx.identityRequest("Karot verimi nedir?"));
});
