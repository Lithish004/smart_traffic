/**
 * Heuristic Search (Greedy Best-First Search) for Traffic Signal Optimization
 * Evaluates candidate signal phases using the weighted heuristic function:
 * h(n) = w1 * QueueLength + w2 * MaximumWaitingTime + w3 * ArrivalRate - EmergencyPriorityBonus
 */

import {
  CANDIDATE_PHASES,
  STARVATION_WAIT_LIMIT,
  createSearchState,
  computeRecommendedDuration,
  simulatePhaseTransition,
  getPhaseDemand,
} from './trafficModel.js';

function computeWeightedHeuristic(nextState, servedPhase, weights) {
  const q = nextState.queues;
  const totalQueueLength =
    q.N_S + q.N_L + q.S_S + q.S_L + q.E_S + q.E_L + q.W_S + q.W_L;

  const maxWaitingTime = Math.max(
    nextState.maxWaits.N,
    nextState.maxWaits.S,
    nextState.maxWaits.E,
    nextState.maxWaits.W
  );

  // Residual unserved arrival pressure across directions not actively cleared
  const servedDirs = servedPhase.startsWith('NS') ? ['N', 'S'] : ['E', 'W'];
  let unservedArrivalRate = 0;
  for (const dir of ['N', 'S', 'E', 'W']) {
    if (!servedDirs.includes(dir)) {
      unservedArrivalRate +=
        nextState.arrivalRates[`${dir}_S`] + nextState.arrivalRates[`${dir}_L`];
    }
  }

  // Emergency priority bonus applies when the candidate phase serves the emergency approach
  let emergencyBonus = 0;
  if (nextState.emergency?.active && nextState.emergency.direction) {
    const eDir = nextState.emergency.direction;
    if (servedDirs.includes(eDir)) {
      emergencyBonus = weights.emergencyBonus;
    }
  }

  const hScore =
    weights.w1 * totalQueueLength +
    weights.w2 * maxWaitingTime +
    weights.w3 * (unservedArrivalRate * 10) -
    emergencyBonus;

  return hScore;
}

export function runHeuristicSearch(snapshot, config = {}) {
  const minGreen = config.minGreen ?? 6;
  const maxGreen = config.maxGreen ?? 28;
  const weights = {
    w1: config.heuristicWeights?.w1 ?? 2.4,
    w2: config.heuristicWeights?.w2 ?? 1.6,
    w3: config.heuristicWeights?.w3 ?? 1.2,
    emergencyBonus: config.heuristicWeights?.emergencyBonus ?? 120,
  };

  const rootState = createSearchState(snapshot);

  // Respect minimum green duration before allowing a phase change
  if (rootState.phaseElapsed < minGreen && !rootState.emergency.active) {
    return {
      phase: rootState.currentPhase,
      duration: computeRecommendedDuration(rootState, rootState.currentPhase, minGreen, maxGreen),
      internal: {
        algorithm: 'Heuristic Search',
        evaluatedPhases: 1,
        bestHeuristic: 0,
      },
    };
  }

  // Anti-starvation override: check if any non-empty direction exceeded max waiting threshold
  let starvingPhase = null;
  let worstStarvingWait = STARVATION_WAIT_LIMIT;
  for (const dir of ['N', 'S', 'E', 'W']) {
    const dirTotalQ = rootState.queues[`${dir}_S`] + rootState.queues[`${dir}_L`];
    if (dirTotalQ > 0.5 && rootState.maxWaits[dir] > worstStarvingWait) {
      worstStarvingWait = rootState.maxWaits[dir];
      const leftQ = rootState.queues[`${dir}_L`];
      const straightQ = rootState.queues[`${dir}_S`];
      if (dir === 'N' || dir === 'S') {
        starvingPhase = leftQ > straightQ * 1.3 ? 'NS_LEFT' : 'NS_GREEN';
      } else {
        starvingPhase = leftQ > straightQ * 1.3 ? 'EW_LEFT' : 'EW_GREEN';
      }
    }
  }

  if (starvingPhase) {
    const dur = computeRecommendedDuration(rootState, starvingPhase, minGreen, maxGreen);
    return {
      phase: starvingPhase,
      duration: dur,
      internal: {
        algorithm: 'Heuristic Search',
        evaluatedPhases: 1,
        starvationGuardTriggered: true,
      },
    };
  }

  let bestPhase = rootState.currentPhase;
  let bestDuration = minGreen;
  let bestHeuristic = Infinity;
  let evaluatedCount = 0;

  for (const phase of CANDIDATE_PHASES) {
    const demand = getPhaseDemand(rootState, phase);
    const isCurrent = phase === rootState.currentPhase;

    // Avoid switching to empty protected left phase
    if ((phase === 'NS_LEFT' || phase === 'EW_LEFT') && demand < 0.8 && !isCurrent) {
      continue;
    }

    // Enforce maximum green duration on current phase if competing demand exists
    const otherDemand = CANDIDATE_PHASES.filter((p) => p !== phase).reduce(
      (sum, p) => sum + getPhaseDemand(rootState, p),
      0
    );
    if (isCurrent && rootState.phaseElapsed >= maxGreen && otherDemand > 0.5) {
      continue;
    }

    const dur = computeRecommendedDuration(rootState, phase, minGreen, maxGreen);
    const { nextState } = simulatePhaseTransition(rootState, phase, dur);
    const hVal = computeWeightedHeuristic(nextState, phase, weights);
    evaluatedCount += 1;

    if (hVal < bestHeuristic) {
      bestHeuristic = hVal;
      bestPhase = phase;
      bestDuration = dur;
    }
  }

  return {
    phase: bestPhase,
    duration: bestDuration,
    internal: {
      algorithm: 'Heuristic Search',
      evaluatedPhases: evaluatedCount,
      bestHeuristic: Number(bestHeuristic.toFixed(2)),
    },
  };
}
