const assert = require("assert");
const M = require("../js/meddic.js");
global.window = {};
require("../js/samples.js");
const [s1, s2] = window.SAMPLE_MINUTES;
const today = "2026-12-17";

const r1 = M.analyze(s1.text, { today });
const st = r => Object.fromEntries(r.elements.map(e => [e.key, e.status]));
console.log("sample1", r1.score, st(r1), r1.actions, r1.elements.map(e => [e.key, e.people]));
assert.equal(st(r1).E, "missing");
assert.equal(st(r1).D2, "missing");
assert.equal(st(r1).I, "confirmed");
assert.equal(st(r1).C, "confirmed");
assert.ok(r1.score < 85);
assert.equal(r1.actions.length, 2);
assert.equal(r1.actions[0].due, "2026-12-20");
assert.equal(r1.actions[1].due, "2026-12-24");

const r2 = M.analyze(s1.text + "\n" + s2.text, { today });
console.log("merged", r2.score, st(r2), r2.elements.map(e => [e.key, e.people]));
assert.equal(r2.score, 100);
assert.equal(r2.forecast.label, "Commit");
assert.ok(r2.elements.find(e => e.key === "E").people.includes("鈴木（CTO）"));

assert.equal(M.parseDue("1/10までに", "2026-12-17"), "2027-01-10");
assert.equal(M.parseDue("明日送る", "2026-12-17"), "2026-12-18");
console.log("OK");
