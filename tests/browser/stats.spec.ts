import { test, expect } from "@playwright/test";
import { games, gamePath } from "../../src/config";
import { blank, storageKey } from "../../src/storage";
import type { Result } from "../../src/shared/session";

const profile = blank();
const when = Date.UTC(2026, 11, 23, 14);
function run(
  game: Result["game"],
  score: number,
  day: number,
  correct: number,
  wrong: number,
): Result {
  return {
    game,
    mode: "arcade",
    score,
    correct,
    wrong,
    seconds: 23,
    clears: 4,
    maxCombo: 3,
    reaction: 700,
    date: when + day * 86400000,
    place: game === "number-rush" ? 2 : 0,
  };
}
Object.assign(profile, {
  played: 42,
  correct: 804,
  wrong: 196,
  raceTime: 22.8,
  achievements: ["First round", "Clean sweep", "Chain reaction"],
  best: {
    "digit-strike": 1200,
    "number-rush": 800,
    "digit-drop": 450,
    "save-the-penguin": 0,
  },
  recent: [
    run("digit-strike", 1000, 3, 19, 1),
    run("number-rush", 800, 2, 20, 2),
    run("digit-drop", 450, 2, 8, 2),
    run("digit-strike", 720, 1, 8, 2),
    run("digit-drop", 250, 1, 6, 4),
    run("digit-strike", 0, 0, 0, 5),
    run("save-the-penguin", 0, 0, 0, 0),
  ],
});

test("My Stats displays real local rounds, filters the chart, and fits four screen widths", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  const raw = JSON.stringify(profile);
  await page.addInitScript(
    ({ key, value }) => localStorage.setItem(key, value),
    { key: storageKey, value: raw },
  );
  await page.setViewportSize({ width: 1440, height: 980 });
  await page.goto("/stats/");
  await expect(
    page.getByRole("heading", { name: "My Stats", level: 1 }),
  ).toBeVisible();
  await expect(page.locator("#stats-rounds")).toHaveText("42");
  await expect(page.locator("#stats-accuracy")).toHaveText("80.4%");
  await expect(page.locator("#chart-dots span")).toHaveCount(3);
  await expect(page.locator("#chart-caption")).toContainText("Digit Strike");
  await expect(page.locator("#history li:visible")).toHaveCount(6);
  await page.getByRole("button", { name: "Show all 7 rounds" }).click();
  await expect(page.locator("#history li:visible")).toHaveCount(7);
  await page.getByRole("button", { name: "Show fewer rounds" }).click();
  for (const game of games)
    await expect(
      page.getByRole("link", { name: "Play " + game.name, exact: true }).last(),
    ).toHaveAttribute("href", gamePath(game));
  await expect(
    page.locator('[data-stats-game="number-rush"] [data-stat="latest"]'),
  ).toHaveText("22.8 s");
  await expect(
    page.locator('[data-stats-game="save-the-penguin"] [data-stat="best"]'),
  ).toHaveText("0");

  const metric = page.getByLabel("Metric", { exact: true });
  await metric.focus();
  await page.keyboard.press("End");
  await expect(metric).toHaveValue("accuracy");
  await page.getByText("View chart data", { exact: true }).click();
  await expect(page.locator("#chart-rows tr")).toHaveCount(3);
  await expect(page.locator("#chart-rows tr").first()).toContainText("0%");
  await expect(page.locator("#chart-rows tr").last()).toContainText("95%");
  await page
    .getByLabel("Game", { exact: true })
    .selectOption("save-the-penguin");
  await expect(page.locator("#progress-note")).toContainText(
    "no recorded key attempts",
  );
  await metric.selectOption("score");
  await expect(page.locator("#chart-dots span")).toHaveCount(1);
  await expect(page.locator("#chart-caption")).toContainText("0 pts");
  await page.getByLabel("Game", { exact: true }).selectOption("digit-strike");
  await page.getByText("View chart data", { exact: true }).click();
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1440, 1366, 768, 390]) {
    await page.setViewportSize({ width, height: 980 });
    await expect(page.locator("#chart-caption")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width === 1440 || width === 390)
      await page.screenshot({ path: "screenshots/my-stats-" + width + ".png" });
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".stats-game").first()).toHaveCSS(
    "transition-duration",
    "0s",
  );
  await page.getByRole("button", { name: "Dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!).played,
      storageKey,
    ),
  ).toBe(42);
  expect(errors).toEqual([]);
});

test("empty and unreadable profiles show honest states and keep original data", async ({
  page,
}) => {
  await page.goto("/stats/");
  await expect(page.locator("#stats-rounds")).toHaveText("0");
  await expect(page.locator("#stats-accuracy")).toHaveText("—");
  await expect(page.locator("#progress-note")).toContainText("No saved rounds");
  await expect(page.locator("#progress-content")).toBeHidden();
  await page.evaluate(
    (key) => localStorage.setItem(key, "malformed"),
    storageKey,
  );
  await page.reload();
  await expect(page.locator("#stats-storage")).toContainText(
    "couldn’t be read",
  );
  await expect(page.locator("#stats-rounds")).toHaveText("—");
  await expect(page.getByLabel("Game volume")).toBeDisabled();
  expect(
    await page.evaluate((key) => localStorage.getItem(key), storageKey),
  ).toBe("malformed");
});

test("blocked storage leaves game links available and settings disabled", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new DOMException("Blocked", "SecurityError");
    };
  });
  await page.goto("/stats/");
  await expect(page.locator("#stats-storage")).toContainText(
    "Browser storage is unavailable",
  );
  await expect(page.getByLabel("Reduce motion")).toBeDisabled();
  await expect(
    page.getByRole("link", { name: "Play Digit Drop", exact: true }),
  ).toBeVisible();
});

test("changing a setting preserves an older partial profile and its original results", async ({
  page,
}) => {
  const older = {
    version: 1,
    best: { "digit-drop": 0 },
    recent: [{ game: "digit-drop", score: 0, legacy: "keep" }],
    legacyField: 42,
  };
  await page.addInitScript(
    ({ key, value }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(value));
    },
    { key: storageKey, value: older },
  );
  await page.goto("/stats/");
  await expect(page.locator("#stats-storage")).toContainText(
    "Some saved statistics are missing",
  );
  await expect(
    page.locator('[data-stats-game="digit-drop"] [data-stat="rounds"]'),
  ).toHaveText("—");
  await page.getByLabel("Reduce motion").check();
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    storageKey,
  );
  expect(saved).toEqual({ ...older, prefs: { motion: true } });
});

test("show all rounds scrolls inside Recent activity without stretching the dashboard", async ({
  page,
}) => {
  await page.addInitScript(
    ({ key, value }) => localStorage.setItem(key, value),
    {
      key: storageKey,
      value: JSON.stringify({
        ...profile,
        recent: Array.from({ length: 30 }, (_, i) => ({
          ...profile.recent[0],
          date: when - i * 3600000,
        })),
      }),
    },
  );
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 960 });
    await page.goto("/stats/");
    const list = page.getByRole("list", { name: "Completed rounds" });
    const gamesSection = page.getByRole("heading", { name: "Your games" });
    const documentTop = () =>
      gamesSection.evaluate((el) => el.getBoundingClientRect().top + scrollY);
    const before = await documentTop();
    await page.getByRole("button", { name: "Show all 30 rounds" }).click();
    await expect(list.locator("li:visible")).toHaveCount(30);
    expect(await documentTop()).toBeLessThanOrEqual(before + 2);
    expect(await list.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(
      true,
    );
    await list.focus();
    await page.keyboard.press("End");
    await expect
      .poll(() =>
        list.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop),
      )
      .toBeLessThan(2);
    await page.getByRole("button", { name: "Show fewer rounds" }).click();
    await expect(list.locator("li:visible")).toHaveCount(6);
    expect(await list.evaluate((el) => el.scrollTop)).toBe(0);
  }
});
