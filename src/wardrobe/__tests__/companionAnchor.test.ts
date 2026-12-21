import { describe, expect, it } from "vitest";
import { companionSlotCount, registerCompanionSlot } from "../companionAnchor";

describe("companion slot registry", () => {
  it("counts the card slots that show the companion", () => {
    const before = companionSlotCount();
    const release = registerCompanionSlot();
    const releaseSecond = registerCompanionSlot();
    expect(companionSlotCount()).toBe(before + 2);
    release();
    releaseSecond();
    expect(companionSlotCount()).toBe(before);
  });
});
