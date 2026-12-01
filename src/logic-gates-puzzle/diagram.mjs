const ns = "http://www.w3.org/2000/svg";

// Positions only. The puzzle's slot inputs determine every connection.
const layouts = {
  basic: {
    size: [400, 136],
    terminals: [["A", 42, 43], ["B", 42, 93]],
    gates: [[205, 68]], end: [357, 68],
  },
  invert: {
    size: [510, 151],
    terminals: [["A", 28, 38], ["B", 28, 116]],
    gates: [[142, 105], [259, 105], [383, 49]], end: [479, 49],
  },
  branches: {
    size: [510, 162],
    terminals: [["A", 28, 31], ["B", 28, 53], ["A", 28, 108], ["B", 28, 130]],
    gates: [[142, 42], [142, 119], [259, 119], [383, 72]], end: [479, 72],
  },
};

function svgElement(type, attributes, text) {
  const element = document.createElementNS(ns, type);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (text !== undefined) element.textContent = text;
  return element;
}

export function describePaths(puzzle) {
  return [...puzzle.slots.map(slot => slot.inputs.join("・") + " → " + slot.id),
    puzzle.output + " → Y"];
}

export function drawCircuit(svg, { puzzle, choices }) {
  const layout = layouts[puzzle.id];
  const nodes = new Map();
  const wires = svgElement("g", { class: "wires" });
  const chips = svgElement("g", { class: "chips" });
  const title = svgElement("title", { id: "diagram-title" }, puzzle.title + "の回路図");
  const description = puzzle.slots.map(slot =>
    slot.id + "（" + (choices[slot.id] || "未選択") + "）の入力は " + slot.inputs.join(" と ")
  ).join("。");
  const desc = svgElement("desc", { id: "diagram-desc" }, description + "。出力 Y は " + puzzle.output + "。");
  svg.setAttribute("viewBox", "0 0 " + layout.size.join(" "));
  svg.replaceChildren(title, desc, wires, chips);

  function addTerminal(signal, x, y) {
    chips.append(svgElement("rect", { x: x - 17, y: y - 10, width: 34, height: 20, rx: 4, class: "terminal" }),
      svgElement("text", { x, y: y + 5, class: "terminal-label" }, signal));
    const positions = nodes.get(signal) || [];
    positions.push([x + 17, y]);
    nodes.set(signal, positions);
  }

  function connect(signal, x, y) {
    const positions = nodes.get(signal);
    const [startX, startY] = positions.reduce((a, b) => Math.abs(a[1] - y) <= Math.abs(b[1] - y) ? a : b);
    const middle = (startX + x) / 2;
    wires.append(svgElement("path", { d: "M " + startX + " " + startY + " H " + middle + " V " + y + " H " + x }));
    if (layout === layouts.invert && signal === "A" && startY !== y) {
      wires.append(svgElement("circle", { cx: middle, cy: startY, r: 3 }));
    }
  }

  for (const terminal of layout.terminals) addTerminal(...terminal);
  puzzle.slots.forEach((slot, index) => {
    const [x, y] = layout.gates[index];
    slot.inputs.forEach((signal, port) => {
      const offset = slot.inputs.length === 1 ? 0 : (port * 22 - 11);
      connect(signal, x - 35, y + offset);
    });
    nodes.set(slot.id, [[x + 35, y]]);
    chips.append(svgElement("rect", { x: x - 35, y: y - 24, width: 70, height: 48, rx: 5, class: "gate-chip" }),
      svgElement("text", { x, y: y - 3, class: "gate-id" }, slot.id),
      svgElement("text", { x, y: y + 15, class: "gate-value" }, choices[slot.id] || "未選択"));
  });
  const [x, y] = layout.end;
  connect(puzzle.output, x - 17, y);
  addTerminal("Y", x, y);
}
