// Slots are in signal order. Every input names an earlier signal.
export const puzzles = [
  {
    id: "basic",
    title: "基本の配線",
    slots: [{ id: "G1", inputs: ["A", "B"] }],
    output: "G1",
    target: [0, 0, 0, 1],
  },
  {
    id: "invert",
    title: "反転の経路",
    slots: [
      { id: "G1", inputs: ["A", "B"] },
      { id: "G2", inputs: ["G1"] },
      { id: "G3", inputs: ["A", "G2"] },
    ],
    output: "G3",
    target: [0, 0, 1, 0],
  },
  {
    id: "branches",
    title: "分岐と合流",
    slots: [
      { id: "G1", inputs: ["A", "B"] },
      { id: "G2", inputs: ["A", "B"] },
      { id: "G3", inputs: ["G2"] },
      { id: "G4", inputs: ["G1", "G3"] },
    ],
    output: "G4",
    target: [0, 1, 1, 0],
  },
];
