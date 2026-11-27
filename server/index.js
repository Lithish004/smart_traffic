import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { BackendAIEngine, VALID_MODES } from './aiEngine.js';
import { runScenarioComparison } from './comparisonRunner.js';
import { SCENARIO_PRESETS } from '../src/engine/trafficSimulation.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '..', 'dist');

const app = express();
const PORT = Number(process.env.PORT || 5000);
const aiEngine = new BackendAIEngine();

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || '*',
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'SmartFlow AI Traffic Signal Engine',
    modes: VALID_MODES,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/scenarios', (_req, res) => {
  res.json({
    scenarios: Object.values(SCENARIO_PRESETS),
  });
});

app.post('/api/signal/decide', (req, res, next) => {
  try {
    const { snapshot, mode, config } = req.body || {};
    if (!snapshot || typeof snapshot !== 'object') {
      return res.status(400).json({
        error: 'Invalid request payload: traffic snapshot is required.',
      });
    }

    const decision = aiEngine.decideSignal(snapshot, mode, config);
    return res.json(decision);
  } catch (err) {
    return next(err);
  }
});

app.post('/api/compare/run', (req, res, next) => {
  try {
    const {
      scenarios = ['balanced', 'ns_rush', 'ew_rush', 'surge', 'emergency'],
      durationSeconds = 90,
      seed = 4242,
      config = {},
    } = req.body || {};

    const clampedDuration = Math.max(30, Math.min(240, Number(durationSeconds) || 90));
    const safeScenarios = Array.isArray(scenarios) && scenarios.length > 0
      ? scenarios.filter((s) => Boolean(SCENARIO_PRESETS[s]))
      : ['balanced', 'ns_rush', 'ew_rush', 'surge', 'emergency'];

    const report = runScenarioComparison({
      scenarios: safeScenarios,
      durationSeconds: clampedDuration,
      seed: Number(seed) || 4242,
      config,
    });

    return res.json(report);
  } catch (err) {
    return next(err);
  }
});

// Serve built frontend static assets in production
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    return res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Centralized error handler
app.use((err, _req, res, _next) => {
  console.error('[Backend AI Error]', err);
  res.status(500).json({
    error: 'Internal traffic decision engine error.',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

app.listen(PORT, () => {
  console.log(`SmartFlow AI Backend listening on http://localhost:${PORT}`);
});
