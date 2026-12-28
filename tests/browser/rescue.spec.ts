import { test, expect } from "@playwright/test";
const path = "/numpad/10-key-typing-games/save-the-penguin/";
test("rescue round uses physical keypad, pauses, scores at impact and saves through replay", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(() => {
    // Observe the actual Web Audio loop independently of the button labels.
    const start = AudioBufferSourceNode.prototype.start;
    const stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (!this.loop && this.buffer?.sampleRate === this.context.sampleRate) {
        const data = document.documentElement.dataset;
        data.recordedCues = String(Number(data.recordedCues ?? 0) + 1);
        data.recordedCueState = document.querySelector(".rescue")?.getAttribute("data-state") ?? "";
      }
      if (this.loop) document.documentElement.dataset.musicPlaying = "yes";
      else
        document.documentElement.dataset.lastEffect = String(performance.now());
      return start.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      if (this.loop) document.documentElement.dataset.musicPlaying = "no";
      return stop.apply(this, args);
    };
  });
  await page.goto(path);
  const stage = page.getByRole("region", { name: "Penguin rescue playfield" }),
    start = page.locator("#res-start"),
    root = page.locator(".rescue");
  await expect(start).toHaveText("Start game");
  await expect(page.locator(".rescue-strip")).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: "screenshots/rescue-ready.png" });
  await page.locator("#res-sound").click();
  await expect(page.locator("#res-sound")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(page.locator("#res-sound")).toHaveText("Sound off");
  await page.locator("#res-sound").click();
  await expect(page.locator("#res-sound")).toHaveText("Sound on");
  await page.locator("#res-music").click();
  const music = page.waitForResponse((r) => r.url().endsWith("floe-loop.ogg"));
  await start.click();
  await music;
  await expect(root).toHaveAttribute("data-state", "playing");
  const full = page.locator("#res-fullscreen");
  await full.click();
  await expect(full).toHaveText("Exit fullscreen");
  expect(await page.evaluate(() => document.fullscreenElement?.className)).toBe("rescue-console");
  await expect(stage).toBeFocused();
  await full.click();
  await expect(full).toHaveText("Fullscreen");
  await expect(stage).toBeFocused();
  await expect(page.locator("html")).toHaveAttribute(
    "data-music-playing",
    "yes",
  );
  await page.locator("#res-sound").click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-music-playing",
    "no",
  );
  const previousEffect = await page
    .locator("html")
    .getAttribute("data-last-effect");
  await page.locator("#res-sound").click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-music-playing",
    "yes",
  );
  await expect
    .poll(() => page.locator("html").getAttribute("data-last-effect"))
    .not.toBe(previousEffect);
  const code = (await page.locator("#res-targets").innerText()).trim();
  expect(code).toMatch(/^\d{2}$/);
  await page.keyboard.press("Digit1");
  await expect(page.locator("#res-feedback")).toContainText("numeric keypad");
  await stage.dispatchEvent("keydown", { key: "End", code: "Numpad1" });
  await expect(page.locator("#res-feedback")).toContainText("Num Lock");
  const key = (digit: string, repeat = false) =>
    stage.dispatchEvent("keydown", {
      key: digit,
      code: "Numpad" + digit,
      location: 3,
      repeat,
    });
  await key(String((+code[0] + 1) % 10));
  await expect(page.locator("#res-feedback")).toContainText("Miss");
  await key(code[0], true);
  await expect(page.locator("#res-targets")).toHaveText(code);
  await key(code[0]);
  await expect(page.locator("#res-targets")).toContainText("Locked");
  await page.screenshot({ path: "screenshots/rescue-playing.png" });
  await page.keyboard.press("Escape");
  await expect(root).toHaveAttribute("data-state", "paused");
  await key(code[1]);
  await expect(page.locator("#res-score")).toHaveText("0");
  await start.click();
  await key(code[1]);
  await expect(page.locator("#res-score")).not.toHaveText("0");
  const points = await page.locator("#res-score").innerText();
  await expect(root).toHaveAttribute("data-state", "sinking", {
    timeout: 80000,
  });
  await expect(page.locator("#res-lives")).toHaveText("0 / 3");
  await expect(start).toBeHidden();
  await page.waitForTimeout(850);
  await page.screenshot({ path: "screenshots/rescue-floe-break.png" });
  await expect(start).toHaveText("Play again");
  await expect(page.locator("html")).toHaveAttribute("data-recorded-cues","1");
  await expect(page.locator("html")).toHaveAttribute("data-recorded-cue-state","sinking");
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(page.locator(".rescue-hud")).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: "screenshots/rescue-results.png" });
  await expect(page.locator("#res-results")).toContainText("66.7%");
  await expect(page.locator("#res-best")).toHaveText(points);
  await start.click();
  await expect(root).toHaveAttribute("data-state", "countdown");
  await expect(page.locator("#res-score")).toHaveText("0");
  await page.reload();
  await expect(page.locator("#res-best")).toHaveText(points);
  await expect(page.locator("#res-music")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(errors).toEqual([]);
});
