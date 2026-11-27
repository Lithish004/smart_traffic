/**
 * A* Search Algorithm for Traffic Signal Phase Sequence Optimization
 * Evaluates future phase sequences using f(n) = g(n) + h(n)
 * where g(n) is accumulated traffic delay and h(n) is an admissible
 * lower-bound estimate of remaining queue clearance delay.
 */

import {
  CANDIDATE_PHASES,
  SATURATION_FLOW,
  createSearchState,
  computeRecommendedDuration,
  simulatePhaseTransition,
  getPhaseDemand,
} from './trafficModel.js';

class MinHeap {
  constructor() {
    this.items = [];
  }

  push(node) {
    this.items.push(node);
    this.bubbleUp(this.items.length - 1);
  }

  pop() {
    if (this.items.length === 0) return null;
    const top = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0) {
      this.items[0] = last;
      this.sinkDown(0);
    }
    return top;
  }

  get size() {
    return this.items.length;
  }

  bubbleUp(idx) {
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.items[idx].f >= this.items[parent].f) break;
      [this.items[idx], this.items[parent]] = [this.items[parent], this.items[idx]];
      idx = parent;
    }
  }

  sinkDown(idx) {
    const n = this.items.length;
    while (true) {
      let smallest = idx;
      const left = 2 * idx + 1;
      const right = 2 * idx + 2;
      if (left < n && this.items[left].f < this.items[smallest].f) smallest = left;
      if (right < n && this.items[right].f < this.items[smallest].f) smallest = right;
      if (smallest === idx) break;
      [this.items[idx], this.items[smallest]] = [this.items[smallest], this.items[idx]];
      idx = smallest;
    }
  }
}

/**
 * Admissible lower-bound heuristic h(n):
 * Minimum possible vehicle-seconds of delay required to discharge all remaining queues
 * at maximum parallel saturation rate, ignoring switching overhead.
 */
function estimateRemainingDelay(state) {
  const q = state.queues;
  const nsThrough = q.N_S + q.S_S;
  const ewThrough = q.E_S + q.W_S;
  const nsLeft = q.N_L + q.S_L;
  const ewLeft = q.E_L + q.W_L;

  const minClearDelay = (count, rate) => {
    if (count <= 0) return 0;
    const t = count / rate;
    return 0.5 * count * t;
  };

  const throughDelay =
    minClearDelay(nsThrough, SATURATION_FLOW.THROUGH * 2) +
    minClearDelay(ewThrough, SATURATION_FLOW.THROUGH * 2);
  const leftDelay =
    minClearDelay(nsLeft, SATURATION_FLOW.PROTECTED_LEFT * 2) +
    minClearDelay(ewLeft, SATURATION_FLOW.PROTECTED_LEFT * 2);

  // Conservative waiting-age factor so stale queues are resolved sooner
  const waitUrgency =
    (state.maxWaits.N * (q.N_S + q.N_L) +
      state.maxWaits.S * (q.S_S + q.S_L) +
      state.maxWaits.E * (q.E_S + q.E_L) +
      state.maxWaits.W * (q.W_S + q.W_L)) *
    0.15;

  return throughDelay + leftDelay + waitUrgency;
}

function encodeStateKey(state, depth) {
  const q = state.queues;
  return [
    depth,
    state.currentPhase,
    Math.round(q.N_S),
    Math.round(q.N_L),
    Math.round(q.S_S),
    Math.round(q.S_L),
    Math.round(q.E_S),
    Math.round(q.E_L),
    Math.round(q.W_S),
    Math.round(q.W_L),
  ].join('|');
}

export function runAStarSearch(snapshot, config = {}) {
  const maxDepth = Math.max(2, Math.min(6, config.aStarDepth ?? 4));
  const minGreen = config.minGreen ?? 6;
  const maxGreen = config.maxGreen ?? 28;

  const rootState = createSearchState(snapshot);
  const openSet = new MinHeap();
  const bestG = new Map();

  const rootH = estimateRemainingDelay(rootState);
  openSet.push({
    state: rootState,
    depth: 0,
    g: 0,
    h: rootH,
    f: rootH,
    firstAction: null,
    sequence: [],
  });

  let nodesExpanded = 0;
  let bestTerminal = null;
  const maxExpansions = 450;

  while (openSet.size > 0 && nodesExpanded < maxExpansions) {
    const current = openSet.pop();
    nodesExpanded += 1;

    if (current.depth >= maxDepth) {
      bestTerminal = current;
      break;
    }

    const stateKey = encodeStateKey(current.state, current.depth);
    if (bestG.has(stateKey) && bestG.get(stateKey) < current.g) {
      continue;
    }
    bestG.set(stateKey, current.g);

    // Evaluate candidate future phases
    for (const phase of CANDIDATE_PHASES) {
      const demand = getPhaseDemand(current.state, phase);
      const isCurrent = phase === current.state.currentPhase;

      // Skip zero-demand left phases unless already active or waiting long
      if ((phase === 'NS_LEFT' || phase === 'EW_LEFT') && demand < 0.8 && !isCurrent) {
        continue;
      }

      // Respect minGreen before allowing switch at root
      if (current.depth === 0 && !isCurrent && current.state.phaseElapsed < minGreen) {
        continue;
      }

      // Consider adaptive green duration and a short/full option for branching efficiency
      const idealDuration = computeRecommendedDuration(current.state, phase, minGreen, maxGreen);
      const candidateDurations =
        idealDuration > minGreen + 3 ? [minGreen, idealDuration] : [idealDuration];

      for (const dur of candidateDurations) {
        // Prevent staying indefinitely on current phase beyond maxGreen
        if (current.depth === 0 && isCurrent && current.state.phaseElapsed + dur > maxGreen + 2) {
          continue;
        }

        const { nextState, stepCost } = simulatePhaseTransition(current.state, phase, dur);
        const nextG = current.g + stepCost;
        const nextH = estimateRemainingDelay(nextState);
        const nextF = nextG + nextH;

        const action = { phase, duration: dur };
        const nextNode = {
          state: nextState,
          depth: current.depth + 1,
          g: nextG,
          h: nextH,
          f: nextF,
          firstAction: current.firstAction || action,
          sequence: [...current.sequence, action],
        };

        openSet.push(nextNode);
      }
    }
  }

  // Fallback if search exited early or minGreen forced stay
  if (!bestTerminal) {
    const fallbackDur = computeRecommendedDuration(
      rootState,
      rootState.currentPhase,
      minGreen,
      maxGreen
    );
    return {
      phase: rootState.currentPhase,
      duration: fallbackDur,
      internal: {
        algorithm: 'A* Search',
        nodesExpanded,
        bestCostF: rootH,
        sequence: [{ phase: rootState.currentPhase, duration: fallbackDur }],
      },
    };
  }

  const chosen = bestTerminal.firstAction || {
    phase: rootState.currentPhase,
    duration: computeRecommendedDuration(rootState, rootState.currentPhase, minGreen, maxGreen),
  };

  return {
    phase: chosen.phase,
    duration: chosen.duration,
    internal: {
      algorithm: 'A* Search',
      nodesExpanded,
      bestCostF: Number(bestTerminal.f.toFixed(2)),
      sequence: bestTerminal.sequence,
    },
  };
}
