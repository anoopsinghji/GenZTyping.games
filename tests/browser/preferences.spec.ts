import { expect, test } from "@playwright/test";
import { Round } from "../../src/categories/numpad/round";

test("preferences, regional decimals, repeat filtering and confirmed reset", async ({
  page,
}) => {
  await page.goto("/stats/");
  await page.getByLabel("Reduce motion").check();
  await page.getByLabel("Game volume").focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowRight");
  await page.reload();
  await expect(page.getByLabel("Reduce motion")).toBeChecked();
  await expect(page.getByLabel("Game volume")).toHaveValue("0.05");

  await page.goto("/numpad/10-key-typing-games/number-rush/?seed=12");
  await page.getByLabel("Starting difficulty").selectOption("4");
  await page.getByLabel("Session").selectOption("daily");
  await expect(page.getByLabel("Starting difficulty")).toBeDisabled();
  await expect(page.getByLabel("Starting difficulty")).toHaveValue("1");
  await page.getByLabel("Session").selectOption("practice");
  await page.locator("#start").click();
  await expect(page.locator("#overlay")).toBeHidden({ timeout: 20000 });
  const code = new Round("number-rush", "practice", 4, 12).targets[0].code;
  const arena = page.locator("#arena");
  await arena.dispatchEvent("keydown", {
    key: "Home",
    code: "Numpad7",
    location: 3,
  });
  await expect(page.locator("#notice")).toContainText("Enable Num Lock");
  await arena.dispatchEvent("keydown", {
    key: code[0],
    code: "Numpad" + code[0],
    repeat: true,
    location: 3,
  });
  for (const key of code) {
    await arena.dispatchEvent("keydown", {
      key: key === "." ? "," : key,
      code: key === "." ? "NumpadDecimal" : "Numpad" + key,
      location: 3,
    });
  }
  await expect(page.locator("#score")).toHaveText("Score 500");
  await page.goto("/stats/");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.locator("#reset").click();
  await expect(page.getByLabel("Reduce motion")).toBeChecked();
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("#reset").click();
  await expect(page.getByLabel("Reduce motion")).not.toBeChecked();
  await expect(page.getByLabel("Game volume")).toHaveValue("0.45");
});
