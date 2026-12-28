/** Both physical key position and the locale-resolved character are available to a category. */
export interface TypingInput {
  decode(event: Pick<KeyboardEvent, "code" | "key">): {
    value?: string;
    warning?: string;
    consume?: boolean;
  };
}
export interface SequenceGenerator {
  generate(
    level: number,
    random: () => number,
    weak?: Record<string, number>,
  ): string;
}
