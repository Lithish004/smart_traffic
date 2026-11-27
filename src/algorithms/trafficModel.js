/**
 * Shared Traffic State-Space Model for AI Search & Decision Algorithms
 * Provides state extraction, phase transition simulation, and safety bounds.
 */

export const CANDIDATE_PHASES = ['NS_GREEN', 'EW_GREEN', 'NS_LEFT', 'EW_LEFT'];

export const SATURATION_FLOW = {
  THROUGH: 0.74, // vehicles per second per through/right lane
  PROTECTED_LEFT: 0.62, // vehicles per second per protected left lane
  PERMISSIVE_LEFT: 0.2, // vehicles per second yielding to oncoming straight
};

export const SWITCH_OVERHEAD_SECONDS = 3.8; // 3.0s yellow + 0.8s all-red
export const STARVATION_WAIT_LIMIT = 40; // seconds before anti-starvation priority kicks in

export function createSearchState(snapshot) {
  const sq = snapshot.straightQueues || { N: 0, S: 0, E: 0, W: 0 };
  const lq = snapshot.leftQueues || { N: 0, S: 0, E: 0, W: 0 };
  const ws = snapshot.waitStats || {
    N: { max: 0, total: 0, count: 0 },
    S: { max: 0, total: 0, count: 0 },
    E: { max: 0, total: 0, count: 0 },
    W: { max: 0, total: 0, count: 0 },
  };
  const ar = snapshot.arrivalRates || { N: 0.2, S: 0.2, E: 0.2, W: 0.2 };

  return {
    queues: {
      N_S: sq.N || 0,
      N_L: lq.N || 0,
      S_S: sq.S || 0,
      S_L: lq.S || 0,
      E_S: sq.E || 0,
      E_L: lq.E || 0,
      W_S: sq.W || 0,
      W_L: lq.W || 0,
    },
    maxWaits: {
      N: ws.N?.max || 0,
      S: ws.S?.max || 0,
      E: ws.E?.max || 0,
      W: ws.W?.max || 0,
    },
    arrivalRates: {
      N_S: (ar.N || 0.15) * 0.76,
      N_L: (ar.N || 0.15) * 0.24,
      S_S: (ar.S || 0.15) * 0.76,
      S_L: (ar.S || 0.15) * 0.24,
      E_S: (ar.E || 0.15) * 0.76,
      E_L: (ar.E || 0.15) * 0.24,
      W_S: (ar.W || 0.15) * 0.76,
      W_L: (ar.W || 0.15) * 0.24,
    },
    currentPhase: snapshot.currentPhase || 'NS_GREEN',
    phaseElapsed: snapshot.phaseElapsed || 0,
    lastServed: {
      NS_GREEN: snapshot.lastServed?.NS_GREEN ?? 0,
      EW_GREEN: snapshot.lastServed?.EW_GREEN ?? 0,
      NS_LEFT: snapshot.lastServed?.NS_LEFT ?? 0,
      EW_LEFT: snapshot.lastServed?.EW_LEFT ?? 0,
    },
    emergency: snapshot.emergency || { active: false, direction: null, distance: Infinity },
  };
}

export function getPhaseDemand(state, phase) {
  const q = state.queues;
  switch (phase) {
    case 'NS_GREEN':
      return q.N_S + q.S_S + 0.35 * (q.N_L + q.S_L);
    case 'EW_GREEN':
      return q.E_S + q.W_S + 0.35 * (q.E_L + q.W_L);
    case 'NS_LEFT':
      return q.N_L + q.S_L;
    case 'EW_LEFT':
      return q.E_L + q.W_L;
    default:
      return 0;
  }
}

export function computeRecommendedDuration(state, phase, minGreen = 6, maxGreen = 28) {
  const demand = getPhaseDemand(state, phase);
  if (demand <= 0.5) return minGreen;
  // Estimate clearing time at saturation flow plus buffer for incoming platoon
  const rate = phase.endsWith('_LEFT') ? SATURATION_FLOW.PROTECTED_LEFT * 1.4 : SATURATION_FLOW.THROUGH * 1.6;
  const est = Math.ceil(demand / rate) + 3;
  return Math.max(minGreen, Math.min(maxGreen, est));
}

export function getServedLanes(phase) {
  switch (phase) {
    case 'NS_GREEN':
      return {
        N_S: SATURATION_FLOW.THROUGH,
        S_S: SATURATION_FLOW.THROUGH,
        N_L: SATURATION_FLOW.PERMISSIVE_LEFT,
        S_L: SATURATION_FLOW.PERMISSIVE_LEFT,
      };
    case 'EW_GREEN':
      return {
        E_S: SATURATION_FLOW.THROUGH,
        W_S: SATURATION_FLOW.THROUGH,
        E_L: SATURATION_FLOW.PERMISSIVE_LEFT,
        W_L: SATURATION_FLOW.PERMISSIVE_LEFT,
      };
    case 'NS_LEFT':
      return {
        N_L: SATURATION_FLOW.PROTECTED_LEFT,
        S_L: SATURATION_FLOW.PROTECTED_LEFT,
      };
    case 'EW_LEFT':
      return {
        E_L: SATURATION_FLOW.PROTECTED_LEFT,
        W_L: SATURATION_FLOW.PROTECTED_LEFT,
      };
    default:
      return {};
  }
}

export function simulatePhaseTransition(state, nextPhase, greenDuration, arrivalMultiplier = null) {
  const isSwitch = nextPhase !== state.currentPhase;
  const switchTime = isSwitch ? SWITCH_OVERHEAD_SECONDS : 0;
  const totalDt = switchTime + greenDuration;
  const servedRates = getServedLanes(nextPhase);

  const nextQueues = {};
  let totalStepDelay = 0;
  let servedCount = 0;

  const laneKeys = Object.keys(state.queues);
  for (const key of laneKeys) {
    const dir = key[0];
    const mult = arrivalMultiplier ? arrivalMultiplier[dir] ?? 1.0 : 1.0;
    const rateIn = state.arrivalRates[key] * mult;
    const qStart = state.queues[key];

    // Queue accumulates during switch clearance interval
    const qAfterSwitch = qStart + rateIn * switchTime;
    const avgDuringSwitch = (qStart + qAfterSwitch) * 0.5;
    totalStepDelay += avgDuringSwitch * switchTime;

    // During green duration
    const dischargeRate = servedRates[key] || 0;
    const maxDischarge = dischargeRate * greenDuration;
    const totalAvailable = qAfterSwitch + rateIn * greenDuration;
    const discharged = Math.min(totalAvailable, maxDischarge);
    const qEnd = Math.max(0, totalAvailable - discharged);

    servedCount += discharged;
    const avgDuringGreen = (qAfterSwitch + qEnd) * 0.5;
    totalStepDelay += avgDuringGreen * greenDuration;

    nextQueues[key] = qEnd;
  }

  // Update waiting times & starvation pressure
  const nextMaxWaits = { ...state.maxWaits };
  const nextLastServed = { ...state.lastServed };
  const servedDirs =
    nextPhase.startsWith('NS') ? ['N', 'S'] : ['E', 'W'];

  for (const dir of ['N', 'S', 'E', 'W']) {
    const hasQueue = nextQueues[`${dir}_S`] + nextQueues[`${dir}_L`] > 0.4;
    if (servedDirs.includes(dir) && (nextPhase.endsWith('_GREEN') || nextQueues[`${dir}_S`] < 1)) {
      nextMaxWaits[dir] = Math.max(0, nextMaxWaits[dir] - greenDuration * 0.75);
    } else if (hasQueue) {
      nextMaxWaits[dir] += totalDt;
    } else {
      nextMaxWaits[dir] = 0;
    }
  }

  for (const p of CANDIDATE_PHASES) {
    if (p === nextPhase) {
      nextLastServed[p] = 0;
    } else {
      nextLastServed[p] = (nextLastServed[p] || 0) + totalDt;
    }
  }

  // Switching penalty discourages rapid oscillation with empty queues
  const switchPenalty = isSwitch ? 4.5 : 0;

  // Starvation penalty if any non-empty direction waits beyond STARVATION_WAIT_LIMIT
  let starvationPenalty = 0;
  for (const dir of ['N', 'S', 'E', 'W']) {
    const qDir = nextQueues[`${dir}_S`] + nextQueues[`${dir}_L`];
    if (qDir > 0.5 && nextMaxWaits[dir] > STARVATION_WAIT_LIMIT) {
      starvationPenalty += (nextMaxWaits[dir] - STARVATION_WAIT_LIMIT) * 3.5;
    }
  }

  const nextState = {
    queues: nextQueues,
    maxWaits: nextMaxWaits,
    arrivalRates: state.arrivalRates,
    currentPhase: nextPhase,
    phaseElapsed: greenDuration,
    lastServed: nextLastServed,
    emergency: state.emergency,
  };

  return {
    nextState,
    stepCost: totalStepDelay + switchPenalty + starvationPenalty,
    servedCount,
  };
}

export function getEmergencyPhaseForDirection(dir) {
  switch (dir) {
    case 'N':
      return 'N_EMERGENCY';
    case 'S':
      return 'S_EMERGENCY';
    case 'E':
      return 'E_EMERGENCY';
    case 'W':
      return 'W_EMERGENCY';
    default:
      return 'NS_GREEN';
  }
}
