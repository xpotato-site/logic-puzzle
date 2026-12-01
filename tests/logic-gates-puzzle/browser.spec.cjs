// Optional Playwright Test fixture. All navigation and assets are fulfilled from dist in memory.
const { test, expect } = require(process.env.PUZZLE_PLAYWRIGHT_TEST || "@playwright/test");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const dist = path.resolve(__dirname, "../../dist/logic-gates-puzzle");
const origin = "https://puzzle.invalid";
const mime = {
  "index.html": "text/html; charset=utf-8",
  "style.css": "text/css; charset=utf-8",
  "signal.svg": "image/svg+xml",
  ...Object.fromEntries(["app", "puzzles", "circuit", "diagram"].map(name => [name + ".mjs", "text/javascript; charset=utf-8"])),
};

test.use({
  serviceWorkers: "block",
  ...(process.env.PUZZLE_BROWSER_EXECUTABLE ? {
    launchOptions: { executablePath: process.env.PUZZLE_BROWSER_EXECUTABLE },
  } : {}),
});

test.beforeEach(async ({ context, page }) => {
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    const name = url.pathname.slice(1);
    if (url.origin !== origin || url.search || !Object.hasOwn(mime, name)) {
      await route.abort();
      throw new Error("Unexpected resource: " + url.href);
    }
    await route.fulfill({ contentType: mime[name], body: await readFile(path.join(dist, name)) });
  });
  await page.goto(origin + "/index.html");
  await expect(page.getByRole("combobox")).toHaveCount(1);
});

test("keyboard trial: incomplete, mismatch, retry, success, edit, reset and help", async ({ page }) => {
  const options = page.getByRole("navigation", { name: "問題を選ぶ" }).getByRole("button");
  const gate = page.getByRole("combobox", { name: /^G1/ });
  const check = page.getByRole("button", { name: "判定する" });
  const status = page.getByRole("status");
  const results = page.locator("tbody tr");
  await expect(page.getByRole("img", { name: "基本の配線の回路図" })).toBeVisible();
  for (const [i, pair] of ["00", "01", "10", "11"].entries()) {
    await expect(results.nth(i).locator("td").nth(0)).toHaveText(pair[0]);
    await expect(results.nth(i).locator("td").nth(1)).toHaveText(pair[1]);
  }
  for (const control of [options.nth(0), options.nth(1), options.nth(2), gate, check]) {
    await page.keyboard.press("Tab");
    await expect(control).toBeFocused();
  }
  await page.keyboard.press("Enter");
  await expect(status).toContainText("未選択のゲートがあります");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("End");
  await expect(gate).toHaveValue("OR");
  await expect(results.locator("td:nth-child(4)")).toHaveText(["0", "1", "1", "1"]);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(status).toContainText("4行中2行が一致");
  await expect(results.locator("td:last-child")).toHaveText(["一致", "不一致", "不一致", "一致"]);
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("ArrowUp");
  await expect(gate).toHaveValue("AND");
  await expect(results.locator("td:nth-child(4)")).toHaveText(["0", "0", "0", "1"]);
  await expect(status).toContainText("編集中");
  await expect(results.locator("td:last-child")).toHaveText(Array(4).fill("未判定"));
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(status).toContainText("クリア");
  await expect(results.locator("td:last-child")).toHaveText(Array(4).fill("一致"));
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("End");
  await expect(status).toContainText("編集中");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "リセット" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(gate).toHaveValue("");
  await expect(status).toContainText("リセットしました");
  await page.keyboard.press("Tab");
  await expect(page.locator("summary")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/1つの値を反転するので/)).toBeVisible();
});

test("multi-slot circuits at 320px: paths, arity, fresh trials, long labels and target sizes", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 750 });
  for (const [title, choices] of [
    ["反転の経路", ["AND", "NOT", "AND"]],
    ["分岐と合流", ["OR", "AND", "NOT", "AND"]],
  ]) {
    const choose = page.getByRole("button", { name: new RegExp(title) });
    await choose.focus();
    await page.keyboard.press("Enter");
    await expect(choose).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("status")).toContainText(title);
    await expect(page.getByRole("list", { name: "信号の経路" })).toBeVisible();
    for (const [index, choice] of choices.entries()) {
      const control = page.getByRole("combobox", { name: new RegExp("^G" + (index + 1)) });
      await expect(control).toHaveValue("");
      const options = await control.locator("option").allTextContents();
      expect(options).toEqual(choice === "NOT" ? ["未選択", "NOT"] : ["未選択", "AND", "OR"]);
      await control.selectOption(choice);
    }
    await page.getByRole("button", { name: "判定する" }).click();
    await expect(page.getByRole("status")).toContainText("4行すべて");
  }
  await page.locator(".slot-path").first().evaluate(label => { label.textContent += "長い入力信号名".repeat(12); });
  await page.locator(".puzzle-picker button span:last-child").last().evaluate(label => { label.textContent += "longlabel".repeat(8); });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  for (const control of await page.locator("button,select,summary").all()) {
    const box = await control.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
});
