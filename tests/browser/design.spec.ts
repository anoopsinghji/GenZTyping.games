import { test, expect } from "@playwright/test";
import { games, gamePath } from "../../src/config";

test("the floating header hides its wordmark and keeps navigation available", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [768, 1024],
    [390, 844],
    [320, 740],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator(".hero-visual img")).toBeVisible();
    const header = page.locator(".mast");
    const brand = header.getByRole("link", { name: "GenZTyping.games" });
    const wordmark = brand.locator("span");
    const tools = header.locator(".tools");
    const mainMenu = header.getByLabel("Main menu");
    const headerHeight = (await header.boundingBox())?.height;
    await expect(wordmark).toBeVisible();
    await expect(tools).toBeVisible();
    const lastControl =
      width < 861
        ? mainMenu
        : header.getByRole("button", { name: "Dark mode" });
    const controlRight = await lastControl.evaluate(
      (el) => el.getBoundingClientRect().right,
    );
    const row = header.locator(".mast-row");
    const full = (await row.boundingBox())!;
    expect(controlRight).toBeLessThan(full.x + full.width);
    await expect(header).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(header).toHaveCSS("border-bottom-width", "0px");
    await page.screenshot({
      path: "screenshots/home-" + width + "x" + height + ".png",
      animations: "disabled",
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    for (const g of games)
      await expect(
        page.locator(".game-card").getByText(g.name, { exact: true }),
      ).toBeVisible();
    await page.evaluate(() =>
      window.scrollTo({ top: 600, behavior: "instant" }),
    );
    await expect(header).toHaveClass(/is-compact/);
    await expect(brand).toBeInViewport();
    await expect(brand).toHaveAttribute("href", "/");
    await expect(wordmark).toBeHidden();
    await expect(tools).toBeVisible();
    if (width < 861) await expect(mainMenu).toBeVisible();
    else await expect(header.getByRole("navigation")).toBeVisible();
    expect(await header.boundingBox()).toMatchObject({
      y: 0,
      height: headerHeight,
    });
    await expect(row).toHaveCSS("height", "52px");
    expect((await row.boundingBox())!.width).toBeLessThan(full.width);

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(header).not.toHaveClass(/is-compact/);
    await expect(wordmark).toBeVisible();
    await expect(tools).toBeVisible();
    if (width < 861) await expect(mainMenu).toBeVisible();
    else await expect(header.getByRole("navigation")).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("hover, keyboard, touch menus, theme and local history", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#recent")).toBeHidden();
  const group = page.locator(".navgroup").first();
  const trigger = group.locator("summary");
  await trigger.hover();
  await expect(group).toHaveAttribute("open", "");
  await group.getByRole("link", { name: "All games" }).hover();
  await page.waitForTimeout(220);
  await expect(group).toHaveAttribute("open", "");
  const before = await page.locator(".hero").boundingBox();
  await page.mouse.move(1, 140);
  await expect(group).not.toHaveAttribute("open", "");
  expect(await page.locator(".hero").boundingBox()).toEqual(before);
  await page.evaluate(() => window.scrollTo({ top: 180, behavior: "instant" }));
  await expect(page.locator(".mast")).toHaveClass(/is-compact/);
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  await expect(group.getByRole("link", { name: "All games" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(group).not.toHaveAttribute("open", "");
  await page.getByRole("button", { name: "Dark mode" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/how-to-play/");
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.scrollTo({ top: 350, behavior: "instant" }));
  await expect(page.locator(".mast")).toHaveClass(/is-compact/);
  await expect(page.locator(".mast-row")).toHaveCSS(
    "background-color",
    "rgb(32, 36, 59)",
  );
  const themeToggle = page.getByRole("button", { name: "Dark mode" });
  await expect(themeToggle).toBeInViewport({ ratio: 1 });
  const themeBox = (await themeToggle.boundingBox())!;
  await page.mouse.click(
    themeBox.x + themeBox.width / 2,
    themeBox.y + themeBox.height / 2,
  );
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator(".mast")).toHaveClass(/is-compact/);
  const mobileMenu = page.getByLabel("Main menu");
  await expect(mobileMenu).toBeInViewport({ ratio: 1 });
  const menuBox = (await mobileMenu.boundingBox())!;
  await page.mouse.click(
    menuBox.x + menuBox.width / 2,
    menuBox.y + menuBox.height / 2,
  );
  await expect(page.locator(".mast")).toHaveClass(/is-compact/);
  await trigger.click();
  await group.getByRole("link", { name: "Digit Strike" }).click();
  await expect(page).toHaveURL(new RegExp(gamePath(games[0]) + "$"));
  await page.evaluate(() =>
    localStorage.setItem(
      "numpad-arcade.v1",
      JSON.stringify({
        version: 1,
        recent: [
          {
            game: "digit-strike",
            mode: "arcade",
            score: 100,
            correct: 1,
            wrong: 0,
            clears: 1,
            seconds: 3,
            maxCombo: 1,
            reaction: 120,
            date: 1,
            place: 0,
          },
        ],
      }),
    ),
  );
  await page.goto("/");
  await expect(page.locator("#recent a")).toHaveCount(1);
  await expect(page.locator("#recent a")).toHaveAttribute(
    "href",
    gamePath(games[0]),
  );
});

test("navigation works without JavaScript", async ({ browser }) => {
  const page = await browser.newPage({
    javaScriptEnabled: false,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  await page.goto("http://127.0.0.1:4410/");
  await page.getByLabel("Main menu").tap();
  const group = page.locator(".navgroup").nth(1);
  await group.locator("summary").tap();
  await group.getByRole("link", { name: "Numpad games", exact: true }).tap();
  await expect(page.locator(".game-card")).toHaveCount(games.length);
  await page.close();
});

test("thumbnail-led cards fit and open with the keyboard", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  for (const [width, columns] of [
    [1440, 4],
    [1366, 4],
    [768, 2],
    [390, 1],
  ]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/#games");
    const cards = page.locator(".game-card");
    await expect(cards).toHaveCount(games.length);
    expect(
      await page
        .locator(".cards")
        .evaluate(
          (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
        ),
    ).toBe(columns);
    for (const [index, game] of games.entries()) {
      const card = cards.nth(index);
      await card.scrollIntoViewIfNeeded();
      await expect(card).toHaveAttribute("href", gamePath(game));
      await expect(card.locator("h3")).toHaveText(game.name);
      await expect(card.locator("p")).toHaveCount(1);
      await expect(card.locator("a, button, .genre, .cardfoot")).toHaveCount(0);
      await expect
        .poll(() =>
          card
            .locator("img")
            .evaluate(
              (img: HTMLImageElement) =>
                img.complete &&
                img.naturalWidth > 0 &&
                img.currentSrc.includes("/art/library/"),
            ),
        )
        .toBe(true);
      expect(
        await card
          .locator("p")
          .evaluate(
            (el) =>
              el.getBoundingClientRect().height <=
              2 * parseFloat(getComputedStyle(el).lineHeight) + 1,
          ),
      ).toBe(true);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.locator("#games").scrollIntoViewIfNeeded();
    await page.screenshot({ path: "screenshots/library-" + width + ".png" });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#games");
  const first = page.locator(".game-card").first();
  await first.hover();
  await expect
    .poll(() =>
      first.locator("img").evaluate((el) => getComputedStyle(el).transform),
    )
    .not.toBe("none");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(first.locator("img")).toHaveCSS("transform", "none");
  await first.focus();
  await page.keyboard.press("Tab");
  const second = page.locator(".game-card").nth(1);
  await expect(second).toBeFocused();
  await expect(second).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(gamePath(games[1]) + "$"));
  expect(errors).toEqual([]);
});
