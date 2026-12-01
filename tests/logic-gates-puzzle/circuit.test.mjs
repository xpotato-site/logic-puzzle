import assert from "node:assert/strict";
import test from "node:test";
import {
  checkTrial, evaluateCircuit, evaluateGate, gateOptions, newTrial, selectGate, trialRows, validatePuzzle,
} from "../../src/logic-gates-puzzle/circuit.mjs";
import { describePaths } from "../../src/logic-gates-puzzle/diagram.mjs";
import { puzzles } from "../../src/logic-gates-puzzle/puzzles.mjs";

const inputPairs = [[0, 0], [0, 1], [1, 0], [1, 1]];

test("elementary gates implement each row and enforce their physical input counts", () => {
  assert.deepEqual(inputPairs.map(pair => evaluateGate("AND", pair)), [0, 0, 0, 1]);
  assert.deepEqual(inputPairs.map(pair => evaluateGate("OR", pair)), [0, 1, 1, 1]);
  assert.deepEqual([0, 1].map(bit => evaluateGate("NOT", [bit])), [1, 0]);
  assert.deepEqual(gateOptions(["A"]), ["NOT"]);
  assert.deepEqual(gateOptions(["A", "B"]), ["AND", "OR"]);
  for (const [gate, bits] of [["NOT", [1, 0]], ["AND", [1]], ["OR", []], ["OR", [1, 0, 0]],
    ["XOR", [0, 1]], ["NAND", [1, 1]], ["AND", [1, 2]], ["NOT", ["0"]]]) {
    assert.throws(() => evaluateGate(gate, bits));
  }
});

const slot = (id, ...inputs) => ({ id, inputs });
const graph = (slots, output) => ({ slots, output, target: [0, 1, 1, 0] });

test("topology guards reject cycles, forward wires, unknown signals, bad arity and unused slots", () => {
  for (const puzzle of [
    graph([], "G1"),
    graph([slot("G1", "G1")], "G1"),
    graph([slot("G1", "G2"), slot("G2", "G1")], "G2"),
    graph([slot("G1", "G2"), slot("G2", "A")], "G1"),
    graph([slot("G1", "C")], "G1"),
    graph([slot("A", "A", "B")], "A"),
    graph([slot("G1", "A"), slot("G1", "G1")], "G1"),
    graph([slot("G1")], "G1"),
    graph([slot("G1", "A", "B", "A")], "G1"),
    graph([slot("G1", "A")], "G9"),
    graph([slot("G1", "A"), slot("G2", "B")], "G2"),
  ]) {
    assert.throws(() => newTrial(puzzle));
    assert.throws(() => evaluateCircuit(puzzle, {}, 0, 1));
  }
  for (const target of [[], [0, 1, 2, 0], [0, 1, 1, "0"]]) {
    assert.throws(() => validatePuzzle({ ...puzzles[0], target }));
  }
});

test("incomplete paths stay unknown and incorrect selections cannot reach the evaluator", () => {
  const puzzle = puzzles[1];
  assert.equal(evaluateCircuit(puzzle, { G1: "OR", G3: "AND" }, 0, 0), null);
  assert.throws(() => evaluateCircuit(puzzle, { G1: "NOT" }, 0, 0));
  assert.throws(() => evaluateCircuit(puzzle, { G2: "OR" }, 1, 1));
  assert.throws(() => evaluateCircuit(puzzle, {}, false, 1));
  const trial = newTrial(puzzle);
  assert.throws(() => selectGate(trial, "G2", "AND"));
  assert.throws(() => selectGate(trial, "G1", "NOT"));
  assert.throws(() => selectGate(trial, "G9", "OR"));
});

// Independent oracle: pack all four rows into one nibble, with row 00 in bit zero.
function packedOutput(puzzle, choices) {
  const values = { A: 0b1100, B: 0b1010 };
  for (const item of puzzle.slots) {
    const [a, b] = item.inputs.map(input => values[input]);
    switch (choices[item.id]) {
      case "AND": values[item.id] = a & b; break;
      case "OR":  values[item.id] = a | b; break;
      case "NOT": values[item.id] = (~a) & 15; break;
      default: assert.fail("Incomplete oracle assignment");
    }
  }
  return inputPairs.map((_, bit) => (values[puzzle.output] >> bit) & 1);
}

const proofs = [
  { id: "basic", count: 2, unique: ["AND"] },
  { id: "invert", count: 4, unique: ["AND", "NOT", "AND"] },
  { id: "branches", count: 8, unique: ["OR", "AND", "NOT", "AND"] },
];
test("the shipped catalog has the three proven puzzles in order", () => {
  assert.deepEqual(puzzles.map(puzzle => puzzle.id), proofs.map(proof => proof.id));
});
for (const proof of proofs) {
  test(proof.id + ": exhaust every legal assignment and prove the sole solution", () => {
    const puzzle = puzzles.find(item => item.id === proof.id);
    let assignments = [{}];
    for (const item of puzzle.slots) {
      const allowed = item.inputs.length === 1 ? ["NOT"] : ["AND", "OR"];
      assignments = assignments.flatMap(prior => allowed.map(gate => ({ ...prior, [item.id]: gate })));
    }
    assert.equal(assignments.length, proof.count);
    const winners = [];
    for (const choices of assignments) {
      const expected = packedOutput(puzzle, choices);
      const trial = { ...newTrial(puzzle), choices };
      const results = trialRows(trial);
      assert.deepEqual(results.map(row => [row.a, row.b]), inputPairs);
      assert.deepEqual(results.map(row => row.output), expected);
      const solved = expected.every((value, index) => value === puzzle.target[index]);
      assert.equal(checkTrial(trial).phase, solved ? "solved" : "incorrect");
      if (solved) winners.push(puzzle.slots.map(item => choices[item.id]));
    }
    assert.deepEqual(winners, [proof.unique]);
    assert.deepEqual(describePaths(puzzle), [
      ...puzzle.slots.map(item => [...item.inputs].join("・") + " → " + item.id), puzzle.output + " → Y",
    ]);
  });
}

test("a trial survives incomplete and wrong checks, then can be edited, solved and reset", () => {
  const initial = newTrial(puzzles[0]);
  const missing = checkTrial(initial);
  assert.equal(missing.phase, "incomplete");
  assert.ok(trialRows(missing).every(row => row.match === null && row.output === null));
  const wrong = checkTrial(selectGate(missing, "G1", "OR"));
  assert.equal(wrong.phase, "incorrect");
  assert.deepEqual(trialRows(wrong).map(row => row.match), [true, false, false, true]);
  assert.deepEqual(wrong.choices, { G1: "OR" });
  const retry = selectGate(wrong, "G1", "AND");
  assert.equal(retry.phase, "editing");
  assert.ok(trialRows(retry).every(row => row.match === null));
  const solved = checkTrial(retry);
  assert.equal(solved.phase, "solved");
  assert.ok(trialRows(solved).every(row => row.match));
  assert.equal(selectGate(solved, "G1", "OR").phase, "editing");
  assert.equal(checkTrial(selectGate(solved, "G1", "")).phase, "incomplete");
  assert.deepEqual(newTrial(solved.puzzle), initial);
  assert.deepEqual(initial.choices, {});
});
