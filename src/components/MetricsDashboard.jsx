import React from 'react';
import {
  Clock,
  CarFront,
  TrendingUp,
  Layers,
  TimerReset,
  Hourglass,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

export default function MetricsDashboard({ renderState, isDark }) {
  const metrics = renderState?.metrics || {
    avgWaitTime: 0,
    totalPassed: 0,
    throughput: 0,
    maxQueueLength: 0,
    totalDelay: 0,
    avgSwitchTime: 0,
  };
  const history = renderState?.history || [];
  const densities = renderState?.densities || { N: 0, S: 0, E: 0, W: 0 };
  const queues = renderState?.queues || { N: 0, S: 0, E: 0, W: 0 };
  const waitStats = renderState?.waitStats || {
    N: { total: 0, max: 0 },
    S: { total: 0, max: 0 },
    E: { total: 0, max: 0 },
    W: { total: 0, max: 0 },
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

  const directionalComparison = [
    {
      direction: 'North',
      density: Math.round(densities.N * 100),
      queue: queues.N,
      delay: Number((waitStats.N?.total || 0).toFixed(1)),
    },
    {
      direction: 'South',
      density: Math.round(densities.S * 100),
      queue: queues.S,
      delay: Number((waitStats.S?.total || 0).toFixed(1)),
    },
    {
      direction: 'East',
      density: Math.round(densities.E * 100),
      queue: queues.E,
      delay: Number((waitStats.E?.total || 0).toFixed(1)),
    },
    {
      direction: 'West',
      density: Math.round(densities.W * 100),
      queue: queues.W,
      delay: Number((waitStats.W?.total || 0).toFixed(1)),
    },
  ];

  const kpiCards = [
    {
      label: 'Avg Vehicle Waiting Time',
      value: `${metrics.avgWaitTime.toFixed(1)}s`,
      icon: Clock,
      accent: 'text-emerald-500',
    },
    {
      label: 'Total Vehicles Passed',
      value: metrics.totalPassed,
      icon: CarFront,
      accent: 'text-sky-500',
    },
    {
      label: 'Traffic Throughput',
      value: `${metrics.throughput.toFixed(1)} /min`,
      icon: TrendingUp,
      accent: 'text-emerald-500',
    },
    {
      label: 'Maximum Queue Length',
      value: `${metrics.maxQueueLength} veh`,
      icon: Layers,
      accent: 'text-amber-500',
    },
    {
      label: 'Total Vehicle Delay',
      value: `${metrics.totalDelay.toFixed(0)} veh·s`,
      icon: Hourglass,
      accent: 'text-rose-500',
    },
    {
      label: 'Avg Signal Switching Time',
      value: `${metrics.avgSwitchTime.toFixed(1)}s`,
      icon: TimerReset,
      accent: 'text-indigo-500',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Required 6 Performance KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 shadow-sm"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <Icon className={`w-4 h-4 ${card.accent}`} />
              </div>
              <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                {card.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* 5 Live Simulation Recharts Graphs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Average Waiting Time Over Time */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
            Average Waiting Time Over Time (seconds)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history}>
                <defs>
                  <linearGradient id="waitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="time" stroke={textStroke} tick={{ fontSize: 11 }} unit="s" />
                <YAxis stroke={textStroke} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="avgWaitTime"
                  name="Avg Wait (s)"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#waitGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Traffic Throughput Comparison */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
            Traffic Throughput Over Time (vehicles / minute)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="time" stroke={textStroke} tick={{ fontSize: 11 }} unit="s" />
                <YAxis stroke={textStroke} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="throughput"
                  name="Throughput (veh/min)"
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Queue Length Over Time */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
            Directional Queue Length Over Time
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="time" stroke={textStroke} tick={{ fontSize: 11 }} unit="s" />
                <YAxis stroke={textStroke} tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="queueN" name="North" stroke="#10b981" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="queueS" name="South" stroke="#38bdf8" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="queueE" name="East" stroke="#f59e0b" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="queueW" name="West" stroke="#f43f5e" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Vehicle Delay Comparison */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
            Cumulative & Active Vehicle Delay (veh·s)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history}>
                <defs>
                  <linearGradient id="delayGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="time" stroke={textStroke} tick={{ fontSize: 11 }} unit="s" />
                <YAxis stroke={textStroke} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="totalDelay"
                  name="Total Delay (veh·s)"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  fill="url(#delayGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 5. Traffic Density Comparison */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
            Live Directional Traffic Density & Queue Comparison
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={directionalComparison}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="direction" stroke={textStroke} tick={{ fontSize: 12 }} />
                <YAxis stroke={textStroke} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="density" name="Density (%)" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="queue" name="Queued Vehicles" fill="#38bdf8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="delay" name="Active Queue Delay (s)" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
