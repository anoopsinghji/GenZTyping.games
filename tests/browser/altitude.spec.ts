import { expect, test } from "@playwright/test";
import { gamePath } from "../../src/config";
import { altitudeRush } from "../../src/config/games";
import { storageKey } from "../../src/storage";
import { flightLogKey } from "../../src/categories/numpad/altitude/storage";

const route = gamePath(altitudeRush);

test("Altitude Rush keeps the full arena and flight controls in view on short screens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto(route);
  const flightDeck = page.locator("altitude-rush-game");
  await expect(
    flightDeck.getByRole("link", { name: /GenZTyping.games/i }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toBeVisible();
  const arena = flightDeck.locator("#arena-stage");
  const start = flightDeck.getByRole("button", { name: /Start Flight/ });
  await expect(arena).toBeInViewport({ ratio: 1 });
  await expect(start).toBeInViewport({ ratio: 1 });
  await start.click();
  const bank = flightDeck.locator("#bank-btn");
  const code = flightDeck.locator("#flight-code-pill");
  for (const viewport of [
    { width: 1280, height: 600 },
    { width: 1366, height: 768 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(arena).toBeInViewport({ ratio: 1 });
    await expect(bank).toBeInViewport({ ratio: 1 });
    await expect(code).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => scrollY)).toBe(0);
  }
});

test("Altitude Rush banks a numpad flight and appears in platform history", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/#games");
  await page
    .getByRole("link", { name: "Play Altitude Rush", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(route + "$"));
  const flightDeck = page.locator("altitude-rush-game");
  await expect(
    flightDeck.getByRole("heading", { name: "Altitude Rush", exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("navigation", { name: "Related games" })
      .locator(".game-card"),
  ).toHaveCount(4);
  await expect(
    flightDeck.getByText("What if my laptop has no numpad?"),
  ).toBeVisible();

  const start = flightDeck.getByRole("button", { name: /Start Flight/ });
  await page.locator("[data-mute]").click();
  await expect(flightDeck.locator("#mute-btn")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await flightDeck.locator("#mute-btn").click();
  await expect(page.locator("[data-mute]")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await flightDeck
    .locator("#menu-overlay")
    .getByRole("button", { name: /Rookie/ })
    .click();
  await start.click();
  const code = flightDeck.locator("#code-digits .code-digit");
  await expect(code.first()).toBeVisible({ timeout: 15000 });
  const digits = await code.allTextContents();
  for (const digit of digits) await page.keyboard.press("Numpad" + digit);
  await page.keyboard.press("NumpadEnter");
  await expect(flightDeck.locator("#results-overlay")).toBeVisible({
    timeout: 15000,
  });
  await expect(flightDeck.locator("#results-title")).toHaveText(
    "Smooth Landing!",
  );
  await expect(flightDeck.locator("#res-codes")).toHaveText("1");
  await expect(flightDeck.locator("#res-digits")).toHaveText(
    String(digits.length),
  );

  const profile = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    storageKey,
  );
  expect(profile.recent).toHaveLength(1);
  expect(profile.recent[0]).toMatchObject({
    game: altitudeRush.id,
    correct: digits.length,
    wrong: 0,
    clears: 1,
  });
  expect(profile.best[altitudeRush.id]).toBeGreaterThan(0);
  await page.reload();
  await expect(flightDeck.locator("#menu-best-score")).toHaveText(
    String(profile.best[altitudeRush.id]),
  );
  await page.goto("/");
  await expect(
    page.locator("#recent").getByRole("link", { name: /Altitude Rush/ }),
  ).toHaveAttribute("href", route);
  await page.goto("/stats/");
  await expect(
    page.locator('[data-stats-game="altitude-rush"] [data-stat="best"]'),
  ).toHaveText(String(profile.best[altitudeRush.id]));
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("#reset").click();
  expect(
    await page.evaluate((key) => localStorage.getItem(key), flightLogKey),
  ).toBeNull();
  expect(errors).toEqual([]);
});

test.describe("Altitude Rush touch controls", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });

  test("a phone can complete a code and bank with the on-screen keypad", async ({
    page,
  }) => {
    await page.goto(route);
    const flightDeck = page.locator("altitude-rush-game");
    await expect(flightDeck).toHaveAttribute("data-reduce-motion", "");
    await flightDeck.getByRole("button", { name: /Start Flight/ }).tap();
    const code = flightDeck.locator("#code-digits .code-digit");
    await expect(code.first()).toBeVisible({ timeout: 15000 });
    const keypad = flightDeck.locator(".mobile-numpad-wrap");
    for (const digit of await code.allTextContents()) {
      await keypad
        .getByRole("button", { name: "Digit " + digit, exact: true })
        .tap();
    }
    await keypad.getByRole("button", { name: "Bank and Land" }).tap();
    await expect(flightDeck.locator("#results-overlay")).toBeVisible({
      timeout: 15000,
    });
    await expect(flightDeck.locator("#results-title")).toHaveText(
      "Smooth Landing!",
    );
    await expect(flightDeck.locator("#res-codes")).toHaveText("1");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  });
});
