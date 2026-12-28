const art = "/art/rush/";
export const rushTextures = {
  sunset: art + "sunset.webp",
  road: art + "road.webp",
  car: art + "car.webp",
  rival: art + "rival.webp",
  boost: art + "boost.webp",
  arch: art + "arch.webp",
  dash: art + "dash.webp",
};
const audio = art + "audio/";
const variations = (name: string) =>
  [1, 2, 3].map((i) => `${audio}number-rush-${name}-0${i}.flac`);
export const rushRecordings = {
  keypress: variations("keypress"),
  accelerate: variations("accelerate"),
  wrong: variations("wrong-input"),
  boost: variations("boost"),
  countdown: [audio + "number-rush-countdown-tick.flac"],
  start: [audio + "number-rush-race-start.flac"],
  finish: [audio + "number-rush-race-finish.flac"],
  engine: [art + "engine.ogg"],
  music: [audio + "number-rush-bgm-loop-ogg.ogg"],
};
