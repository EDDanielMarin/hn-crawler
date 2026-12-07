import { describe, expect, it } from "vitest";
import { countWords } from "../../../src/domain/word-count.js";

describe("countWords", () => {
  it.each([
    // The reference example from the brief: "-" is a symbol, not a word.
    ["This is - a self-explained example", 5],
    // Hyphenated and apostrophised words are a single word.
    ["self-explained", 1],
    ["don't stop", 2],
    // Tokens mixing letters, digits and symbols are words.
    ["C++ 3D v2.0", 3],
    // Symbol-only tokens are ignored.
    ["a — b | c & d", 4],
    ["- -- --- ...", 0],
    // Emoji-only tokens are not words.
    ["🚀 Launch", 1],
    ["🚀🔥 ✨", 0],
    // Any kind and amount of whitespace separates words.
    ["  leading and trailing  ", 3],
    ["double  spaces   here", 3],
    ["tab\tseparated\twords", 3],
    ["non breaking spaces", 3],
    ["line\nbreak", 2],
    // Letters in any script and plain numbers count.
    ["Привет мир", 2],
    ["東京 2026", 2],
    // Empty input.
    ["", 0],
    ["   ", 0],
  ])("counts %j as %i words", (title, expected) => {
    expect(countWords(title)).toBe(expected);
  });
});
