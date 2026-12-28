import type { TypingInput, SequenceGenerator } from "../../shared/typing";
export function sequence(
  level: number,
  random: () => number,
  weak: Record<string, number> = {},
) {
  const digits = "0123456789";
  const weighted = Object.entries(weak)
    .filter(([k, v]) => digits.includes(k) && v > 0)
    .sort((a, b) => b[1] - a[1]);
  const digit = () =>
    weighted.length && random() < 0.35
      ? weighted[0][0]
      : digits[Math.floor(random() * 10)];
  const length = [1, 2, 3, 4 + Number(level === 3 && random() > 0.5), 4, 5][
    level
  ];
  const chars = Array.from({ length }, digit);
  if (level >= 4)
    chars.splice(
      2,
      0,
      level === 4 ? "." : ["+", "-", "*", "/", "."][Math.floor(random() * 5)],
    );
  return chars.join("");
}
export function keyValue(code: string) {
  if (/^Numpad[0-9]$/.test(code)) return code.slice(-1);
  return (
    {
      NumpadDecimal: ".",
      NumpadComma: ".",
      NumpadAdd: "+",
      NumpadSubtract: "-",
      NumpadMultiply: "*",
      NumpadDivide: "/",
    } as Record<string, string>
  )[code];
}
export const numpadSequences: SequenceGenerator = { generate: sequence };
const navigationKeys = new Set([
  "End",
  "ArrowDown",
  "PageDown",
  "ArrowLeft",
  "Clear",
  "ArrowRight",
  "Home",
  "ArrowUp",
  "PageUp",
  "Insert",
  "Delete",
]);
export const numpadInput: TypingInput = {
  decode({ key, code }) {
    const value = keyValue(code);
    if (!value)
      return /^(Digit|Key)/.test(code)
        ? { warning: "Use the numeric keypad on the right of your keyboard." }
        : {};
    if (navigationKeys.has(key))
      return { warning: "Enable Num Lock to enter numbers.", consume: true };
    return { value, consume: true };
  },
};
