import { useLayoutEffect } from "react";
import { getActiveBand } from "../bands/bands";
import { Mascot, type MascotPose } from "../components/primary/Mascot";
import { CompanionFox } from "./CompanionFox";
import { registerCompanionSlot } from "./companionAnchor";
import { useCompanionPref } from "./companionPref";

/**
 * The static tennis-fox mascot of a practice card. When the companion is switched on (primary band) the companion takes the
 * mascot's slot at every width (same place, no layout shift) so there are not two foxes; switched off, the static mascot shows.
 */
export function CompanionMascot({ className, pose }: { className?: string; pose?: MascotPose }) {
  const { enabled } = useCompanionPref();
  const useCompanion = enabled && getActiveBand() === "primary";
  useLayoutEffect(() => (useCompanion ? registerCompanionSlot() : undefined), [useCompanion]);
  if (useCompanion) return <CompanionFox variant="slot" />;
  return <Mascot className={className} pose={pose} />;
}
