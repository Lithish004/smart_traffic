/**
 * Headless Algorithm Performance Comparison Runner
 * Evaluates Fixed-Time, A* Search, Heuristic Search, and Alpha-Beta Pruning
 * under identical seeded simulation traffic and duration.
 */

import { TrafficSimulationEngine, SCENARIO_PRESETS } from '../src/engine/trafficSimulation.js';
import { BackendAIEngine } from './aiEngine.js';

const CONTROLLERS = [
  { id: 'fixed', label: 'Fixed-Time Control' },
  { id: 'astar', label: 'A* Search' },
  { id: 'heuristic', label: 'Heuristic Search' },
  { id: 'alphabeta', label: 'Alpha-Beta Pruning' },
];

export function runSingleBenchmark({
  controllerMode,
  scenarioId,
  durationSeconds = 90,
  seed = 202611,
  config = {},
}) {
  const sim = new TrafficSimulationEngine({
    seed,
    scenario: scenarioId,
    spawnRate: config.spawnRate ?? 1.0,
    minGreen: config.minGreen ?? 6,
    maxGreen: config.maxGreen ?? 28,
    densities: config.customDensities || SCENARIO_PRESETS[scenarioId]?.densities,
  });
  sim.setScenario(scenarioId);

  const ai = new BackendAIEngine();
  const dt = 0.1;
  const totalSteps = Math.round(durationSeconds / dt);
  let decisionAccumulator = 0.5; // trigger initial decision quickly

  for (let step = 0; step < totalSteps; step++) {
    sim.step(dt);
    decisionAccumulator += dt;

    const snap = sim.getTrafficSnapshot();
    const shouldDecide =
      decisionAccumulator >= 1.0 ||
      (snap.transitionState === 'GREEN' && snap.phaseElapsed >= snap.greenDuration) ||
      (snap.emergency?.active && controllerMode !== 'fixed');

    if (shouldDecide && snap.transitionState === 'GREEN') {
      decisionAccumulator = 0;
      const decision = ai.decideSignal(snap, controllerMode, config);
      sim.applySignalDecision(decision.targetPhase, decision.greenDuration, {
        forceEmergency: decision.forceEmergency,
      });
    }
  }

  const metrics = sim.getMetrics();
  return {
    controller: controllerMode,
    ...metrics,
  };
}

export function runScenarioComparison({
  scenarios = ['balanced', 'ns_rush', 'ew_rush', 'surge', 'emergency'],
  durationSeconds = 90,
  seed = 4242,
  config = {},
}) {
  const scenarioResults = [];

  for (let sIdx = 0; sIdx < scenarios.length; sIdx++) {
    const scenarioId = scenarios[sIdx];
    const scenarioSeed = seed + sIdx * 97;
    const preset = SCENARIO_PRESETS[scenarioId] || {
      id: scenarioId,
      name: scenarioId,
    };

    const runs = CONTROLLERS.map((ctrl) => {
      const measured = runSingleBenchmark({
        controllerMode: ctrl.id,
        scenarioId,
        durationSeconds,
        seed: scenarioSeed,
        config,
      });
      return {
        id: ctrl.id,
        name: ctrl.label,
        avgWaitTime: measured.avgWaitTime,
        totalPassed: measured.totalPassed,
        throughput: measured.throughput,
        maxQueueLength: measured.maxQueueLength,
        totalDelay: measured.totalDelay,
        avgSwitchTime: measured.avgSwitchTime,
      };
    });

    // Determine best performers objectively from measured data
    const lowestWait = [...runs].sort((a, b) => a.avgWaitTime - b.avgWaitTime)[0];
    const highestThroughput = [...runs].sort((a, b) => b.throughput - a.throughput)[0];
    const lowestDelay = [...runs].sort((a, b) => a.totalDelay - b.totalDelay)[0];
    const fixedBaseline = runs.find((r) => r.id === 'fixed');

    const waitReductionPct =
      fixedBaseline && fixedBaseline.avgWaitTime > 0
        ? Number(
            (
              ((fixedBaseline.avgWaitTime - lowestWait.avgWaitTime) /
                fixedBaseline.avgWaitTime) *
              100
            ).toFixed(1)
          )
        : 0;

    const analysis =
      lowestWait.id === 'fixed'
        ? `Under ${preset.name}, Fixed-Time Control matched or slightly outperformed dynamic switching on average waiting time (${lowestWait.avgWaitTime}s), while ${highestThroughput.name} achieved ${highestThroughput.throughput} veh/min throughput.`
        : `Under ${preset.name}, ${lowestWait.name} achieved the lowest average waiting time (${lowestWait.avgWaitTime}s, ${waitReductionPct}% lower than Fixed-Time's ${fixedBaseline?.avgWaitTime}s) and ${lowestDelay.name} recorded the lowest total delay (${lowestDelay.totalDelay} veh·s). Peak throughput was led by ${highestThroughput.name} at ${highestThroughput.throughput} veh/min.`;

    scenarioResults.push({
      scenarioId,
      scenarioName: preset.name,
      durationSeconds,
      results: runs,
      winners: {
        lowestWait: lowestWait.name,
        highestThroughput: highestThroughput.name,
        lowestDelay: lowestDelay.name,
      },
      waitReductionVsFixedPct: waitReductionPct,
      analysis,
    });
  }

  // Aggregate overall averages across all tested scenarios
  const aggregateMap = {};
  for (const ctrl of CONTROLLERS) {
    aggregateMap[ctrl.id] = {
      id: ctrl.id,
      name: ctrl.label,
      avgWaitTime: 0,
      totalPassed: 0,
      throughput: 0,
      maxQueueLength: 0,
      totalDelay: 0,
    };
  }

  for (const sc of scenarioResults) {
    for (const r of sc.results) {
      const agg = aggregateMap[r.id];
      agg.avgWaitTime += r.avgWaitTime;
      agg.totalPassed += r.totalPassed;
      agg.throughput += r.throughput;
      agg.maxQueueLength = Math.max(agg.maxQueueLength, r.maxQueueLength);
      agg.totalDelay += r.totalDelay;
    }
  }

  const count = Math.max(1, scenarioResults.length);
  const overallSummary = Object.values(aggregateMap).map((agg) => ({
    ...agg,
    avgWaitTime: Number((agg.avgWaitTime / count).toFixed(2)),
    throughput: Number((agg.throughput / count).toFixed(1)),
    totalDelay: Number((agg.totalDelay / count).toFixed(1)),
  }));

  return {
    generatedAt: new Date().toISOString(),
    durationSeconds,
    scenarios: scenarioResults,
    overallSummary,
  };
}
