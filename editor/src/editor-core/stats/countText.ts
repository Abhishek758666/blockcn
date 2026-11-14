/** Words, characters, and characters excluding whitespace for one string. */
export interface TextStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
}

export const EMPTY_TEXT_STATS: TextStats = { words: 0, characters: 0, charactersNoSpaces: 0 };

const CJK = /\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}/u;
const WORD = /\p{L}|\p{N}/u;
const SPACE = /\s/u;
/** Apostrophes and hyphens keep "don't" and "well-known" as one word. */
const WORD_JOINER = new Set(["'", "’", "-"]);

/**
 * Counts one string. Each Han, Hiragana, Katakana, and Hangul character is a
 * word. Other letters and numbers form words. Characters are Unicode code points.
 */
export function countText(text: string): TextStats {
  let words = 0;
  let characters = 0;
  let charactersNoSpaces = 0;
  let inWord = false;
  for (const char of text) {
    characters += 1;
    if (!SPACE.test(char)) charactersNoSpaces += 1;
    if (CJK.test(char)) {
      words += 1;
      inWord = false;
      continue;
    }
    if (WORD.test(char)) {
      if (!inWord) words += 1;
      inWord = true;
      continue;
    }
    if (inWord && WORD_JOINER.has(char)) continue;
    inWord = false;
  }
  return { words, characters, charactersNoSpaces };
}

export function addTextStats(base: TextStats, extra: TextStats): TextStats {
  return {
    words: base.words + extra.words,
    characters: base.characters + extra.characters,
    charactersNoSpaces: base.charactersNoSpaces + extra.charactersNoSpaces,
  };
}
