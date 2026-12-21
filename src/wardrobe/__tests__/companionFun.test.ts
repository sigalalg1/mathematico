import { describe, expect, it } from "vitest";
import { seededRandom } from "../companionSchedule";
import { CLICK_GESTURES, FUN_LINE_COUNT, pickClickGesture, pickFunIndex, type ClickGesture } from "../companionFun";
import he from "../../i18n/locales/he/fragments/primaryPrototype.json";
import en from "../../i18n/locales/en/fragments/primaryPrototype.json";

describe("pickFunIndex", () => {
  it("never repeats the previous line, for any draw", () => {
    for (const last of [0, 1, 11, 23]) {
      for (const draw of [0, 0.0001, 0.3, 0.5, 0.9999]) {
        const index = pickFunIndex(24, () => draw, last)!;
        expect(index).not.toBe(last);
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(24);
      }
    }
  });

  it("is deterministic for a seed and never repeats in a long run", () => {
    const run = (seed: number) => {
      const rng = seededRandom(seed);
      const out: number[] = [];
      let last: number | null = null;
      for (let i = 0; i < 200; i += 1) {
        last = pickFunIndex(24, rng, last);
        out.push(last!);
      }
      return out;
    };
    expect(run(3)).toEqual(run(3));
    const lines = run(3);
    lines.slice(1).forEach((value, i) => expect(value).not.toBe(lines[i]));
    expect(new Set(lines).size).toBeGreaterThan(12);
  });

  it("handles tiny and empty pools", () => {
    expect(pickFunIndex(0, Math.random, null)).toBeNull();
    expect(pickFunIndex(1, Math.random, 0)).toBe(0);
  });
});

describe("pickClickGesture", () => {
  it("never plays the same gesture twice in a row", () => {
    const rng = seededRandom(9);
    let last: ClickGesture | null = null;
    for (let i = 0; i < 100; i += 1) {
      const next = pickClickGesture(rng, last);
      expect(CLICK_GESTURES).toContain(next);
      expect(next).not.toBe(last);
      last = next;
    }
  });
});

describe("funny phrases", () => {
  it("has 24 short lines in Hebrew and English", () => {
    for (const locale of [he, en]) {
      const lines = locale.primary.companion.fun;
      expect(lines).toHaveLength(FUN_LINE_COUNT);
      expect(new Set(lines).size).toBe(FUN_LINE_COUNT);
      for (const line of lines) expect(line.length).toBeLessThanOrEqual(30);
    }
  });
});
