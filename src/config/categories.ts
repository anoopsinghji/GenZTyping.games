export const categories = [
  {
    id: "numpad",
    gamesSlug: "10-key-typing-games",
    name: "Numpad typing",
    navLabel: "Numpad",
    guide: { label: "How to use the numpad", href: "/how-to-play/#home-row" },
    description:
      "Build 10-key speed and accuracy on a physical numeric keypad.",
    introduction:
      "Rest your fingers on 4, 5 and 6. Find the raised mark on 5, switch on Num Lock, and use your thumb for 0. Start on Beginner to practice one digit at a time.",
    gameDescription:
      "Practice on your numeric keypad with space combat, racing, falling blocks, arctic defense and flying.",
  },
] as const;
export type CategoryId = (typeof categories)[number]["id"];
