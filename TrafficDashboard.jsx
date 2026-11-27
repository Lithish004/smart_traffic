import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Sun,
  Moon,
  Activity,
  BarChart3,
  LineChart as LineChartIcon,
  Sliders,
  ShieldCheck,
  Ambulance,
  Clock,
  CarFront,
  Layers,
  TrendingUp,
  Wifi,
  WifiOff,
} from 'lucide-react';
import TrafficCanvas from './TrafficCanvas';
import MetricsDashboard from './MetricsDashboard';
import ComparisonDashboard from './ComparisonDashboard';
import ScenarioControls from './ScenarioControls';
import {
  TrafficSimulationEngine,
  PHASE_LABELS,
  SCENARIO_PRESETS,
} from '../engine/trafficSimulation';

const CONTROL_MODES = [
  { id: 'auto', label: 'Automatic AI Mode' },
  { id: 'astar', label: 'A* Search' },
  { id: 'heuristic', label: 'Heuristic Search' },
  { id: 'alphabeta', label: 'Alpha-Beta Pruning' },
  { id: 'fixed', label: 'Fixed-Time Control' },
];

export default function TrafficDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [isDark, setIsDark] = useState(true);
  const [running, setRunning] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [controlMode, setControlMode] = useState('auto');
  const [scenario, setScenario] = useState('balanced');
  const [backendConnected, setBackendConnected] = useState(false);
  const [optimizationStatus, setOptimizationStatus] = useState('Automatic AI Optimization Active');

  const [densities, setDensities] = useState({ ...SCENARIO_PRESETS.balanced.densities });
  const [advancedConfig, setAdvancedConfig] = useState({
    spawnRate: 1.0,
    minGreen: 6,
    maxGreen: 28,
    aStarDepth: 4,
    alphaBetaDepth: 4,
    heuristicWeights: {
      w1: 2.4,
      w2: 1.6,
      w3: 1.2,
      emergencyBonus: 120,
    },
  });

  const simRef = useRef(null);
  if (!simRef.current) {
    simRef.current = new TrafficSimulationEngine({ scenario: 'balanced' });
  }

  const [renderState, setRenderState] = useState(() => simRef.current.getRenderState());

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  // Ref-mirrors for animation loop
  const runningRef = useRef(running);
  runningRef.current = running;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const modeRef = useRef(controlMode);
  modeRef.current = controlMode;
  const advRef = useRef(advancedConfig);
  advRef.current = advancedConfig;

  const decisionPendingRef = useRef(false);
  const lastDecisionTimeRef = useRef(-10);

  const requestBackendDecision = useCallback(async () => {
    if (decisionPendingRef.current) return;
    const sim = simRef.current;
    if (!sim) return;

    decisionPendingRef.current = true;
    try {
      const snapshot = sim.getTrafficSnapshot();
      const res = await fetch('/api/signal/decide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          snapshot,
          mode: modeRef.current,
          config: advRef.current,
        }),
      });
      if (!res.ok) throw new Error('Backend error');
      const decision = await res.json();
      setBackendConnected(true);
      if (decision.statusLabel) {
        setOptimizationStatus(decision.statusLabel);
      }
      sim.applySignalDecision(decision.targetPhase, decision.greenDuration, {
        forceEmergency: Boolean(decision.forceEmergency),
      });
    } catch {
      setBackendConnected(false);
    } finally {
      decisionPendingRef.current = false;
    }
  }, []);

  // Periodic health check on mount
  useEffect(() => {
    fetch('/api/health')
      .then((r) => (r.ok ? setBackendConnected(true) : setBackendConnected(false)))
      .catch(() => setBackendConnected(false));
  }, []);

  // Main 60fps simulation & backend decision loop
  useEffect(() => {
    let rafId;
    let lastFrameMs = performance.now();

    const tick = (now) => {
      const realDt = Math.min(0.05, (now - lastFrameMs) / 1000);
      lastFrameMs = now;

      const sim = simRef.current;
      if (runningRef.current && sim) {
        const simDt = realDt * speedRef.current;
        // Sub-step physics for stability at 2x / 5x speeds
        const subSteps = Math.max(1, Math.ceil(simDt / 0.04));
        const subDt = simDt / subSteps;
        for (let i = 0; i < subSteps; i++) {
          sim.step(subDt);
        }

        const snap = sim.getTrafficSnapshot();
        const timeSinceDecision = sim.simTime - lastDecisionTimeRef.current;
        const phaseExpired =
          snap.transitionState === 'GREEN' && snap.phaseElapsed >= snap.greenDuration;
        const emergencyUnserved =
          snap.emergency?.active &&
          modeRef.current !== 'fixed' &&
          snap.currentPhase !== `${snap.emergency.direction}_EMERGENCY`;

        if (
          (timeSinceDecision >= 0.9 || phaseExpired || emergencyUnserved) &&
          snap.transitionState === 'GREEN'
        ) {
          lastDecisionTimeRef.current = sim.simTime;
          requestBackendDecision();
        }

        setRenderState(sim.getRenderState());
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [requestBackendDecision]);

  const handleSelectScenario = (scenarioId) => {
    setScenario(scenarioId);
    const preset = SCENARIO_PRESETS[scenarioId];
    if (preset) {
      setDensities({ ...preset.densities });
    }
    simRef.current.setScenario(scenarioId);
    setRenderState(simRef.current.getRenderState());
    lastDecisionTimeRef.current = -10;
  };

  const handleChangeDensity = (dir, value) => {
    setDensities((prev) => {
      const next = { ...prev, [dir]: value };
      simRef.current.setCustomDensities(next);
      return next;
    });
  };

  const handleChangeAdvancedConfig = (patch) => {
    setAdvancedConfig((prev) => {
      const next = { ...prev, ...patch };
      simRef.current.updateConfig({
        spawnRate: next.spawnRate,
        minGreen: next.minGreen,
        maxGreen: next.maxGreen,
      });
      return next;
    });
  };

  const handleReset = () => {
    simRef.current.reset();
    simRef.current.setScenario(scenario);
    simRef.current.setCustomDensities(densities);
    lastDecisionTimeRef.current = -10;
    setRenderState(simRef.current.getRenderState());
  };

  const handleTriggerEmergency = (dir = null) => {
    simRef.current.triggerEmergency(dir);
    setRenderState(simRef.current.getRenderState());
    lastDecisionTimeRef.current = -10;
    requestBackendDecision();
  };

  const handleModeChange = (newMode) => {
    setControlMode(newMode);
    modeRef.current = newMode;
    lastDecisionTimeRef.current = -10;
    requestBackendDecision();
  };

  const navItems = [
    { id: 'overview', label: 'Live Intersection', icon: Activity },
    { id: 'analytics', label: 'Traffic Analytics', icon: LineChartIcon },
    { id: 'comparison', label: 'Performance Comparison', icon: BarChart3 },
    { id: 'scenarios', label: 'Scenarios & Settings', icon: Sliders },
  ];

  const metrics = renderState?.metrics || {
    avgWaitTime: 0,
    totalPassed: 0,
    throughput: 0,
    maxQueueLength: 0,
  };

  const currentModeLabel =
    CONTROL_MODES.find((m) => m.id === controlMode)?.label || 'Automatic AI Mode';
  const isEmergency = Boolean(renderState?.emergency?.active);

  const dirSummary = [
    { key: 'N', label: 'Northbound Inbound' },
    { key: 'S', label: 'Southbound Inbound' },
    { key: 'E', label: 'Eastbound Inbound' },
    { key: 'W', label: 'Westbound Inbound' },
  ];

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Sidebar Navigation */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 justify-between shrink-0">
        <div>
          <div className="flex items-center gap-3 px-2 mb-8">
            <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center text-white font-bold shadow-md shadow-emerald-500/20">
              SF
            </div>
            <div>
              <div className="font-bold text-sm tracking-tight text-slate-900 dark:text-white">
                SmartFlow AI
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Traffic Control Center
              </div>
            </div>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">AI Engine</span>
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                backendConnected ? 'text-emerald-500' : 'text-amber-500'
              }`}
            >
              {backendConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {backendConnected ? 'Connected' : 'Reconnecting'}
            </span>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {controlMode === 'fixed'
              ? 'Fixed 15s cycle running independently of density.'
              : 'Signal timings adapt continuously to live intersection load.'}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header Bar */}
        <header className="sticky top-0 z-20 border-b border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md px-4 sm:px-6 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Smart Traffic Signal Management
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                  isEmergency
                    ? 'bg-rose-500/15 text-rose-500 border-rose-500/30 animate-pulse'
                    : controlMode === 'fixed'
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                    : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {isEmergency ? 'Emergency Priority Active' : optimizationStatus}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-block text-xs font-mono text-slate-500 dark:text-slate-400 mr-2">
                Sim Time: {renderState?.simTime?.toFixed(1)}s
              </span>
              <button
                type="button"
                onClick={() => setIsDark((d) => !d)}
                aria-label="Toggle theme"
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                {isDark ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-700" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile Tabs */}
          <div className="flex lg:hidden gap-1.5 mt-3 overflow-x-auto pb-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                  activeTab === item.id
                    ? 'bg-emerald-500 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto space-y-6">
          {/* Emergency Banner */}
          {isEmergency && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-rose-600 dark:text-rose-300 text-sm font-medium">
                <Ambulance className="w-5 h-5 shrink-0 animate-bounce" />
                <span>
                  Ambulance detected on{' '}
                  <strong>{renderState.emergency.direction}</strong> approach — clearing
                  corridor safely while holding conflicting movements at red.
                </span>
              </div>
              <span className="text-xs font-mono font-semibold text-rose-500">
                {renderState.emergency.distance.toFixed(0)}m to box
              </span>
            </div>
          )}

          {activeTab === 'overview' && (
            <>
              {/* Top KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                    <span>Avg Waiting Time</span>
                    <Clock className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                    {metrics.avgWaitTime.toFixed(1)}s
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                    <span>Total Vehicles Passed</span>
                    <CarFront className="w-4 h-4 text-sky-500" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                    {metrics.totalPassed}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                    <span>Max Queue Length</span>
                    <Layers className="w-4 h-4 text-amber-500" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                    {metrics.maxQueueLength} veh
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                    <span>Traffic Throughput</span>
                    <TrendingUp className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                    {metrics.throughput.toFixed(1)} /min
                  </div>
                </div>
              </div>

              {/* Simulation + Control Sidebar */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* 2D Animated Intersection */}
                <div className="xl:col-span-7">
                  <TrafficCanvas renderState={renderState} isDark={isDark} />
                </div>

                {/* Live Signal Status & Controls */}
                <div className="xl:col-span-5 space-y-5">
                  {/* Signal Status Card */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Active Signal Phase
                        </div>
                        <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                          {PHASE_LABELS[renderState.currentPhase] || renderState.currentPhase}
                        </div>
                      </div>

                      <div className="text-right">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${
                            renderState.transitionState === 'GREEN'
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : renderState.transitionState === 'YELLOW'
                              ? 'bg-amber-500/15 text-amber-500'
                              : 'bg-rose-500/15 text-rose-500'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              renderState.transitionState === 'GREEN'
                                ? 'bg-emerald-500'
                                : renderState.transitionState === 'YELLOW'
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`}
                          />
                          {renderState.transitionState}
                        </span>
                        <div className="text-2xl font-mono font-bold text-slate-900 dark:text-white mt-1">
                          {renderState.greenRemaining?.toFixed(1)}s
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">Control Mode</span>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {currentModeLabel}
                      </span>
                    </div>
                  </div>

                  {/* Simulation & Mode Controls */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 shadow-sm space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setRunning((r) => !r)}
                        className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition ${
                          running
                            ? 'bg-amber-500 hover:bg-amber-600 text-white'
                            : 'bg-emerald-500 hover:bg-emerald-600 text-white'
                        }`}
                      >
                        {running ? (
                          <>
                            <Pause className="w-4 h-4" /> Pause
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4" /> {renderState.simTime > 0 ? 'Resume' : 'Start'}
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleReset}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium transition"
                      >
                        <RotateCcw className="w-4 h-4" /> Reset
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTriggerEmergency()}
                        title="Dispatch Emergency Ambulance"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 hover:bg-rose-500/20 text-sm font-medium transition"
                      >
                        <Ambulance className="w-4 h-4" />
                        Ambulance
                      </button>
                    </div>

                    {/* Speed Control */}
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Simulation Speed
                      </span>
                      <div className="flex gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                        {[1, 2, 5].map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setSpeed(s)}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                              speed === s
                                ? 'bg-emerald-500 text-white shadow-sm'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {s}x
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Algorithm Mode Selector */}
                    <div>
                      <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                        Signal Control Mode
                      </label>
                      <select
                        value={controlMode}
                        onChange={(e) => handleModeChange(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-medium text-slate-900 dark:text-white"
                      >
                        {CONTROL_MODES.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Traffic Scenario Selector */}
                    <div>
                      <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                        Traffic Scenario
                      </label>
                      <select
                        value={scenario}
                        onChange={(e) => handleSelectScenario(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-medium text-slate-900 dark:text-white"
                      >
                        {Object.values(SCENARIO_PRESETS).map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Road Traffic Density Meters */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 shadow-sm space-y-3">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      Approach Traffic Density
                    </div>
                    {dirSummary.map((d) => {
                      const qCount = renderState.queues?.[d.key] ?? 0;
                      const pct = Math.round((renderState.densities?.[d.key] ?? 0) * 100);
                      const barColor =
                        pct >= 70
                          ? 'bg-rose-500'
                          : pct >= 40
                          ? 'bg-amber-500'
                          : 'bg-emerald-500';
                      return (
                        <div key={d.key} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-600 dark:text-slate-300 font-medium">
                              {d.label}
                            </span>
                            <span className="font-mono text-slate-500 dark:text-slate-400">
                              {qCount} queued ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                              style={{ width: `${Math.max(4, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'analytics' && (
            <MetricsDashboard renderState={renderState} isDark={isDark} />
          )}

          {activeTab === 'comparison' && (
            <ComparisonDashboard advancedConfig={advancedConfig} isDark={isDark} />
          )}

          {activeTab === 'scenarios' && (
            <ScenarioControls
              scenario={scenario}
              onSelectScenario={handleSelectScenario}
              densities={densities}
              onChangeDensity={handleChangeDensity}
              onTriggerEmergency={handleTriggerEmergency}
              advancedConfig={advancedConfig}
              onChangeAdvancedConfig={handleChangeAdvancedConfig}
              speed={speed}
              onChangeSpeed={setSpeed}
            />
          )}
        </main>
      </div>
    </div>
  );
}
