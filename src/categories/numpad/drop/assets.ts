export const dropDangerHeight = 4;
const art = "/art/drop/";
export const dropTextures = {
  block: art + "block.webp",
  locked: art + "locked.webp",
  warning: art + "warning.webp",
  platform: art + "platform.webp",
  clear: art + "clear.webp",
  flash: art + "flash.webp",
  combo: art + "combo.webp",
};
const dir = art + "audio/";
const bank = (name: string) =>
  [1, 2, 3].map((i) => `${dir}digit-drop-${name}-0${i}.flac`);
export const dropRecordings = {
  key: bank("keypress"),
  hit: bank("correct"),
  miss: bank("wrong-input"),
  clear: bank("block-clear"),
  combo: [1, 2, 3].map((tier) => `${dir}digit-drop-combo-tier${tier}.flac`),
  danger: [dir + "digit-drop-warning.flac"],
  ui: [dir + "digit-drop-ui-click.flac"],
  over: [dir + "digit-drop-game-over.flac"],
  music: [dir + "digit-drop-bgm-loop-112bpm.ogg"],
};
