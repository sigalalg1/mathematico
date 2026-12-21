import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { getActiveBand } from "../bands/bands";
import { FoxStage } from "./FoxStage";
import { useFox } from "./useFox";
import { useCompanionPref } from "./companionPref";
import {
  planNextGesture,
  seededRandom,
  type Gesture,
} from "./companionSchedule";
import {
  BUBBLE_MS,
  IDLE_NUDGE_MS,
  initialCompanionState,
  pickLine,
  reactToAnswer,
  reactToIdle,
  subscribeCompanionAnswers,
  type BubbleKind,
  type CompanionState,
  type Reaction,
} from "./companionReactions";
import "./companionFox.css";

/** How long one idle gesture plays (matches the CSS). */
export const GESTURE_PLAY_MS = 1600;
/** How long each reaction plays (matches the CSS; all stay under the 1.5 s reaction gap). */
export const REACTION_PLAY_MS: Record<Reaction, number> = {
  happy: 1000,
  celebrate: 1400,
  nod: 1100,
  nudge: 1200,
};

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/*
 * The practice companion (primary band): the child's fox, with the equipped look, floating gently in the bottom inline-start
 * corner of the practice and exam screens. Fixed to the window, so it never changes the page's height; pointer-events none and
 * aria-hidden (decorative). It hovers continuously, reacts to the child's answers (a happy hop, an encouraging nod, a bigger
 * celebration for three right in a row, a small nudge after a long quiet spell) and keeps the rare idle gestures for variety.
 * A tiny speech bubble appears rarely (wide screens only). With reduced motion it is static. Hidden when switched off.
 */
export function CompanionFox() {
  const { state } = useFox();
  const { enabled } = useCompanionPref();
  const { t } = useTranslation();
  const [reduced] = useState(prefersReducedMotion);
  const [gesture, setGesture] = useState<Gesture | Reaction | null>(null);
  const [bubble, setBubble] = useState<string | null>(null);
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 32));
  const reactingRef = useRef(false);
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  const active = enabled && getActiveBand() === "primary";

  // Idle variety: the old rare gestures (never while a reaction plays).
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
        if (!reactingRef.current) {
          setGesture(next.gesture);
          clear = window.setTimeout(() => setGesture(null), GESTURE_PLAY_MS);
        }
        plan();
      }, next.delayMs);
    };
    plan();
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(clear);
    };
  }, [active, reduced, seed]);

  // Reactions: the practice and exam engines announce each answer; a long quiet spell earns a small nudge.
  useEffect(() => {
    if (!active || reduced) return undefined;
    const rng = seededRandom(seed ^ 0x9e3779b9);
    let companion: CompanionState = initialCompanionState;
    let playTimer = 0;
    let bubbleTimer = 0;
    let idleTimer = 0;

    const bubbleText = (kind: BubbleKind): string | null => {
      const lines = tRef.current(`primary.companion.bubble.${kind}`, { returnObjects: true }) as unknown;
      if (!Array.isArray(lines)) return null;
      const line = pickLine(lines as unknown[], rng);
      return typeof line === "string" ? line : null;
    };
    const play = (result: ReturnType<typeof reactToAnswer>) => {
      companion = result.state;
      if (!result.reaction) return;
      const reaction = result.reaction;
      window.clearTimeout(playTimer);
      reactingRef.current = true;
      setGesture(reaction);
      playTimer = window.setTimeout(() => {
        reactingRef.current = false;
        setGesture(null);
      }, REACTION_PLAY_MS[reaction]);
      if (result.bubble) {
        window.clearTimeout(bubbleTimer);
        setBubble(bubbleText(result.bubble));
        bubbleTimer = window.setTimeout(() => setBubble(null), BUBBLE_MS);
      }
    };
    const armIdle = () => {
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        play(reactToIdle(companion, Date.now(), rng));
        armIdle();
      }, IDLE_NUDGE_MS);
    };
    armIdle();
    const unsubscribe = subscribeCompanionAnswers((outcome) => {
      play(reactToAnswer(companion, outcome, Date.now(), rng));
      armIdle();
    });
    return () => {
      unsubscribe();
      window.clearTimeout(playTimer);
      window.clearTimeout(bubbleTimer);
      window.clearTimeout(idleTimer);
      reactingRef.current = false;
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
        {bubble ? (
          <div className="cx-companion-bubble" data-testid="companion-bubble">
            {bubble}
          </div>
        ) : null}
        <div className="cx-companion-shadow" />
        <div className="cx-companion-float">
          <div className="cx-companion-fox">
            <FoxStage look={state.look} label="" />
          </div>
        </div>
      </div>
    </>
  );
}
