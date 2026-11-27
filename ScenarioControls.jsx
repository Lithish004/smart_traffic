import React, { useState } from 'react';
import {
  Sliders,
  Ambulance,
  ChevronDown,
  ChevronUp,
  Gauge,
  Compass,
  Settings2,
} from 'lucide-react';
import { SCENARIO_PRESETS } from '../engine/trafficSimulation';

export default function ScenarioControls({
  scenario,
  onSelectScenario,
  densities,
  onChangeDensity,
  onTriggerEmergency,
  advancedConfig,
  onChangeAdvancedConfig,
  speed,
  onChangeSpeed,
}) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const scenarios = Object.values(SCENARIO_PRESETS);
  const directionLabels = [
    { key: 'N', name: 'North Approach' },
    { key: 'S', name: 'South Approach' },
    { key: 'E', name: 'East Approach' },
    { key: 'W', name: 'West Approach' },
  ];

  return (
    <div className="space-y-6">
      {/* Scenario Presets */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Compass className="w-5 h-5 text-emerald-500" />
              Traffic Scenario Presets
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Select a traffic condition profile to evaluate adaptive signal responsiveness.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onTriggerEmergency()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30 hover:bg-rose-500/20 transition"
          >
            <Ambulance className="w-4 h-4" />
            Dispatch Ambulance Now
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {scenarios.map((item) => {
            const active = scenario === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectScenario(item.id)}
                className={`text-left p-4 rounded-xl border transition ${
                  active
                    ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/40'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-sm text-slate-900 dark:text-white">
                    {item.name}
                  </span>
                  {active && (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                      Active
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {item.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Custom Directional Traffic Density */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Sliders className="w-5 h-5 text-emerald-500" />
              Custom Directional Density
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Fine-tune incoming traffic load independently for each road approach.
            </p>
          </div>
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {[1, 2, 5].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onChangeSpeed(s)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                  speed === s
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {s}x Speed
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {directionLabels.map((dir) => {
            const val = Math.round((densities[dir.key] ?? 0.45) * 100);
            return (
              <div
                key={dir.key}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    {dir.name}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      {val}% Load
                    </span>
                    <button
                      type="button"
                      onClick={() => onTriggerEmergency(dir.key)}
                      title={`Send ambulance from ${dir.name}`}
                      className="text-[11px] px-2 py-0.5 rounded-md border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 transition"
                    >
                      + Ambulance
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  value={val}
                  onChange={(e) => onChangeDensity(dir.key, Number(e.target.value) / 100)}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* Advanced Signal & Engine Parameters (separated from main dashboard) */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="w-full flex items-center justify-between p-6 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
        >
          <div className="flex items-center gap-3">
            <Settings2 className="w-5 h-5 text-emerald-500" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Advanced Engine & Timing Parameters
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure signal bounds, spawning rate, search depths, and priority weights.
              </p>
            </div>
          </div>
          {showAdvanced ? (
            <ChevronUp className="w-5 h-5 text-slate-400" />
          ) : (
            <ChevronDown className="w-5 h-5 text-slate-400" />
          )}
        </button>

        {showAdvanced && (
          <div className="px-6 pb-6 pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800">
              <div className="flex justify-between text-xs font-medium mb-2">
                <span className="flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-emerald-500" />
                  Vehicle Spawn Rate
                </span>
                <span className="font-mono text-emerald-500">{advancedConfig.spawnRate.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.0}
                step={0.1}
                value={advancedConfig.spawnRate}
                onChange={(e) =>
                  onChangeAdvancedConfig({ spawnRate: Number(e.target.value) })
                }
                className="w-full accent-emerald-500"
              />
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800">
              <div className="flex justify-between text-xs font-medium mb-2">
                <span>Min Green Duration</span>
                <span className="font-mono text-emerald-500">{advancedConfig.minGreen}s</span>
              </div>
              <input
                type="range"
                min={4}
                max={14}
                step={1}
                value={advancedConfig.minGreen}
                onChange={(e) =>
                  onChangeAdvancedConfig({ minGreen: Number(e.target.value) })
                }
                className="w-full accent-emerald-500"
              />
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800">
              <div className="flex justify-between text-xs font-medium mb-2">
                <span>Max Green Duration</span>
                <span className="font-mono text-emerald-500">{advancedConfig.maxGreen}s</span>
              </div>
              <input
                type="range"
                min={16}
                max={45}
                step={1}
                value={advancedConfig.maxGreen}
                onChange={(e) =>
                  onChangeAdvancedConfig({ maxGreen: Number(e.target.value) })
                }
                className="w-full accent-emerald-500"
              />
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800">
              <div className="flex justify-between text-xs font-medium mb-2">
                <span>A* Search Depth</span>
                <span className="font-mono text-emerald-500">{advancedConfig.aStarDepth}</span>
              </div>
              <input
                type="range"
                min={2}
                max={6}
                step={1}
                value={advancedConfig.aStarDepth}
                onChange={(e) =>
                  onChangeAdvancedConfig({ aStarDepth: Number(e.target.value) })
                }
                className="w-full accent-emerald-500"
              />
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800">
              <div className="flex justify-between text-xs font-medium mb-2">
                <span>Alpha-Beta Search Depth</span>
                <span className="font-mono text-emerald-500">{advancedConfig.alphaBetaDepth}</span>
              </div>
              <input
                type="range"
                min={2}
                max={6}
                step={1}
                value={advancedConfig.alphaBetaDepth}
                onChange={(e) =>
                  onChangeAdvancedConfig({ alphaBetaDepth: Number(e.target.value) })
                }
                className="w-full accent-emerald-500"
              />
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Heuristic Priority Weights
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] text-slate-500">
                  Queue (w1)
                  <input
                    type="number"
                    min={0.5}
                    max={5}
                    step={0.2}
                    value={advancedConfig.heuristicWeights.w1}
                    onChange={(e) =>
                      onChangeAdvancedConfig({
                        heuristicWeights: {
                          ...advancedConfig.heuristicWeights,
                          w1: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono"
                  />
                </label>
                <label className="text-[11px] text-slate-500">
                  Wait (w2)
                  <input
                    type="number"
                    min={0.5}
                    max={5}
                    step={0.2}
                    value={advancedConfig.heuristicWeights.w2}
                    onChange={(e) =>
                      onChangeAdvancedConfig({
                        heuristicWeights: {
                          ...advancedConfig.heuristicWeights,
                          w2: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono"
                  />
                </label>
                <label className="text-[11px] text-slate-500">
                  Arrival (w3)
                  <input
                    type="number"
                    min={0.5}
                    max={5}
                    step={0.2}
                    value={advancedConfig.heuristicWeights.w3}
                    onChange={(e) =>
                      onChangeAdvancedConfig({
                        heuristicWeights: {
                          ...advancedConfig.heuristicWeights,
                          w3: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono"
                  />
                </label>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
