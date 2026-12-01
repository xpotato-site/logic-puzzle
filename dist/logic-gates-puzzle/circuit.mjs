const rows = [[0, 0], [0, 1], [1, 0], [1, 1]];
const unary = Object.freeze(["NOT"]);
const binary = Object.freeze(["AND", "OR"]);
const isBit = value => value === 0 || value === 1;

export function gateOptions(inputs) {
  if (inputs.length === 1) return unary;
  if (inputs.length === 2) return binary;
  throw new RangeError("A slot requires one or two inputs");
}

export function validatePuzzle(puzzle) {
  if (!Array.isArray(puzzle.slots) || !puzzle.slots.length) throw new Error("Missing slots");
  if (!Array.isArray(puzzle.target) || puzzle.target.length !== 4 ||
      !Array.from(puzzle.target).every(isBit)) throw new Error("Expected four target bits");

  const signals = new Set(["A", "B"]);
  for (const { id, inputs } of puzzle.slots) {
    if (typeof id !== "string" || !/^G[1-9]\d*$/.test(id) || signals.has(id)) {
      throw new Error("Invalid or duplicate slot");
    }
    if (!Array.isArray(inputs)) throw new Error("Missing inputs");
    gateOptions(inputs);
    for (const input of inputs) {
      if (!signals.has(input)) throw new Error("Unknown or out-of-order wire: " + input);
    }
    signals.add(id);
  }
  const used = new Set([puzzle.output]);
  for (const { id, inputs } of [...puzzle.slots].reverse()) {
    if (!used.has(id)) throw new Error("Slot does not reach output: " + id);
    for (const input of inputs) used.add(input);
  }
}

export function evaluateGate(gate, inputs) {
  if (!gateOptions(inputs).includes(gate)) throw new Error("Gate does not fit the wires");
  if (!Array.from(inputs).every(isBit)) throw new TypeError("Expected binary inputs");
  if (gate === "NOT") return 1 - inputs[0];
  if (gate === "AND") return inputs[0] & inputs[1];
  return inputs[0] | inputs[1];
}

// An unassigned signal is unknown, including when a shortcut could infer its value.
export function evaluateCircuit(puzzle, choices, a, b) {
  validatePuzzle(puzzle);
  if (!isBit(a) || !isBit(b)) throw new TypeError("Expected A and B bits");
  const signals = new Map([["A", a], ["B", b]]);
  for (const slot of puzzle.slots) {
    const gate = choices[slot.id] ?? "";
    const inputs = slot.inputs.map(id => signals.get(id));
    if (gate !== "" && !gateOptions(inputs).includes(gate)) throw new Error("Incompatible gate");
    const value = gate === "" || inputs.includes(null) ? null : evaluateGate(gate, inputs);
    signals.set(slot.id, value);
  }
  return signals.get(puzzle.output);
}

export function newTrial(puzzle) {
  validatePuzzle(puzzle);
  return { puzzle, choices: {}, phase: "editing" };
}

export function selectGate(trial, id, gate) {
  const slot = trial.puzzle.slots.find(item => item.id === id);
  if (!slot || (gate !== "" && !gateOptions(slot.inputs).includes(gate))) {
    throw new Error("Invalid slot or gate selection");
  }
  return { ...trial, choices: { ...trial.choices, [id]: gate }, phase: "editing" };
}

export function trialRows(trial) {
  const checked = trial.phase === "solved" || trial.phase === "incorrect";
  return rows.map(([a, b], index) => {
    const target = trial.puzzle.target[index];
    const output = evaluateCircuit(trial.puzzle, trial.choices, a, b);
    return { a, b, target, output, match: checked ? output === target : null };
  });
}

export function checkTrial(trial) {
  const results = trialRows(trial);
  let phase = "incorrect";
  if (results.some(row => row.output === null)) phase = "incomplete";
  else if (results.every(row => row.output === row.target)) phase = "solved";
  return { ...trial, phase };
}
