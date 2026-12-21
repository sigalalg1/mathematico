import { useSyncExternalStore } from "react";

/*
 * Where the companion stands. A practice card that has a static mascot slot in its header (Grade 1) shows the companion in that
 * slot (CompanionMascot), and the page-level companion then steps aside so there is only ever one fox. Screens without such a
 * slot keep the small docked fallback (CompanionFox, page variant).
 */

let slots = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

/** A card slot announces itself while it shows the companion; returns the cleanup. */
export function registerCompanionSlot(): () => void {
  slots += 1;
  emit();
  return () => {
    slots -= 1;
    emit();
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** How many card slots are currently showing the companion. */
export function useCompanionSlotCount(): number {
  return useSyncExternalStore(subscribe, () => slots, () => 0);
}

/** Test helper. */
export function companionSlotCount(): number {
  return slots;
}
