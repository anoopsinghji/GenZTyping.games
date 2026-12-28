import type { altitudeRush, GameId } from "./games";

interface Guide {
  accent: string;
  overview: string;
  steps: [title: string, instruction: string][];
  faq: [question: string, answer: string][];
}

export const gameGuides = {
  "digit-strike": {
    accent: "#bca5ff",
    overview:
      "Pilot a fighter jet through waves of incoming targets. Each target carries a code, and finishing it fires a plasma shot. The challenge is deciding which target to clear first as more of them enter the arena.",
    steps: [
      [
        "Read an incoming code",
        "Turn on Num Lock and use the physical number pad. Start with a low target if it’s close to breaking through.",
      ],
      [
        "Lock on and fire",
        "Type the first digit to lock a matching target. Finish the code in order, then move straight to the next one while the shot is in flight.",
      ],
      [
        "Protect your shields",
        "You start with three shields. Every target that gets through costs one. Clear gold supply targets to restore a shield, up to three.",
      ],
    ],
    faq: [
      [
        "What if two targets start with the same digit?",
        "The lower matching target locks first. If they’re level, the older target takes priority.",
      ],
      [
        "Do I have to steer the jet?",
        "The jet banks automatically. Your inputs are the codes on the targets, using the numeric keypad.",
      ],
      [
        "Can I keep typing before the shot hits?",
        "Yes. Points are awarded as soon as you finish the code, so you can start another target while the projectile is in flight.",
      ],
      [
        "What happens when I press the wrong key?",
        "Your combo resets and accuracy drops. Continue with the next digit of the locked code.",
      ],
    ],
  },
  "number-rush": {
    accent: "#ffad87",
    overview:
      "Race two rivals over 1,200 metres with the numpad as your accelerator. Correct digits build speed, and completed dashboard codes give you a boost. Clean, steady typing helps you carry that speed all the way to the finish.",
    steps: [
      [
        "Read the dashboard",
        "Turn on Num Lock and type the displayed code from left to right using the physical number pad.",
      ],
      [
        "Keep the boost going",
        "Finish each code to boost, then start the next one. Aim for a rhythm you can sustain without errors.",
      ],
      [
        "Race to the finish",
        "Watch the distance and speed on the HUD. At 1,200 metres the game shows your time and finishing place.",
      ],
    ],
    faq: [
      [
        "How do I steer the car?",
        "The car follows the course automatically. Typing controls your acceleration.",
      ],
      [
        "What happens if I mistype a digit?",
        "You lose speed, your current boost ends, and your combo resets. You can still finish the current code.",
      ],
      [
        "Is there a time limit?",
        "The timer measures how long you take to reach 1,200 metres. A faster finish improves your placing.",
      ],
      [
        "Where can I see my fastest race?",
        "Open My Stats in the same browser. It shows your fastest completed race alongside your personal best scores.",
      ],
    ],
  },
  "digit-drop": {
    accent: "#82efc2",
    overview:
      "Clear numbered blocks as they fall into five columns. You can remove blocks in the air or after they land, which makes choosing which stack to clear just as important as typing quickly.",
    steps: [
      [
        "Pick a block",
        "With Num Lock on, read one block’s code. Prioritize a column that’s already close to filling.",
      ],
      [
        "Finish the code",
        "Type the first digit to lock a matching block. Enter the remaining digits in order to clear it.",
      ],
      [
        "Keep stacks below six",
        "Clearing a landed block lets the blocks above it fall into the gap. The round ends when any column reaches six landed blocks.",
      ],
    ],
    faq: [
      [
        "Can I clear a block after it lands?",
        "Yes. A landed block remains playable as long as the round is still going.",
      ],
      [
        "Which block locks when codes start alike?",
        "The lowest matching block locks first. If two are level, the older block takes priority.",
      ],
      [
        "What do the gold blocks do?",
        "Clearing a gold block doubles the points for that sequence.",
      ],
      [
        "Can I move or rotate the blocks?",
        "Blocks fall into their own columns. Your control is choosing which code to type and when to clear it.",
      ],
    ],
  },
  "save-the-penguin": {
    accent: "#98e7ff",
    overview:
      "Defend a penguin on a drifting ice floe. Sharks approach in waves with number codes above them. Finish a code to launch a snowball, and keep the sharks away as the codes get longer and the waves pick up speed.",
    steps: [
      [
        "Spot an approaching shark",
        "Turn on Num Lock and read the code above a shark. Start with one that’s close to reaching the ice.",
      ],
      [
        "Type to throw a snowball",
        "Enter the code on the physical number pad. Follow the highlighted progress, then look for your next target while the snowball travels.",
      ],
      [
        "Keep the floe afloat",
        "A shark that reaches the ice costs one life. You start with three lives, and the floe breaks when the last one is lost.",
      ],
    ],
    faq: [
      [
        "What if two shark codes begin with the same digit?",
        "The matching shark due to reach the floe first locks on. Faster sharks can take priority even if they’re farther away.",
      ],
      [
        "Do wrong digits cost a life?",
        "A wrong digit breaks your combo. Your current target stays locked, so you can continue from the next digit.",
      ],
      [
        "When do I get points for a shark?",
        "Points arrive when the snowball hits. Faster clears earn a time bonus, and consecutive clears raise your multiplier.",
      ],
      [
        "Can I turn off the music and keep the effects?",
        "Yes. Music has its own switch. Sound off mutes both the music and effects.",
      ],
    ],
  },
} satisfies Record<Exclude<GameId, typeof altitudeRush.id>, Guide>;
