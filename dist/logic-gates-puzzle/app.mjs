import { checkTrial, gateOptions, newTrial, selectGate, trialRows } from "./circuit.mjs";
import { describePaths, drawCircuit } from "./diagram.mjs";
import { puzzles } from "./puzzles.mjs";

const byId = id => document.getElementById(id);
const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
};

let trial = newTrial(puzzles[0]);
const picker = byId("puzzles");
const slotList = byId("slots");

function makeSlots() {
  const controls = trial.puzzle.slots.map(slot => {
    const group = element("div", undefined, "slot");
    const label = element("label");
    label.htmlFor = "slot-" + slot.id;
    label.append(element("span", slot.id, "slot-id"),
      element("span", "入力 " + slot.inputs.join("・"), "slot-path"));
    const select = element("select");
    select.id = label.htmlFor;
    select.dataset.slot = slot.id;
    for (const gate of ["", ...gateOptions(slot.inputs)]) {
      const option = element("option", gate || "未選択");
      option.value = gate;
      select.append(option);
    }
    group.append(label, select);
    return group;
  });
  slotList.replaceChildren(...controls);
}

function renderRows(results) {
  byId("rows").replaceChildren(...results.map(({ a, b, target, output, match }) => {
    const row = element("tr");
    const verdict = element("td", match === null ? "未判定" : match ? "一致" : "不一致", "verdict");
    if (match !== null) verdict.dataset.match = String(match);
    row.append(element("td", a), element("td", b), element("td", target, "target"),
      element("td", output ?? "未定", output === null ? "unknown" : ""), verdict);
    return row;
  }));
}

function feedback(results, announcement) {
  const missing = trial.puzzle.slots.filter(slot => !trial.choices[slot.id]);
  let heading = "編集中";
  let message = missing.length ? "未選択のゲートは残り" + missing.length + "個です。" : "出力を確認し、判定してください。";
  if (trial.phase === "incomplete") {
    heading = "未選択のゲートがあります";
    message = missing.map(slot => slot.id).join("・") + " を選んでください。";
  } else if (trial.phase === "incorrect") {
    heading = "4行中" + results.filter(row => row.match).length + "行が一致";
    message = "不一致の行を見て、ゲートを選び直せます。";
  } else if (trial.phase === "solved") {
    heading = "クリア";
    message = "4行すべてが目標と一致しました。";
  }
  byId("feedback").dataset.phase = trial.phase;
  byId("phase").textContent = heading;
  byId("message").textContent = announcement ? announcement + message : message;
}

function renderTrial(announcement = "") {
  const results = trialRows(trial);
  for (const select of slotList.querySelectorAll("select")) {
    const gate = trial.choices[select.dataset.slot] || "";
    select.value = gate;
    if (trial.phase === "incomplete" && !gate) select.setAttribute("aria-invalid", "true");
    else select.removeAttribute("aria-invalid");
  }
  drawCircuit(byId("diagram"), trial);
  renderRows(results);
  feedback(results, announcement);
}

function startPuzzle(puzzle, announcement) {
  trial = newTrial(puzzle);
  for (const button of picker.children) {
    button.setAttribute("aria-pressed", String(button.dataset.puzzle === puzzle.id));
  }
  byId("gate-count").textContent = "ゲート " + puzzle.slots.length + "個";
  byId("output-path").textContent = "出力 Y ← " + puzzle.output;
  byId("compact-paths").replaceChildren(...describePaths(puzzle).map(path => element("li", path)));
  byId("diagram").parentElement.dataset.complex = String(puzzle.slots.length > 1);
  makeSlots();
  renderTrial(announcement);
}

puzzles.forEach((puzzle, index) => {
  const button = element("button");
  button.type = "button";
  button.dataset.puzzle = puzzle.id;
  button.append(element("span", String(index + 1).padStart(2, "0"), "number"), element("span", puzzle.title));
  button.addEventListener("click", () => {
    if (trial.puzzle !== puzzle) startPuzzle(puzzle, "「" + puzzle.title + "」を開始しました。");
  });
  picker.append(button);
});

slotList.addEventListener("change", event => {
  trial = selectGate(trial, event.target.dataset.slot, event.target.value);
  renderTrial();
});
byId("check").addEventListener("click", () => {
  trial = checkTrial(trial);
  renderTrial();
});
byId("reset").addEventListener("click", () => {
  trial = newTrial(trial.puzzle);
  renderTrial("この問題をリセットしました。");
});

startPuzzle(puzzles[0], "");
