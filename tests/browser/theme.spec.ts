import { expect, test } from "@playwright/test";
import { games, gamePath } from "../../src/config";

test("dark mode changes real surfaces and persists across site navigation", async ({
  page,
}) => {
  const theme = page.getByRole("button", { name: "Dark mode" });
  await page.goto("/");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(255, 245, 229)",
  );
  await expect(theme).toHaveAttribute("aria-pressed", "false");
  await theme.click();
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(20, 22, 39)",
  );
  await expect(theme).toHaveAttribute("aria-pressed", "true");
  await expect(theme).toHaveAttribute("title", "Switch to light mode");

  for (const [path, surface] of [
    ["/", ".game-card"],
    ["/numpad/", ".discovery-callout"],
    ["/numpad/10-key-typing-games/", ".game-card"],
    ["/how-to-play/#home-row", ".home-row-guide"],
    ["/stats/", ".stats-panel"],
    ["/about/", ".practice-card"],
    ["/privacy/", ".policy-card"],
    ...games.map((game) => [
      gamePath(game),
      game.id === "altitude-rush" ? ".side-card--log" : ".game-sidebar",
    ]),
  ]) {
    await page.goto(path);
    await expect(theme).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      "rgb(20, 22, 39)",
    );
    await expect(page.locator(surface).first()).toHaveCSS(
      "background-color",
      "rgb(32, 36, 59)",
    );
  }

  await page.goto("/privacy/");
  await theme.click();
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(255, 245, 229)",
  );
  await page.goto("/stats/");
  await expect(theme).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".stats-panel").first()).toHaveCSS(
    "background-color",
    "rgb(255, 253, 248)",
  );
});

test("the numpad routes and home-row guide fit on phones and desktops", async ({
  page,
}) => {
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 860 });
    await page.goto("/numpad/");
    await expect(
      page.getByRole("heading", { name: "Numpad typing", level: 1 }),
    ).toBeVisible();
    for (const path of [
      "/numpad/",
      "/numpad/10-key-typing-games/",
      "/how-to-play/#home-row",
    ]) {
      await page.goto(path);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
    await expect(page.locator("#home-row")).toBeInViewport();
    await expect(
      page.getByRole("heading", { name: "Find the home row" }),
    ).toBeVisible();
  }
});

test("About and Privacy fit the viewport and retain their main links", async ({
  page,
}) => {
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 860 });
    await page.goto("/about/");
    await expect(
      page.getByRole("heading", { name: "About GenZTyping.games", level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Explore the games" }),
    ).toHaveAttribute("href", "/#games");
    await expect(page.locator(".practice-card")).toHaveCount(3);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);

    await page.getByRole("link", { name: "Privacy", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Privacy and local data", level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Manage your data" }),
    ).toBeVisible();
    await expect(
      page.getByRole("main").getByRole("link", { name: "My Stats" }),
    ).toHaveAttribute("href", "/stats/");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});
