import { useEffect, useState } from "react";
import { getActiveBand } from "../bands/bands";
import { FoxStage } from "./FoxStage";
import { useFox } from "./useFox";
import { useCompanionPref } from "./companionPref";
import {
  planNextGesture,
  seededRandom,
  type Gesture,
} from "./companionSchedule";
import "./companionFox.css";

/** How long one gesture plays (matches the CSS). */
export const GESTURE_PLAY_MS = 1600;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/*
 * The practice companion (primary band): the child's fox, with the equipped look, small and docked in a bottom corner of the
 * practice and exam screens. Fixed to the window, so it never changes the page's height; pointer-events none and aria-hidden
 * (decorative); at most one light CSS gesture every 35-70 s. With reduced motion it is static. Hidden when switched off.
 */
export function CompanionFox() {
  const { state } = useFox();
  const { enabled } = useCompanionPref();
  const [reduced] = useState(prefersReducedMotion);
  const [gesture, setGesture] = useState<Gesture | null>(null);
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 32));

  const active = enabled && getActiveBand() === "primary";
  useEffect(() => {
    if (!active || reduced) return undefined;
    const rng = seededRandom(seed);
    let lastAt: number | null = null;
    let timer = 0;
    let clear = 0;
    const plan = () => {
      const next = planNextGesture(rng, Date.now(), lastAt);
      timer = window.setTimeout(() => {
        lastAt = Date.now();
        setGesture(next.gesture);
        clear = window.setTimeout(() => setGesture(null), GESTURE_PLAY_MS);
        plan();
      }, next.delayMs);
    };
    plan();
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(clear);
    };
  }, [active, reduced, seed]);

  if (!active) return null;
  return (
    <>
      <div className="cx-companion-spacer" aria-hidden="true" />
      <div
        className="cx-companion"
        aria-hidden="true"
        data-testid="companion-fox"
        data-gesture={gesture ?? "none"}
        data-reduced={reduced ? "true" : "false"}
      >
        <div className="cx-companion-fox">
          <FoxStage look={state.look} label="" />
        </div>
      </div>
    </>
  );
}
