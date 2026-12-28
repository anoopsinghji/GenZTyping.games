import { test, expect } from "@playwright/test";
import { games, gamePath } from "../../src/config";
import { altitudeRush } from "../../src/config/games";

test("the playfield and live stats adapt to desktop, mobile and landscape", async ({
  page,
}) => {
  for (const game of games.filter((entry) => entry.id !== altitudeRush.id)) {
    await page.goto(gamePath(game));
    const rescue = game.id === "save-the-penguin";
    const arena = page.locator(rescue ? ".rescue-stage" : "#arena");
    const start = page.locator(rescue ? "#res-start" : "#start");
    const sidebar = page.getByRole("complementary", { name: "Live stats" });
    for (const [width, height] of [
      [1920, 915],
      [1280, 720],
      [1366, 600],
      [390, 844],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await expect(start).toBeInViewport({ ratio: 1 });
      await expect(arena).toBeInViewport({ ratio: 1 });
      await expect(
        sidebar.locator(rescue ? "#res-score" : "#score"),
      ).toBeVisible();
      const arenaBox = (await arena.boundingBox())!;
      const sidebarBox = (await sidebar.boundingBox())!;
      const sideBySide = width >= 981 || (width >= 760 && height <= 500);
      if (sideBySide) {
        expect(sidebarBox.x).toBeGreaterThanOrEqual(
          arenaBox.x + arenaBox.width,
        );
        expect(Math.abs(sidebarBox.y - arenaBox.y)).toBeLessThan(2);
        await expect(sidebar).toBeInViewport({ ratio: 1 });
      } else {
        expect(sidebarBox.y).toBeGreaterThanOrEqual(
          arenaBox.y + arenaBox.height,
        );
        expect(Math.abs(sidebarBox.x - arenaBox.x)).toBeLessThan(2);
      }
      expect(
        await page
          .locator(".game-guide")
          .evaluate(
            (el) =>
              el.getBoundingClientRect().top >
              document.querySelector(".game-viewport")!.getBoundingClientRect()
                .bottom,
          ),
      ).toBe(true);
      await expect(page.locator(".crumbs")).toBeInViewport({ ratio: 1 });
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth && scrollY === 0,
        ),
      ).toBe(true);
      if (game.id === "digit-strike" && width === 1280)
        await page.screenshot({ path: "screenshots/game-entry-laptop.png" });
    }
  }
});

test("the sidebar controls and live stats remain available in fullscreen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/numpad/10-key-typing-games/digit-strike/");
  const sidebar = page.getByRole("complementary", { name: "Live stats" });
  const audio = sidebar.getByText("Audio", { exact: true });
  await audio.click();
  await expect(sidebar.getByRole("slider", { name: "Effects" })).toBeVisible();
  await audio.click();
  await sidebar.getByRole("button", { name: "Fullscreen" }).click();
  await expect(
    sidebar.getByRole("button", { name: "Exit fullscreen" }),
  ).toBeVisible();
  await expect(page.locator(".play-console:fullscreen")).toBeVisible();
  await expect(sidebar.locator("#score")).toBeInViewport({ ratio: 1 });
  await sidebar.getByRole("button", { name: "Exit fullscreen" }).click();
  await expect(page.locator(".play-console:fullscreen")).toHaveCount(0);
});

test("each game has its own guide below play with keyboard-accessible FAQs", async ({
  page,
}) => {
  const questions = new Set<string>();
  const sharedGuides = games.filter((game) => game.id !== altitudeRush.id);
  for (const game of sharedGuides) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(gamePath(game));
    const guide = page.locator(".game-guide");
    if (game.id !== "save-the-penguin") {
      await expect(guide.locator(":scope > section").first()).toHaveClass(
        "guide-settings",
      );
      await expect(guide.getByLabel("Session")).toBeVisible();
    }
    const related = guide.getByRole("navigation", { name: "Related games" });
    await expect(related.locator(".game-card")).toHaveCount(games.length - 1);
    const relatedArt = related.locator(".art img").first();
    await relatedArt.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        relatedArt.evaluate(
          (img: HTMLImageElement) =>
            img.complete &&
            img.currentSrc.includes("/art/library/") &&
            img.getBoundingClientRect().width > 200,
        ),
      )
      .toBe(true);
    await expect(
      guide.getByRole("heading", { name: game.name, exact: true, level: 1 }),
    ).toBeVisible();
    expect(
      await guide.evaluate(
        (el) =>
          el.getBoundingClientRect().top >=
          document.querySelector(".game-viewport")!.getBoundingClientRect()
            .bottom,
      ),
    ).toBe(true);
    await expect(guide.locator(".guide-steps li")).toHaveCount(3);
    const faq = guide.locator("details").first();
    const question = faq.locator("summary");
    questions.add(await question.innerText());
    await question.focus();
    await page.keyboard.press("Enter");
    await expect(faq.locator("p")).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(faq.locator("p")).toBeHidden();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    if (game.id === "digit-strike") {
      await page.setViewportSize({ width: 1440, height: 960 });
      await page.evaluate(() =>
        window.scrollTo({
          top:
            document.querySelector(".game-guide")!.getBoundingClientRect().top +
            scrollY -
            80,
          behavior: "instant",
        }),
      );
      await page.screenshot({ path: "screenshots/digit-strike-guide.png" });
    }
  }
  expect(questions.size).toBe(sharedGuides.length);
});
