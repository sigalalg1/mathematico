import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { getActiveBand } from "../bands/bands";
import { FoxStage } from "./FoxStage";
import { useFox } from "./useFox";
import { useCompanionPref } from "./companionPref";
import { useCompanionSlotCount } from "./companionAnchor";
import {
  FUN_BUBBLE_MS,
  FUN_COOLDOWN_MS,
  FUN_LINE_COUNT,
  pickClickGesture,
  pickFunIndex,
  type ClickGesture,
} from "./companionFun";
import {
  FINALE_STEPS,
  GESTURE_DURATION_MS,
  pickNoRepeat,
  pickReactionGesture,
  shouldPlayFinale,
} from "./companionGestures";
import {
  GESTURES,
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
} from "./companionReactions";
import "./companionFox.css";

const playMs = (gesture: string): number => GESTURE_DURATION_MS[gesture] ?? 1400;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/*
 * The practice companion (primary band): the child's fox, with the equipped look. In a practice card that has a static mascot
 * slot (Grade 1) it takes that slot (variant "slot", see CompanionMascot): same size and place, no layout shift, and a harmless
 * interaction (hover on mouse devices, tap or click anywhere: a gesture and a funny phrase; never navigates, never touches the
 * answers). Everywhere else a small docked fallback floats in the bottom inline-start corner, above the Netlify badge zone
 * (variant "page"; fixed, so it never changes the page's height; non-interactive). Either way it is aria-hidden (decorative), not
 * focusable, hovers continuously, reacts to the child's answers (a happy hop, an encouraging nod, a bigger celebration for three
 * right in a row, a small nudge after a long quiet spell) and keeps the rare idle gestures for variety. A tiny speech bubble
 * appears rarely (not on phones). With reduced motion it is static. Hidden when switched off.
 */
type PlayfulGesture = ClickGesture;
/** Any gesture name the CSS knows (idle, reaction variants, the dance steps, the click gestures). */
type GestureName = Gesture | PlayfulGesture | string;

export function CompanionFox({ variant = "page" }: { variant?: "page" | "slot" } = {}) {
  const { state } = useFox();
  const { enabled } = useCompanionPref();
  const { t } = useTranslation();
  const [reduced] = useState(prefersReducedMotion);
  const [gesture, setGesture] = useState<GestureName | null>(null);
  const [finale, setFinale] = useState<{ gesture: string; ms: number } | null>(null);
  const [fun, setFun] = useState<string | null>(null);
  const [bubble, setBubble] = useState<string | null>(null);
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 32));
  const reactingRef = useRef(false);
  /** The last gesture that played, whoever played it: the next one is never the same. */
  const lastPlayedRef = useRef<string | null>(null);
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  const slotCount = useCompanionSlotCount();
  const isSlot = variant === "slot";
  // The page-level fox steps aside while a card slot shows the companion, so there is only ever one fox.
  const active = enabled && getActiveBand() === "primary" && (isSlot || slotCount === 0);
  const funRef = useRef<{ last: number | null; lastGesture: ClickGesture | null; hoverAt: number; clickAt: number; timer: number }>({
    last: null,
    lastGesture: null,
    hoverAt: -Infinity,
    clickAt: -Infinity,
    timer: 0,
  });
  const bubbleUpRef = useRef(false);

  // Idle variety: the old rare gestures (never while a reaction plays).
  useEffect(() => {
    if (!active || reduced) return undefined;
    const rng = seededRandom(seed);
    let lastAt: number | null = null;
    let timer = 0;
    let clear = 0;
    const plan = () => {
      const next = planNextGesture(rng, Date.now(), lastAt, lastPlayedRef.current);
      timer = window.setTimeout(() => {
        lastAt = Date.now();
        if (!reactingRef.current) {
          // Drawn when it plays, so a reaction in the meantime cannot make it a repeat.
          const gesture = pickNoRepeat(GESTURES, rng, lastPlayedRef.current as Gesture | null);
          lastPlayedRef.current = gesture;
          setGesture(gesture);
          clear = window.setTimeout(() => setGesture(null), playMs(gesture));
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
    let danceTimer = 0;
    const danceStepTimers: number[] = [];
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
      const variant = pickReactionGesture(reaction, rng, lastPlayedRef.current);
      lastPlayedRef.current = variant;
      setGesture(variant);
      playTimer = window.setTimeout(() => {
        reactingRef.current = false;
        setGesture(null);
      }, playMs(variant));
      if (result.bubble) {
        window.clearTimeout(bubbleTimer);
        window.clearTimeout(funRef.current.timer);
        setFun(null);
        const text = bubbleText(result.bubble);
        bubbleUpRef.current = text !== null;
        setBubble(text);
        bubbleTimer = window.setTimeout(() => {
          bubbleUpRef.current = false;
          setBubble(null);
        }, BUBBLE_MS);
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
    // The end-of-practice mini-dance: the steps one after the other, on top of whatever was playing.
    const dance = () => {
      window.clearTimeout(playTimer);
      window.clearTimeout(danceTimer);
      reactingRef.current = true;
      let at = 0;
      danceStepTimers.splice(0).forEach((id) => window.clearTimeout(id));
      FINALE_STEPS.forEach((step) => {
        const start = () => {
          setGesture(step.gesture);
          setFinale({ gesture: step.gesture, ms: step.ms });
        };
        if (at === 0) start();
        else danceStepTimers.push(window.setTimeout(start, at));
        at += step.ms;
      });
      lastPlayedRef.current = FINALE_STEPS[FINALE_STEPS.length - 1].gesture;
      danceTimer = window.setTimeout(() => {
        reactingRef.current = false;
        setGesture(null);
        setFinale(null);
      }, at);
    };
    const unsubscribe = subscribeCompanionAnswers((outcome, info) => {
      if (shouldPlayFinale(outcome, info)) {
        companion = { ...reactToAnswer(companion, outcome, Date.now(), rng).state, lastReactionAt: Date.now() };
        dance();
      } else {
        play(reactToAnswer(companion, outcome, Date.now(), rng));
      }
      armIdle();
    });
    return () => {
      unsubscribe();
      window.clearTimeout(playTimer);
      window.clearTimeout(danceTimer);
      danceStepTimers.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(bubbleTimer);
      window.clearTimeout(idleTimer);
      reactingRef.current = false;
      bubbleUpRef.current = false;
    };
  }, [active, reduced, seed]);

  useEffect(() => {
    const state = funRef.current;
    return () => window.clearTimeout(state.timer);
  }, []);

  /** A hover or a tap: a funny phrase (never the same twice in a row) and, for a tap, a playful gesture. Reactions come first. */
  const playful = (withGesture: boolean) => {
    const state = funRef.current;
    const now = Date.now();
    // Hover and tap each have their own 1.2 s cooldown (a mouse hovers, then clicks); a reaction always comes first.
    if (reactingRef.current || bubbleUpRef.current) return;
    if (now - (withGesture ? state.clickAt : state.hoverAt) < FUN_COOLDOWN_MS) return;
    if (withGesture) state.clickAt = now;
    else state.hoverAt = now;
    if (withGesture && !reduced) {
      const next = pickClickGesture(Math.random, state.lastGesture);
      state.lastGesture = next;
      setGesture(next);
      window.setTimeout(() => setGesture((current) => (current === next ? null : current)), 1000);
    }
    const lines = t("primary.companion.fun", { returnObjects: true }) as unknown;
    if (!Array.isArray(lines)) return;
    const index = pickFunIndex(Math.min(lines.length, FUN_LINE_COUNT), Math.random, state.last);
    if (index === null || typeof lines[index] !== "string") return;
    state.last = index;
    window.clearTimeout(state.timer);
    setFun(lines[index] as string);
    state.timer = window.setTimeout(() => setFun(null), FUN_BUBBLE_MS);
  };
  const interactive = isSlot
    ? {
        onPointerEnter: (event: PointerEvent) => {
          if (event.pointerType === "mouse") playful(false);
        },
        onClick: () => playful(true),
      }
    : {};

  if (!active) return null;
  const shownBubble = bubble ?? fun;
  const fox = (
    <div
      className={`cx-companion${isSlot ? " cx-companion--slot" : ""}`}
      aria-hidden="true"
      data-testid="companion-fox"
      data-variant={variant}
      {...interactive}
      data-gesture={gesture ?? "none"}
      data-finale={finale ? "true" : "false"}
      style={finale ? ({ "--cx-dur": `${finale.ms}ms` } as CSSProperties) : undefined}
      data-reduced={reduced ? "true" : "false"}
    >
      {shownBubble ? (
        <div className="cx-companion-bubble" data-testid="companion-bubble">
          {shownBubble}
        </div>
      ) : null}
      <div className="cx-companion-shadow" />
      <div className="cx-companion-float">
        <div className="cx-companion-fox">
          <FoxStage look={state.look} label="" />
        </div>
      </div>
    </div>
  );
  // The docked fallback is fixed to the window: portalled to the body so no scaled or transformed ancestor (the exam fit) moves it.
  return isSlot || typeof document === "undefined" ? fox : createPortal(fox, document.body);
}
