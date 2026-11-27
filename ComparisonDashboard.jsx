import React, { useState } from 'react';
import { Play, BarChart3, Award, AlertCircle, Loader2 } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { SCENARIO_PRESETS } from '../engine/trafficSimulation';

const BENCHMARK_SCENARIOS = [
  'balanced',
  'ns_rush',
  'ew_rush',
  'surge',
  'emergency',
];

export default function ComparisonDashboard({ advancedConfig, isDark }) {
  const [durationSeconds, setDurationSeconds] = useState(90);
  const [selectedScenario, setSelectedScenario] = useState('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);

  const runComparison = async () => {
    setLoading(true);
    setError('');
    try {
      const scenariosToRun =
        selectedScenario === 'all' ? BENCHMARK_SCENARIOS : [selectedScenario];
      const res = await fetch('/api/compare/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarios: scenariosToRun,
          durationSeconds,
          seed: 4242,
          config: advancedConfig,
        }),
      });
      if (!res.ok) {
        throw new Error(`Benchmark request failed (${res.status})`);
      }
      const data = await res.json();
      setReport(data);
    } catch (err) {
      setError(
        err.message ||
          'Unable to reach backend decision engine. Ensure the Node.js server is running.'
      );
    } finally {
      setLoading(false);
    }
  };

  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const textStroke = isDark ? '#94a3b8' : '#64748b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    borderColor: isDark ? '#334155' : '#cbd5e1',
    borderRadius: '12px',
    fontSize: '12px',
    color: isDark ? '#f1f5f9' : '#0f172a',
  };

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-emerald-500" />
              Controller Performance Benchmark
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Evaluates Fixed-Time Control, A* Search, Heuristic Search, and Alpha-Beta Pruning
              under identical seeded traffic streams and simulation durations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedScenario}
              onChange={(e) => setSelectedScenario(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-800 dark:text-slate-100"
            >
              <option value="all">All Core Scenarios (5 Runs × 4 Controllers)</option>
              {BENCHMARK_SCENARIOS.map((id) => (
                <option key={id} value={id}>
                  {SCENARIO_PRESETS[id]?.name || id}
                </option>
              ))}
            </select>

            <select
              value={durationSeconds}
              onChange={(e) => setDurationSeconds(Number(e.target.value))}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-800 dark:text-slate-100"
            >
              <option value={60}>60s Simulated</option>
              <option value={90}>90s Simulated</option>
              <option value={120}>120s Simulated</option>
            </select>

            <button
              type="button"
              onClick={runComparison}
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Running Benchmark...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  Run Controlled Comparison
                </>
              )}
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {!report && !loading && (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center">
          <BarChart3 className="w-10 h-10 text-emerald-500 mx-auto mb-3 opacity-80" />
          <h3 className="text-base font-semibold text-slate-800 dark:text-slate-200 mb-1">
            No Benchmark Results Yet
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Click &ldquo;Run Controlled Comparison&rdquo; to execute identical traffic simulations
            across all four controllers and inspect measured performance differences.
          </p>
        </div>
      )}

      {report && (
        <>
          {/* Overall Summary Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
                Average Waiting Time & Throughput Comparison
              </h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.overallSummary}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="name" stroke={textStroke} tick={{ fontSize: 11 }} />
                    <YAxis stroke={textStroke} tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar
                      dataKey="avgWaitTime"
                      name="Avg Wait Time (s)"
                      fill="#f59e0b"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="throughput"
                      name="Throughput (veh/min)"
                      fill="#10b981"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
                Total Vehicle Delay (veh·s) & Peak Queue Comparison
              </h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.overallSummary}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="name" stroke={textStroke} tick={{ fontSize: 11 }} />
                    <YAxis stroke={textStroke} tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar
                      dataKey="totalDelay"
                      name="Avg Total Delay (veh·s)"
                      fill="#f43f5e"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="maxQueueLength"
                      name="Max Queue Length"
                      fill="#38bdf8"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Per-Scenario Detailed Tables & Measured Analysis */}
          <div className="space-y-5">
            {report.scenarios.map((sc) => (
              <section
                key={sc.scenarioId}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-6 shadow-sm"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      {sc.scenarioName}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Duration: {sc.durationSeconds}s simulated per controller
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-medium">
                    <Award className="w-3.5 h-3.5" />
                    Lowest Wait: {sc.winners.lowestWait}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500 dark:text-slate-400">
                        <th className="py-2.5 pr-4">Controller</th>
                        <th className="py-2.5 px-3">Avg Wait Time</th>
                        <th className="py-2.5 px-3">Total Passed</th>
                        <th className="py-2.5 px-3">Throughput</th>
                        <th className="py-2.5 px-3">Max Queue</th>
                        <th className="py-2.5 pl-3">Total Delay</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {sc.results.map((row) => {
                        const isBestWait = row.name === sc.winners.lowestWait;
                        return (
                          <tr
                            key={row.id}
                            className={
                              isBestWait
                                ? 'bg-emerald-500/5 font-medium'
                                : ''
                            }
                          >
                            <td className="py-2.5 pr-4 text-slate-900 dark:text-slate-100">
                              {row.name}
                            </td>
                            <td className="py-2.5 px-3 font-mono">
                              {row.avgWaitTime.toFixed(2)}s
                            </td>
                            <td className="py-2.5 px-3 font-mono">{row.totalPassed}</td>
                            <td className="py-2.5 px-3 font-mono">
                              {row.throughput.toFixed(1)} /min
                            </td>
                            <td className="py-2.5 px-3 font-mono">
                              {row.maxQueueLength}
                            </td>
                            <td className="py-2.5 pl-3 font-mono">
                              {row.totalDelay.toFixed(1)} veh·s
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {sc.analysis}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
