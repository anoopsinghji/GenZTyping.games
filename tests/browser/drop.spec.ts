import { test, expect } from "@playwright/test";
import { Round } from "../../src/categories/numpad/round";

test("Digit Drop uses its crystal pack and plays sampled input and clear feedback", async ({
  page,
}) => {
  const failures: string[] = [];
  const requests: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400) failures.push(response.url());
  });
  page.on("request", (request) => requests.push(request.url()));
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    const stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const data = document.documentElement.dataset;
      if (this.loop) data.dropMusic = "playing";
      else
        data.dropCues =
          (data.dropCues ?? "") + "," + (this.buffer?.duration ?? 0).toFixed(3);
      return start.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      if (this.loop) document.documentElement.dataset.dropMusic = "stopped";
      return stop.apply(this, args);
    };
    const compressor = AudioContext.prototype.createDynamicsCompressor;
    AudioContext.prototype.createDynamicsCompressor = function () {
      const node = compressor.call(this),
        analyser = this.createAnalyser();
      node.connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      let peak = 0;
      setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
        document.documentElement.dataset.dropPeak = String(peak);
      }, 25);
      return node;
    };
  });
  const url = "/numpad/10-key-typing-games/digit-drop/?seed=11";
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(url);
  const arena = page.locator("#arena"),
    root = page.locator("html");
  await expect(page.locator("#start")).toBeInViewport({ ratio: 1 });
  expect(requests.filter((url) => url.includes("/audio/"))).toEqual([]);
  await page.getByLabel("Starting difficulty").selectOption("1");
  await page.locator("#start").click();
  await expect(page.locator("#overlay")).toBeHidden({ timeout: 25000 });
  await expect(root).toHaveAttribute("data-drop-music", "playing");
  const r = new Round("digit-drop", "arcade", 1, 11);
  const code = r.targets[0].code;
  const key = (digit: string) =>
    arena.dispatchEvent("keydown", {
      key: digit,
      code: "Numpad" + digit,
      location: 3,
    });
  await key(String((Number(code[0]) + 1) % 10));
  await expect(root).toHaveAttribute("data-drop-cues", /,0\.140/);
  await key(code[0]);
  await expect(page.locator("#notice")).toHaveText("Target locked");
  await expect(root).toHaveAttribute("data-drop-cues", /,0\.078/);
  await expect(root).toHaveAttribute("data-drop-cues", /,0\.095/);
  await page.screenshot({ path: "screenshots/digit-drop-lock.png" });
  await key(code[1]);
  await expect(page.locator("#score")).toHaveText("Score 200");
  await expect(root).toHaveAttribute("data-drop-cues", /,0\.300/);
  const peak = Number(await root.getAttribute("data-drop-peak"));
  expect(peak).toBeGreaterThan(0.01);
  expect(peak).toBeLessThan(1);
  console.log("Digit Drop sampled mixed peak", peak);
  for (const picture of [
    "block",
    "locked",
    "warning",
    "clear",
    "combo",
    "platform",
  ])
    expect(
      requests.filter((url) => url.endsWith("/art/drop/" + picture + ".webp")),
    ).toHaveLength(1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator("#drop-mixer summary").click();
  await expect(page.locator("#message")).toHaveText("Paused");
  await expect(root).toHaveAttribute("data-drop-music", "stopped");
  const music = page.getByLabel("Music", { exact: true });
  await music.focus();
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowLeft");
  await page.locator("#drop-mute").click();
  await expect(page.locator("#drop-mute")).toHaveText("Sound off");
  await page.reload();
  await page.locator("#drop-mixer summary").click();
  await expect(music).toHaveValue("99");
  await expect(page.locator("#drop-mute")).toHaveText("Sound off");
  expect(failures).toEqual([]);
});

test("five quick clears use the static reduced-motion impact and reward the milestone once", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const sourceStart = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (!this.loop && Math.abs((this.buffer?.duration ?? 0) - 0.44) < 0.001) {
        const data = document.documentElement.dataset;
        data.dropCombo = String(Number(data.dropCombo ?? 0) + 1);
      }
      return sourceStart.apply(this, args);
    };
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (
      image,
      ...args: number[]
    ) {
      // Phaser decodes these via blob URLs. The static impact is the only
      // 192 px square texture in the scene.
      if (
        image instanceof HTMLImageElement &&
        image.naturalWidth === 192 &&
        image.naturalHeight === 192
      )
        document.documentElement.dataset.dropStaticFlash = "shown";
      return Reflect.apply(draw, this, [image, ...args]);
    };
  });
  const model = new Round("digit-drop", "arcade", 0, 9);
  await page.goto("/numpad/10-key-typing-games/digit-drop/?seed=9");
  await page.locator("#start").click();
  await expect(page.locator("#overlay")).toBeHidden({ timeout: 25000 });
  const arena = page.locator("#arena");
  for (let i = 0; i < 5; i++) {
    const code = model.targets[0].code;
    await arena.dispatchEvent("keydown", {
      key: code,
      code: "Numpad" + code,
      location: 3,
    });
    model.input(code);
    await expect(page.locator("#score")).toHaveText("Score " + model.score);
  }
  await expect(page.locator("html")).toHaveAttribute(
    "data-drop-static-flash",
    "shown",
  );
  await expect(page.locator("html")).toHaveAttribute("data-drop-combo", "1");
});
