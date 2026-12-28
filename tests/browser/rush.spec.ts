import { expect, test } from "@playwright/test";
import { Round } from "../../src/categories/numpad/round";

test("Number Rush renders supplied race art and plays the correct sampled race cues", async ({
  page,
}) => {
  const errors: string[] = [],
    requests: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  page.on("request", (r) => requests.push(r.url()));
  await page.addInitScript(() => {
    const compressor = AudioContext.prototype.createDynamicsCompressor;
    AudioContext.prototype.createDynamicsCompressor = function () {
      const node = compressor.call(this);
      const analyser = this.createAnalyser();
      node.connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      let peak = 0;
      setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
        document.documentElement.dataset.racePeak = String(peak);
      }, 25);
      return node;
    };
    const start = AudioBufferSourceNode.prototype.start,
      stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const data = document.documentElement.dataset,
        time = this.buffer?.duration ?? 0;
      if (this.loop) data[time > 40 ? "raceMusic" : "raceEngine"] = "playing";
      else data.raceSamples = (data.raceSamples ?? "") + "," + time.toFixed(2);
      return start.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      if (this.loop) {
        document.documentElement.dataset[
          (this.buffer?.duration ?? 0) > 40 ? "raceMusic" : "raceEngine"
        ] = "stopped";
      }
      return stop.apply(this, args);
    };
  });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/numpad/10-key-typing-games/number-rush/?seed=11");
  const arena = page.locator("#arena"),
    root = page.locator("html");
  await expect(page.locator("#start")).toBeInViewport({ ratio: 1 });
  expect(
    requests.filter(
      (url) => url.includes("/art/rush/audio/") || url.endsWith("/engine.ogg"),
    ),
  ).toEqual([]);
  await page.getByLabel("Starting difficulty").selectOption("1");
  await page.locator("#start").click();
  await expect(page.locator("#overlay")).toBeHidden({ timeout: 25000 });
  await expect(root).toHaveAttribute("data-race-music", "playing");
  await expect(root).toHaveAttribute("data-race-engine", "playing");
  await expect(root).toHaveAttribute("data-race-samples", /,0\.16/);
  await expect(root).toHaveAttribute("data-race-samples", /,0\.65/);
  for (const texture of ["car", "rival", "road", "boost", "arch", "dash"])
    expect(
      requests.some((url) => url.endsWith("/art/rush/" + texture + ".webp")),
    ).toBe(true);

  const code = new Round("number-rush", "arcade", 1, 11).targets[0].code;
  const key = (digit: string) =>
    arena.dispatchEvent("keydown", {
      key: digit,
      code: "Numpad" + digit,
      location: 3,
    });
  await key(String((Number(code[0]) + 1) % 10));
  await expect(page.locator("#notice")).toContainText("Miss");
  await expect(root).toHaveAttribute(
    "data-race-samples",
    /,(0\.15|0\.17|0\.18|0\.20)/,
  );
  await key(code[0]);
  await expect(page.locator("#notice")).toHaveText("Accelerating");
  await expect(root).toHaveAttribute("data-race-samples", /,0\.31/);
  await key(code[1]);
  await expect(page.locator("#score")).toHaveText("Score 200");
  await expect(page.locator("#notice")).toHaveText("Boost!");
  await expect(root).toHaveAttribute("data-race-samples", /,0\.48/);
  const peak = Number(await root.getAttribute("data-race-peak"));
  expect(peak).toBeGreaterThan(0.01);
  expect(peak).toBeLessThan(1);
  console.log("Number Rush sampled mixed peak", peak);
  await page.screenshot({ path: "screenshots/number-rush-boost.png" });

  await page.locator("#rush-mixer summary").click();
  await expect(page.locator("#message")).toHaveText("Paused");
  await expect(root).toHaveAttribute("data-race-engine", "stopped");
  await expect(root).toHaveAttribute("data-race-music", "stopped");
  const music = page.getByLabel("Music", { exact: true });
  await music.focus();
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowLeft");
  await page.locator("#rush-mute").click();
  await expect(page.locator("#rush-mute")).toHaveText("Sound off");
  await page.reload();
  await page.locator("#rush-mixer summary").click();
  await expect(music).toHaveValue("99");
  await expect(page.locator("#rush-mute")).toHaveText("Sound off");
  expect(errors).toEqual([]);
});
