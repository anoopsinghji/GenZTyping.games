import { test, expect } from "@playwright/test";
import { Round } from "../../src/categories/numpad/round";
import { cabinetGames, games, gamePath } from "../../src/config";
test("library works on desktop and mobile, sound and navigation persist", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const resources = await page.evaluate(() =>
    performance.getEntriesByType("resource").map((entry) => ({
      url: entry.name,
      bytes: (entry as PerformanceResourceTiming).encodedBodySize,
    })),
  );
  expect(resources.some((entry) => entry.url.includes("/engine."))).toBe(false);
  console.log(
    "Homepage resource bytes",
    resources.reduce((sum, entry) => sum + entry.bytes, 0),
  );
  await page.screenshot({ path: "screenshots/homepage.png", fullPage: true });
  await expect(page.locator(".game-card")).toHaveCount(games.length);
  await page.getByRole("link", { name: "Play Free" }).click();
  await expect(page).toHaveURL(/#games/);
  await expect(page.locator(".mast")).toHaveClass(/is-compact/);
  await page.getByRole("button", { name: "Toggle sound" }).click();
  await page.reload();
  await expect(page.locator("[data-sound-label]")).toHaveText("Sound off");
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "screenshots/mobile.png", fullPage: true });
  await page.locator(".game-card").first().click();
  await expect(page).toHaveURL(/digit-strike/);
  await page.getByRole("navigation", { name: "Related games" }).getByRole("link", { name: "Play Number Rush" }).click();
  await expect(page).toHaveURL(/number-rush/);
  expect(errors).toEqual([]);
});
for (const g of cabinetGames)
  test(
    g.name + " plays, pauses, restarts and records a completed round",
    async ({ page }) => {
      const errors: string[] = [];
      if (g.id === "number-rush") {
        await page.addInitScript(() => {
          const start = AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start = function (...args) {
            if (!this.loop && Math.abs((this.buffer?.duration ?? 0) - 1.4) < 0.001)
              document.documentElement.dataset.rushFinish = "played";
            return start.apply(this, args);
          };
        });
      }
      if (g.id === "digit-drop") {
        await page.addInitScript(() => {
          const start = AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start = function (...args) {
            const duration = this.buffer?.duration ?? 0;
            if (!this.loop && Math.abs(duration - 0.33) < 0.001)
              document.documentElement.dataset.dropWarning = "played";
            if (!this.loop && Math.abs(duration - 1.5) < 0.001)
              document.documentElement.dataset.dropOver = "played";
            return start.apply(this, args);
          };
        });
      }
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto(gamePath(g) + "?seed=9");
      await expect(page.locator("#start")).toBeInViewport({ ratio: 1 });
      await page.locator("#start").click();
      await expect(page.locator("#overlay")).toBeHidden({ timeout: 20000 });
      await page.keyboard.press("Digit1");
      await expect(page.locator("#notice")).toContainText("numeric keypad");
      const code = new Round(g.id, "arcade", 0, 9).targets[0].code;
      await page.locator("#arena").dispatchEvent("keydown", {
        key: String((Number(code) + 1) % 10),
        code: "Numpad" + ((Number(code) + 1) % 10),
        location: 3,
      });
      await expect(page.locator("#notice")).toContainText("Miss");
      await page.locator("#arena").dispatchEvent("keydown", {
        key: code,
        code: "Numpad" + code,
        location: 3,
      });
      await expect(page.locator("#score")).toHaveText("Score 100");
      await page.keyboard.press("Escape");
      await expect(page.locator("#message")).toHaveText("Paused");
      const timer = await page.locator("#timer").textContent();
      await page.waitForTimeout(1150);
      expect(await page.locator("#timer").textContent()).toBe(timer);
      await page.locator("#continue").click();
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await expect(page.locator("#message")).toHaveText("Paused");
      await page.locator("#continue").click();
      await page.locator("#restart").click();
      await page.locator("#restart").click();
      await page.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          value: true,
        });
        document.dispatchEvent(new Event("visibilitychange"));
        Reflect.deleteProperty(document, "hidden");
      });
      await expect(page.locator("#message")).toHaveText("Paused");
      await page.locator("#continue").click();
      await expect(page.locator("#score")).toHaveText("Score 0");
      await expect(page.locator("#overlay")).toBeHidden({ timeout: 15000 });
      await expect(page.locator("#timer")).toHaveText("0:04");
      await expect(page.locator("#arena canvas")).toBeInViewport({ ratio: 1 });
      const centerOffset = await page
        .locator("#surface canvas")
        .evaluate((canvas) => {
          const board = canvas.getBoundingClientRect();
          const surface = canvas.parentElement!.getBoundingClientRect();
          return Math.abs(
            board.left + board.width / 2 - surface.left - surface.width / 2,
          );
        });
      expect(centerOffset).toBeLessThanOrEqual(1);
      await expect(page.locator("#restart")).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => scrollY)).toBe(0);
      await page.screenshot({
        path: "screenshots/" + g.id + ".png",
        fullPage: false,
      });
      await page.locator("#arena").dispatchEvent("keydown", {
        key: code,
        code: "Numpad" + code,
        location: 3,
      });
      await expect(page.locator("#score")).toHaveText("Score 100");
      const fps = await page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            let frames = 0;
            const started = performance.now();
            function sample(now: number) {
              if (++frames >= 60)
                resolve(Math.round((frames * 1000) / (now - started)));
              else requestAnimationFrame(sample);
            }
            requestAnimationFrame(sample);
          }),
      );
      console.log(g.name, "active page animation frames per second", fps);
      await expect(page.locator("#continue")).toHaveText("Play again", {
        timeout: 180000,
      });
      await expect(page.locator("#results")).toContainText("Correct keys1");
      await expect(page.locator("#continue")).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => scrollY)).toBe(0);
      if (g.id === "digit-strike")
        await page.screenshot({ path: "screenshots/game-results-laptop.png" });
      if (g.id === "number-rush") {
        await expect(page.locator("html")).toHaveAttribute("data-rush-finish", "played");
        await expect(page.locator("#results")).toContainText("Place3/3");
        await page.screenshot({ path: "screenshots/number-rush-finish.png" });
      }
      if (g.id === "digit-drop") {
        await expect(page.locator("#resource")).toHaveText("Stack 6/6");
        await expect(page.locator("html")).toHaveAttribute("data-drop-warning", "played");
        await expect(page.locator("html")).toHaveAttribute("data-drop-over", "played");
        await page.screenshot({ path: "screenshots/digit-drop-finish.png" });
      }
      await page.locator("#continue").click();
      await expect(page.locator("#score")).toHaveText("Score 0");
      await page.goto("/stats/");
      await page.reload();
      await expect(page.locator("#achievements")).toContainText("First round");
      await expect(page.locator("#history")).toContainText(g.name);
      expect(errors).toEqual([]);
    },
  );
