// Shuffling the order a question's choices are shown in. Answers are still sent, stored and
// marked by each choice's original letter, so only the screen changes.

const LETTERS = "ABCD";
const outsideMaths = (text: string) => text.replace(/\$\$?[^$]+\$\$?/g, " ");

// Wording that names a choice by its letter, which shuffling would break.
const NAMES_A_LETTER = /\([A-D]\)|\b(?:[Oo]ption|[Cc]hoice)s?\s*\(?[A-D1-4]\b/;
const COMBINES_LETTERS = /\b(?:[Bb]oth\s+[A-D]|[A-D]\s+(?:and|or)\s+[A-D])\b/;
// "None of these" reads oddly anywhere but where the author put it.
const STAYS_PUT = /\b(?:none|all)\s+of\s+(?:these|the\s+above|them)\b/i;

// order[position] is the original index of the choice shown at that position.
export const shuffledOrder = (options: readonly string[], solution: string, rng: () => number = Math.random): number[] => {
  const order = options.map((_, i) => i);
  const texts = options.map(outsideMaths);
  if (texts.some((t) => NAMES_A_LETTER.test(t) || COMBINES_LETTERS.test(t)) || NAMES_A_LETTER.test(outsideMaths(solution))) return order;

  const free = order.filter((i) => !STAYS_PUT.test(texts[i]));
  const moved = [...free];
  for (let i = moved.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [moved[i], moved[j]] = [moved[j], moved[i]];
  }
  free.forEach((position, i) => (order[position] = moved[i]));
  return order;
};

// Turns stored letters ("A,C") into the letters the student saw. Numbers pass through.
export const shownAnswer = (answer: string, order: readonly number[] | undefined): string =>
  order
    ? answer
        .split(",")
        .map((letter) => LETTERS[order.indexOf(LETTERS.indexOf(letter))])
        .sort()
        .join(",")
    : answer;
