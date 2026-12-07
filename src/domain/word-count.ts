const WHITESPACE = /\s+/u;
const HAS_LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

/**
 * Counts the words of a title following the brief: only space-separated tokens count, and tokens
 * made solely of symbols are excluded.
 *
 * A token is a word when it contains at least one letter or digit in any script, so
 * "self-explained", "don't", "C++" and "v2.0" are one word each, while "-", "—", "|", "&" and
 * emoji-only tokens are not words.
 *
 * @example countWords("This is - a self-explained example") // 5
 */
export function countWords(title: string): number {
  return title.split(WHITESPACE).filter((token) => HAS_LETTER_OR_DIGIT.test(token)).length;
}
