import { test, expect } from "@playwright/test";
import {
  cabinetGames,
  games,
  gamePath,
  publishedPaths,
} from "../../src/config";
test("category navigation, breadcrumbs, bookmarks and saved scores", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const origin = await page
    .locator('link[rel="canonical"]')
    .getAttribute("href");
  expect(origin).toBeTruthy();
  await page.evaluate(() =>
    localStorage.setItem(
      "numpad-arcade.v1",
      JSON.stringify({ version: 1, best: { "digit-strike": 700 } }),
    ),
  );
  await page.reload();
  await page.goto("/stats/");
  await expect(
    page.locator('[data-stats-game="digit-strike"] [data-stat="best"]'),
  ).toHaveText("700");
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Game categories" })
    .getByRole("link", { name: "Numpad games" })
    .click();
  await expect(page).toHaveURL(/\/numpad\/$/);
  await page
    .getByRole("link", { name: `Browse ${games.length} games` })
    .click();
  await expect(page).toHaveURL(/\/numpad\/10-key-typing-games\/$/);
  await expect(page.locator(".game-card")).toHaveCount(games.length);
  const collection = "/numpad/10-key-typing-games/";
  const oldCollection = await request.get("/numpad/games/", {
    maxRedirects: 0,
  });
  expect(oldCollection.status()).toBe(308);
  expect(oldCollection.headers().location).toBe(collection);
  for (const game of games) {
    const hasLegacyPath = cabinetGames.some(
      (cabinet) => cabinet.id === game.id,
    );
    for (const prefix of hasLegacyPath ? ["/games/", "/numpad/games/"] : []) {
      const old = await request.get(prefix + game.id + "/?seed=9", {
        maxRedirects: 0,
      });
      expect(old.status()).toBe(308);
      expect(old.headers().location).toBe(gamePath(game) + "?seed=9");
    }
    await page.goto(collection);
    await page
      .getByRole("link", { name: "Play " + game.name, exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(gamePath(game) + "$"));
    await page.reload();
    await expect(
      page.getByRole("heading", { name: game.name, exact: true, level: 1 }),
    ).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(collection + "$"));
    await page.goForward();
    await expect(page).toHaveURL(new RegExp(gamePath(game) + "$"));
    if (hasLegacyPath) await page.goto("/games/" + game.id + "/");
    await expect(page).toHaveURL(new RegExp(gamePath(game) + "$"));
    await expect(
      page.getByRole("navigation", { name: "Breadcrumb" }),
    ).toContainText(game.name);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new URL(gamePath(game), origin!).href,
    );
  }
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(
    [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)]
      .map((m) => new URL(m[1]).pathname)
      .sort(),
  ).toEqual([...publishedPaths].sort());
  expect((await request.get("/programming/")).status()).toBe(404);
  expect((await page.goto("/programming/"))?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  await expect(
    page.getByRole("link", { name: "Browse games" }),
  ).toHaveAttribute("href", "/#games");
});
