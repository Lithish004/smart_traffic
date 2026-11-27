/**
 * Background AI Decision-Making Engine
 * Executes A* Search, Heuristic Search, Alpha-Beta Pruning, or Fixed-Time Control
 * silently on the server and returns safe signal phase decisions.
 */

import { runAStarSearch } from '../src/algorithms/aStar.js';
import { runHeuristicSearch } from '../src/algorithms/heuristicSearch.js';
import { runAlphaBetaPruning } from '../src/algorithms/alphaBeta.js';
import { runFixedTimeControl } from '../src/algorithms/fixedTime.js';
import {
  STARVATION_WAIT_LIMIT,
  getEmergencyPhaseForDirection,
} from '../src/algorithms/trafficModel.js';

export const VALID_MODES = ['auto', 'astar', 'heuristic', 'alphabeta', 'fixed'];

export class BackendAIEngine {
  constructor() {
    this.internalAuditTrail = [];
  }

  /**
   * Clearly defined Automatic AI Mode controller selection strategy:
   * - Volatile/surge/random traffic -> Alpha-Beta Pruning (minimax resilience against bursts)
   * - Skewed corridor rush hour -> Heuristic Search (fast directional queue prioritization)
   * - Balanced / multi-directional flow -> A* Search (multi-step phase sequence planning)
   */
  selectAutomaticController(snapshot) {
    const scenario = snapshot.scenario || 'balanced';
    if (scenario === 'surge' || scenario === 'random') {
      return 'alphabeta';
    }
    if (scenario === 'ns_rush' || scenario === 'ew_rush') {
      return 'heuristic';
    }

    const q = snapshot.queues || { N: 0, S: 0, E: 0, W: 0 };
    const nsLoad = (q.N || 0) + (q.S || 0);
    const ewLoad = (q.E || 0) + (q.W || 0);
    const maxAxis = Math.max(nsLoad, ewLoad);
    const minAxis = Math.max(1, Math.min(nsLoad, ewLoad));

    const rates = Object.values(snapshot.arrivalRates || { N: 0.2, S: 0.2, E: 0.2, W: 0.2 });
    const meanRate = rates.reduce((a, b) => a + b, 0) / 4;
    const variance = rates.reduce((s, r) => s + (r - meanRate) ** 2, 0) / 4;

    if (variance > 0.015) {
      return 'alphabeta';
    }
    if (maxAxis / minAxis >= 1.65 && maxAxis >= 5) {
      return 'heuristic';
    }
    return 'astar';
  }

  checkStarvationSafeguard(snapshot, minGreen, maxGreen) {
    const ws = snapshot.waitStats || {};
    const q = snapshot.queues || {};
    const lq = snapshot.leftQueues || {};
    const sq = snapshot.straightQueues || {};

    let worstDir = null;
    let worstWait = STARVATION_WAIT_LIMIT;

    for (const dir of ['N', 'S', 'E', 'W']) {
      const wait = ws[dir]?.max || 0;
      const queued = q[dir] || 0;
      if (queued > 0 && wait > worstWait) {
        worstWait = wait;
        worstDir = dir;
      }
    }

    if (!worstDir) return null;

    const preferLeft = (lq[worstDir] || 0) > (sq[worstDir] || 0) * 1.25;
    let targetPhase = 'NS_GREEN';
    if (worstDir === 'N' || worstDir === 'S') {
      targetPhase = preferLeft ? 'NS_LEFT' : 'NS_GREEN';
    } else {
      targetPhase = preferLeft ? 'EW_LEFT' : 'EW_GREEN';
    }

    const dur = Math.max(minGreen, Math.min(maxGreen, Math.ceil((q[worstDir] || 2) * 1.6) + 4));
    return { targetPhase, duration: dur };
  }

  decideSignal(snapshot, mode = 'auto', config = {}) {
    const safeMode = VALID_MODES.includes(mode) ? mode : 'auto';
    const minGreen = Math.max(4, Math.min(20, Number(config.minGreen ?? 6)));
    const maxGreen = Math.max(minGreen + 2, Math.min(60, Number(config.maxGreen ?? 28)));

    const sanitizedConfig = {
      minGreen,
      maxGreen,
      aStarDepth: Math.max(2, Math.min(6, Number(config.aStarDepth ?? 4))),
      alphaBetaDepth: Math.max(2, Math.min(6, Number(config.alphaBetaDepth ?? 4))),
      heuristicWeights: {
        w1: Number(config.heuristicWeights?.w1 ?? 2.4),
        w2: Number(config.heuristicWeights?.w2 ?? 1.6),
        w3: Number(config.heuristicWeights?.w3 ?? 1.2),
        emergencyBonus: Number(config.heuristicWeights?.emergencyBonus ?? 120),
      },
    };

    // 1. Fixed-Time baseline operates strictly on fixed 15s cycle
    if (safeMode === 'fixed') {
      const result = runFixedTimeControl(snapshot);
      return {
        targetPhase: result.phase,
        greenDuration: result.duration,
        forceEmergency: false,
        controlMode: 'fixed',
        optimizationActive: false,
        emergencyActive: false,
        emergencyDirection: null,
        statusLabel: 'Fixed-Time Baseline Active',
      };
    }

    // 2. Emergency vehicle detection and safe priority override
    if (snapshot.emergency?.active && snapshot.emergency.direction) {
      const eDir = snapshot.emergency.direction;
      const ePhase = getEmergencyPhaseForDirection(eDir);
      return {
        targetPhase: ePhase,
        greenDuration: Math.max(minGreen, 10),
        forceEmergency: true,
        controlMode: safeMode,
        optimizationActive: true,
        emergencyActive: true,
        emergencyDirection: eDir,
        statusLabel: `Emergency Priority (${eDir} Corridor)`,
      };
    }

    // 3. Anti-starvation safeguard
    const starvationFix = this.checkStarvationSafeguard(snapshot, minGreen, maxGreen);
    if (starvationFix) {
      return {
        targetPhase: starvationFix.targetPhase,
        greenDuration: starvationFix.duration,
        forceEmergency: false,
        controlMode: safeMode,
        optimizationActive: true,
        emergencyActive: false,
        emergencyDirection: null,
        statusLabel: 'AI Optimization Active (Fairness Guard)',
      };
    }

    // 4. Select and execute the active AI algorithm silently in the background
    const activeStrategy =
      safeMode === 'auto' ? this.selectAutomaticController(snapshot) : safeMode;

    let decision;
    if (activeStrategy === 'astar') {
      decision = runAStarSearch(snapshot, sanitizedConfig);
    } else if (activeStrategy === 'heuristic') {
      decision = runHeuristicSearch(snapshot, sanitizedConfig);
    } else {
      decision = runAlphaBetaPruning(snapshot, sanitizedConfig);
    }

    // Store internal diagnostic record server-side only (never sent to main dashboard)
    this.internalAuditTrail.push({
      simTime: snapshot.simTime ?? 0,
      mode: safeMode,
      selectedStrategy: activeStrategy,
      phase: decision.phase,
      duration: decision.duration,
      internal: decision.internal,
    });
    if (this.internalAuditTrail.length > 100) {
      this.internalAuditTrail.shift();
    }

    const modeLabels = {
      auto: 'Automatic AI Optimization Active',
      astar: 'AI Optimization Active (A* Mode)',
      heuristic: 'AI Optimization Active (Heuristic Mode)',
      alphabeta: 'AI Optimization Active (Adversarial Mode)',
    };

    return {
      targetPhase: decision.phase,
      greenDuration: decision.duration,
      forceEmergency: false,
      controlMode: safeMode,
      optimizationActive: true,
      emergencyActive: false,
      emergencyDirection: null,
      statusLabel: modeLabels[safeMode] || 'AI Optimization Active',
    };
  }
}
