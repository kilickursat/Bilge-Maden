// docs/check.js must give the recorded rule and message on every shared vector. The
// project's Python checker is held to the same file.
// Run from the repository root: node --test tests/answer_check.test.cjs
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ctx = {};
vm.createContext(ctx);
for (const file of ["local.js", "check.js"])
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../docs", file), "utf8"), ctx);
vm.runInContext("this.numericCheck=numericCheck;this.calculate=calculate;this.localExamples=localExamples;", ctx);
const cases = JSON.parse(fs.readFileSync(path.join(__dirname, "answer_check_cases.json"), "utf8"));

test("every shared vector gives its recorded rule and message", () => {
  assert.ok(cases.length >= 150);
  for (const c of cases) {
    const found = ctx.numericCheck.findings(c.question, c.answer);
    assert.equal(found.length ? found[0][0] : null, c.rule, c.id);
    assert.equal(found.length ? found[0][1] : null, c.message, c.id);
    assert.equal(ctx.numericCheck.check(c.question, c.answer), c.message || "", c.id);
  }
});

test("both outcomes are covered for every rule", () => {
  for (const rule of ["R1", "R2", "R3", "R4"])
    assert.ok(cases.filter(c => c.rule === rule).length >= 3, rule);
  assert.ok(cases.filter(c => c.rule === null).length >= 30);
});

test("the browser calculators' own answers pass the checker", () => {
  for (const [, q] of ctx.localExamples) assert.equal(ctx.numericCheck.check(q, ctx.calculate(q)), "", q);
});

test("messages never quote the model's words", () => {
  const secret = "Zephyrium";
  const flagged = ctx.numericCheck.check("", secret + " numunesi: 100 kN = 10.000 N " + secret);
  assert.match(flagged, /^Sayısal kontrol: /);
  assert.ok(!flagged.includes(secret));
});
