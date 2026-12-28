import { test, expect } from "@playwright/test";
import { Round } from "../../src/categories/numpad/round";
test("five consecutive clears trigger one milestone reward", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (args[2] === 0.54) {
        const data = document.documentElement.dataset;
        data.rewards = String(Number(data.rewards ?? 0) + 1);
      }
      return start.apply(this, args);
    };
  });
  const round = new Round("digit-strike", "arcade", 0, 9);
  await page.goto("/numpad/10-key-typing-games/digit-strike/?seed=9");
  await page.locator("#start").click();
  await expect(page.locator("#overlay")).toBeHidden({ timeout: 25000 });
  for (let i = 0; i < 5; i++) {
    const digit = round.targets[0].code;
    round.input(digit);
    await page.locator("#arena").dispatchEvent("keydown", {
      key: digit,
      code: "Numpad" + digit,
      location: 3,
    });
    await expect(page.locator("#score")).toHaveText("Score " + round.score);
  }
  await expect(page.locator("html")).toHaveAttribute("data-rewards", "1");
});
test("Strike locks multi-digit targets, scores immediately and plays impact after release", async ({
  page,
}) => {
  const errors: string[] = [],
    requests: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => requests.push(r.url()));
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const log = document.documentElement.dataset;
      if (this.loop && this.buffer?.duration === 4) log.engine = "running";
      if (args[2] === 0.145) log.release = String(performance.now());
      if (args[2] === 0.32) log.impact = String(performance.now());
      return start.apply(this, args);
    };
    const stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.stop = function (...args) {
      if (this.loop && this.buffer?.duration === 4)
        document.documentElement.dataset.engine = "stopped";
      return stop.apply(this, args);
    };
  });
  await page.goto("/numpad/10-key-typing-games/digit-strike/?seed=11");
  for (const [width, height] of [
    [1366, 768],
    [1440, 900],
    [1920, 1080],
    [2560, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator("#start")).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#strike-mixer")).toBeInViewport({ ratio: 1 });
  }
  expect(
    requests.filter((url) => url.includes("/art/strike/audio/")),
  ).toHaveLength(0);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.locator("#level").selectOption("1");
  await page.locator("#start").click();
  await expect(page.locator("#overlay")).toBeHidden({ timeout: 25000 });
  await expect(page.locator("html")).toHaveAttribute("data-engine", "running");
  const r = new Round("digit-strike", "arcade", 1, 11),
    code = r.targets[0].code;
  const key = async (k: string) =>
    page
      .locator("#arena")
      .dispatchEvent("keydown", { key: k, code: "Numpad" + k, location: 3 });
  await key(code[0]);
  await expect(page.locator("#notice")).toHaveText("Target locked");
  await page.screenshot({ path: "screenshots/strike-jet.png" });
  await key(code[1]);
  await expect(page.locator("#score")).toHaveText("Score 200");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          Number(document.documentElement.dataset.impact) -
          Number(document.documentElement.dataset.release),
      ),
    )
    .toBeGreaterThan(60);
  await page.locator("#strike-mixer summary").click();
  await expect(page.locator("#message")).toHaveText("Paused");
  await expect(page.locator("html")).toHaveAttribute("data-engine", "stopped");
  await page.locator("#strike-engine").focus();
  await page.keyboard.press("Home");
  await page.locator("#strike-music").focus();
  await page.keyboard.press("Home");
  for (let i = 0; i < 13; i++) await page.keyboard.press("ArrowRight");
  await page.locator("#strike-mute").click();
  await expect(page.locator("#strike-mute")).toHaveText("Sound off");
  await page.reload();
  await page.locator("#strike-mixer summary").click();
  await expect(page.locator("#strike-music")).toHaveValue("13");
  await expect(page.locator("#strike-engine")).toHaveValue("0");
  await expect(page.locator("#strike-mute")).toHaveText("Sound off");
  expect(errors).toEqual([]);
});
