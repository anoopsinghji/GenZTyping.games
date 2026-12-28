import type { CategoryId } from "./categories";
export const cabinetGames = [
  {
    id: "digit-strike",
    category: "numpad" satisfies CategoryId,
    icon: "cross",
    name: "Digit Strike",
    genre: "Space shooter",
    color: "#c7a6ff",
    pace: "Steady",
    bars: 1,
    desc: "Blast incoming ships by typing their codes. Keep your combo alive across the stars.",
    guide:
      "Type the code on an incoming ship. The lowest matching ship locks first. Purple scouts move faster, and gold supply ships restore a shield.",
    goal: "Survive the waves",
    resource: "Shields",
  },
  {
    id: "number-rush",
    category: "numpad" satisfies CategoryId,
    icon: "bolt",
    name: "Number Rush",
    genre: "Arcade racing",
    color: "#ffad87",
    pace: "Fast",
    bars: 3,
    desc: "Type to accelerate, chain boosts, and race your rivals to the finish line.",
    guide:
      "Type the dashboard code to accelerate. Finish a code for a boost. Every mistake costs speed. Beat the two rival cars across 1,200 metres.",
    goal: "Finish the race",
    resource: "Speed",
  },
  {
    id: "digit-drop",
    category: "numpad" satisfies CategoryId,
    icon: "stack",
    name: "Digit Drop",
    genre: "Falling blocks",
    color: "#82efc2",
    pace: "Building",
    bars: 2,
    desc: "Clear falling number blocks before they stack up. Find your rhythm and chain clears.",
    guide:
      "Type a block’s code to clear it. The lowest matching block locks first. Landed blocks can still be cleared. A stack of six ends the round.",
    goal: "Keep stacks below six",
    resource: "Tallest stack",
  },
] as const;
export const rescue = {
  id: "save-the-penguin",
  category: "numpad",
  icon: "pad",
  name: "Save the Penguin",
  genre: "Arctic defense",
  color: "#98e7ff",
  pace: "Building",
  bars: 2,
  desc: "Defend a penguin on its ice floe by typing shark codes on your numpad. Chain snowball hits and survive increasingly fast waves in this free 10-key game.",
  goal: "Defend the floe",
  resource: "Lives",
  guide:
    "Type a shark's number on the numeric keypad to throw a snowball. The shark closest to reaching the ice locks first when two codes begin alike.",
} as const;
export const altitudeRush = {
  id: "altitude-rush",
  category: "numpad",
  icon: "bolt",
  name: "Altitude Rush",
  genre: "Typing flight",
  color: "#f5ce71",
  pace: "Building",
  bars: 2,
  desc: "Type flight codes to climb, build your multiplier, and bank your score before the storm. Play with a numpad, top-row digits, or the on-screen keypad.",
  guide:
    "Type each flight code in order and press Enter to bank the points before the storm. Choose Rookie, Pilot, or Captain before takeoff.",
  goal: "Bank before the storm",
  resource: "Unbanked points",
} as const;
export const games = [...cabinetGames, rescue, altitudeRush] as const;
export type CabinetId = (typeof cabinetGames)[number]["id"];
export type GameId = (typeof games)[number]["id"];
