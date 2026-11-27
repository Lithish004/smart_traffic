/**
 * Minimax with Alpha-Beta Pruning for Adversarial Traffic Signal Control
 * MAX Player: Traffic signal controller minimizing intersection congestion.
 * MIN Player: Adversarial traffic environment introducing challenging arrival bursts.
 */

import {
  CANDIDATE_PHASES,
  createSearchState,
  computeRecommendedDuration,
  simulatePhaseTransition,
  getPhaseDemand,
} from './trafficModel.js';

const ADVERSARIAL_PATTERNS = [
  { name: 'NS_SURGE', mult: { N: 1.55, S: 1.55, E: 0.85, W: 0.85 } },
  { name: 'EW_SURGE', mult: { N: 0.85, S: 0.85, E: 1.55, W: 1.55 } },
  { name: 'ALL_PEAK', mult: { N: 1.3, S: 1.3, E: 1.3, W: 1.3 } },
];

/**
 * Utility score from MAX player's perspective (higher = less congestion & fairer service).
 */
function evaluateTerminalUtility(state, cumulativeDelay) {
  const q = state.queues;
  const nsQueue = q.N_S + q.N_L + q.S_S + q.S_L;
  const ewQueue = q.E_S + q.E_L + q.W_S + q.W_L;
  const totalQueue = nsQueue + ewQueue;

  const imbalancePenalty = Math.abs(nsQueue - ewQueue) * 1.4;
  const maxWait = Math.max(
    state.maxWaits.N,
    state.maxWaits.S,
    state.maxWaits.E,
    state.maxWaits.W
  );

  let emergencyPenalty = 0;
  if (state.emergency?.active && state.emergency.direction) {
    const eDir = state.emergency.direction;
    emergencyPenalty = (q[`${eDir}_S`] + q[`${eDir}_L`]) * 25;
  }

  const congestionCost =
    cumulativeDelay * 0.45 +
    totalQueue * 3.8 +
    imbalancePenalty +
    maxWait * 2.1 +
    emergencyPenalty;

  return -congestionCost;
}

export function runAlphaBetaPruning(snapshot, config = {}) {
  const maxDepth = Math.max(2, Math.min(6, config.alphaBetaDepth ?? 4));
  const minGreen = config.minGreen ?? 6;
  const maxGreen = config.maxGreen ?? 28;

  const rootState = createSearchState(snapshot);

  // Respect minimum green before switching
  if (rootState.phaseElapsed < minGreen && !rootState.emergency.active) {
    return {
      phase: rootState.currentPhase,
      duration: computeRecommendedDuration(rootState, rootState.currentPhase, minGreen, maxGreen),
      internal: {
        algorithm: 'Alpha-Beta Pruning',
        nodesVisited: 1,
        branchesPruned: 0,
        bestValue: 0,
      },
    };
  }

  let nodesVisited = 0;
  let branchesPruned = 0;

  function alphabeta(state, depth, alpha, beta, isMaxPlayer, cumulativeDelay) {
    nodesVisited += 1;

    if (depth <= 0) {
      return {
        score: evaluateTerminalUtility(state, cumulativeDelay),
        action: null,
      };
    }

    if (isMaxPlayer) {
      let bestScore = -Infinity;
      let bestAction = null;

      // Order candidate phases by immediate demand to maximize pruning efficiency
      const orderedPhases = [...CANDIDATE_PHASES].sort(
        (a, b) => getPhaseDemand(state, b) - getPhaseDemand(state, a)
      );

      for (const phase of orderedPhases) {
        const demand = getPhaseDemand(state, phase);
        const isCurrent = phase === state.currentPhase;

        if ((phase === 'NS_LEFT' || phase === 'EW_LEFT') && demand < 0.8 && !isCurrent) {
          continue;
        }

        if (depth === maxDepth && isCurrent && state.phaseElapsed >= maxGreen) {
          const otherDemand = orderedPhases
            .filter((p) => p !== phase)
            .reduce((s, p) => s + getPhaseDemand(state, p), 0);
          if (otherDemand > 0.5) continue;
        }

        const dur = computeRecommendedDuration(state, phase, minGreen, maxGreen);
        const { nextState, stepCost } = simulatePhaseTransition(state, phase, dur);
        const result = alphabeta(
          nextState,
          depth - 1,
          alpha,
          beta,
          false,
          cumulativeDelay + stepCost
        );

        if (result.score > bestScore) {
          bestScore = result.score;
          bestAction = { phase, duration: dur };
        }
        alpha = Math.max(alpha, bestScore);
        if (beta <= alpha) {
          branchesPruned += 1;
          break;
        }
      }

      return {
        score: bestScore === -Infinity ? evaluateTerminalUtility(state, cumulativeDelay) : bestScore,
        action: bestAction,
      };
    }

    // MIN Player: adversarial traffic environment selects arrival surge pattern
    let worstScore = Infinity;
    for (const pattern of ADVERSARIAL_PATTERNS) {
      // Simulate short adversarial arrival pressure before next controller decision
      const { nextState, stepCost } = simulatePhaseTransition(
        state,
        state.currentPhase,
        4,
        pattern.mult
      );
      const result = alphabeta(
        nextState,
        depth - 1,
        alpha,
        beta,
        true,
        cumulativeDelay + stepCost
      );

      if (result.score < worstScore) {
        worstScore = result.score;
      }
      beta = Math.min(beta, worstScore);
      if (beta <= alpha) {
        branchesPruned += 1;
        break;
      }
    }

    return { score: worstScore, action: null };
  }

  const rootResult = alphabeta(rootState, maxDepth, -Infinity, Infinity, true, 0);
  const chosen = rootResult.action || {
    phase: rootState.currentPhase,
    duration: computeRecommendedDuration(rootState, rootState.currentPhase, minGreen, maxGreen),
  };

  return {
    phase: chosen.phase,
    duration: chosen.duration,
    internal: {
      algorithm: 'Alpha-Beta Pruning',
      nodesVisited,
      branchesPruned,
      bestValue: Number(rootResult.score.toFixed(2)),
    },
  };
}
