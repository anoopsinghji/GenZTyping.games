import Phaser from "phaser";
import { Round, type Target } from "../round";
import type { CabinetId } from "../../../config";
export async function mount(
  parent: HTMLElement,
  id: CabinetId,
  hooks: {
    impact?: (combo: number) => void;
    tick: (dt: number) => void;
    round: () => Round;
    effects: () => { motion: boolean; intensity: number };
  },
) {
  const strikeModule =
    id === "digit-strike" ? await import("./digit-strike") : undefined;
  const rushModule =
    id === "number-rush" ? await import("./number-rush") : undefined;
  const dropModule =
    id === "digit-drop" ? await import("./digit-drop") : undefined;
  const renderScale = Math.min(2, Math.max(1.5, devicePixelRatio));
  let strike:
    InstanceType<typeof import("./digit-strike").StrikeView> | undefined;
  let rush: InstanceType<typeof import("./number-rush").RushView> | undefined;
  let drop: InstanceType<typeof import("./digit-drop").DropView> | undefined;
  class Board extends Phaser.Scene {
    preload() {
      strikeModule?.preload(this);
      rushModule?.preload(this);
      dropModule?.preload(this);
    }
    create() {
      this.cameras.main.setZoom(renderScale).centerOn(450, 225);
      if (strikeModule)
        strike = new strikeModule.StrikeView(this, (combo) =>
          hooks.impact?.(combo),
        );
      if (rushModule) rush = new rushModule.RushView(this);
      if (dropModule) drop = new dropModule.DropView(this);
      ready();
    }
    update(_time: number, delta: number) {
      const dt = Math.min(delta / 1000, 0.07);
      hooks.tick(dt);
      const r = hooks.round(),
        fx = hooks.effects();
      strike?.draw(r, dt, fx);
      rush?.draw(r, dt, fx);
      drop?.draw(r, dt, fx);
    }
  }
  let ready!: () => void;
  const loaded = new Promise<void>((resolve) => (ready = resolve));
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width: Math.round(900 * renderScale),
    height: Math.round(450 * renderScale),
    backgroundColor: "#121620",
    audio: { noAudio: true },
    banner: false,
    transparent: id !== "number-rush",
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    scale: { mode: Phaser.Scale.FIT },
    scene: Board,
  });
  await loaded;
  return {
    feedback: (wrong: boolean) => {
      rush?.feedback(wrong);
      drop?.feedback(wrong);
    },
    shieldHit: () => strike?.shieldHit(),
    sleep: () => game.loop.sleep(),
    wake: () => game.loop.wake(),
    burst: (t: Target, award = 0) => {
      const { combo } = hooks.round();
      strike?.launch(t, award, combo);
      if (drop) {
        const fx = hooks.effects();
        drop.clear(t, award, combo, fx.motion && fx.intensity > 0);
      }
    },
    reset: () => {
      strike?.reset();
      rush?.reset();
      drop?.reset();
    },
    destroy: () => game.destroy(true),
  };
}
