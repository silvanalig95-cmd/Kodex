// The dice of the game table: when what is shown while a roll falls. Checked here without a
// page: nothing of a roll is told before its dice lie still, and it does not take long.
import assert from "node:assert/strict";
import { test } from "node:test";
import { diceName, parseDice, planRoll, planTable } from "../web/js/wuerfel.js";

const roll = (over = {}) => ({ dice: "1d20", faces: [14], add: [], total: 14, ...over });
const check = (over = {}) => roll({ add: [{ label: "Stärke", value: 2 }, { label: "Übung", value: 1 }], total: 17, target: 13, met: true, outcome: "erreicht", ...over });
/** Everything a plan shows of a result, as times. */
const shown = (plan) => [plan.keep, plan.total, ...plan.adds, plan.sum, plan.goal, plan.stamp, plan.done].filter((t) => t != null);

test("dice are read as players write them", () => {
  assert.deepEqual(parseDice("2d6"), { count: 2, sides: 6 });
  assert.deepEqual(parseDice("W20"), { count: 1, sides: 20 });
  assert.deepEqual(parseDice("d%"), { count: 1, sides: 100 });
  assert.equal(parseDice("eine Karte"), null);
  assert.equal(diceName("2d6"), "2W6");
  assert.equal(diceName("1d20"), "W20");
});

test("nothing of a roll is told before its last die lies still", () => {
  const rolls = [check(), roll(), roll({ dice: "2d6", faces: [3, 5], total: 8 }), roll({ dice: "6d6", faces: [2, 6, 1, 4, 6, 3], total: 22 }),
    check({ dice: "2d20", faces: [7, 16], keep: "high", total: 19 }), check({ start: 400 })];
  for (const r of rolls) {
    const plan = planRoll(r, { start: r.start ?? 0, own: true });
    assert.equal(plan.throws.length, r.faces.length);
    assert.ok(plan.landed > Math.max(...plan.throws), "a die takes its time to fall");
    for (const t of shown(plan)) assert.ok(t >= plan.landed, `${r.dice}: ${t} before the dice lie at ${plan.landed}`);
    // In the order it is told: the sum, what it was rolled against, how it went.
    if (plan.goal != null) assert.ok(plan.goal > plan.sum);
    if (plan.stamp != null) assert.ok(plan.stamp > (plan.goal ?? plan.sum));
    plan.adds.forEach((t, i) => assert.ok(t > (plan.adds[i - 1] ?? plan.total), "what is added joins one after the other"));
  }
});

test("the dice of one roll land one after the other, never far apart", () => {
  const two = planRoll(roll({ dice: "2d6", faces: [3, 5], total: 8 }));
  assert.ok(two.throws[1] > two.throws[0]);
  const many = planRoll(roll({ dice: "12d6", faces: Array(12).fill(3), total: 36 }));
  assert.ok(many.throws[11] - many.throws[0] <= 360);
  assert.ok(many.done <= 1500);
});

test("one roll is told within a second and a half, a round of four within four seconds", () => {
  assert.ok(planRoll(check(), { own: true }).done <= 1500);
  for (const n of [4, 7, 12]) assert.ok(planRoll(check({ add: Array.from({ length: n }, (_, i) => ({ label: "Etwas", value: i + 1 })) }), { own: true }).done <= 1500, `${n} addends`);
  const round = planTable({ rolls: [check(), check(), check({ by: "world" }), check({ by: "world" })], outcome: "" });
  assert.equal(round.own, true);
  assert.ok(round.done <= 4000, `a round of four takes ${round.done} ms`);
  // Each roll begins only when the dice of the one before lie still.
  round.rolls.forEach((plan, i) => i && assert.ok(plan.start >= round.rolls[i - 1].landed));
  // A long round hurries, and still tells nothing early.
  const long = planTable({ rolls: Array.from({ length: 8 }, () => check()), outcome: "" });
  assert.ok(long.done <= 4500, `a round of eight takes ${long.done} ms`);
  for (const plan of long.rolls) for (const t of shown(plan)) assert.ok(t >= plan.landed);
});

test("a roll that did not happen takes no dice and hardly any time", () => {
  const plan = planRoll(roll({ skipped: true, faces: [], total: null }), { start: 500 });
  assert.deepEqual(plan.throws, []);
  assert.equal(plan.done, 500);
  assert.ok(plan.next - plan.start <= 300);
  const round = planTable({ rolls: [check({ met: false, outcome: "nicht erreicht" }), roll({ skipped: true, faces: [], total: null }), check({ by: "world" })], outcome: "" });
  assert.ok(round.rolls[2].start > round.rolls[1].start);
});

test("what stands under a whole round comes after all of its rolls", () => {
  const item = { rolls: [roll({ dice: "1d6", faces: [6], total: 6 }), roll({ dice: "1d6", faces: [2], total: 2, by: "world" })], target: "", outcome: "Du liegt vorn" };
  const plan = planTable(item);
  assert.equal(plan.own, false);
  assert.ok(plan.stamp >= Math.max(...plan.rolls.map((r) => r.done)));
  assert.equal(plan.done, plan.stamp);
});
