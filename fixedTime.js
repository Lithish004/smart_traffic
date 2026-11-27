/**
 * Traditional Fixed-Time Traffic Signal Controller (Baseline)
 * Operates strictly on a predetermined timing plan independent of traffic density:
 * North-South Green: 15s -> Yellow: 3s (+ all-red clearance) -> East-West Green: 15s -> Yellow: 3s
 */

export const FIXED_CYCLE_GREEN_SECONDS = 15;

export function runFixedTimeControl(snapshot) {
  const currentPhase = snapshot.currentPhase || 'NS_GREEN';
  const elapsed = snapshot.phaseElapsed || 0;

  // If fixed duration (15s) has elapsed, alternate between NS_GREEN and EW_GREEN
  if (elapsed >= FIXED_CYCLE_GREEN_SECONDS) {
    const nextPhase = currentPhase === 'NS_GREEN' ? 'EW_GREEN' : 'NS_GREEN';
    return {
      phase: nextPhase,
      duration: FIXED_CYCLE_GREEN_SECONDS,
      internal: {
        algorithm: 'Fixed-Time Control',
        cycleSeconds: FIXED_CYCLE_GREEN_SECONDS,
      },
    };
  }

  // Keep current fixed phase (if recovering from a non-fixed phase, snap to NS_GREEN)
  const activePhase =
    currentPhase === 'NS_GREEN' || currentPhase === 'EW_GREEN' ? currentPhase : 'NS_GREEN';

  return {
    phase: activePhase,
    duration: FIXED_CYCLE_GREEN_SECONDS,
    internal: {
      algorithm: 'Fixed-Time Control',
      cycleSeconds: FIXED_CYCLE_GREEN_SECONDS,
    },
  };
}
