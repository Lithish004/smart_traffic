/**
 * Core Traffic Simulation Engine
 * Handles vehicle physics, multi-lane queueing, signal state transitions,
 * emergency vehicle tracking, scenario traffic generation, and collision avoidance.
 */

export const DIRECTIONS = ['N', 'S', 'E', 'W'];

export const PHASES = {
  NS_GREEN: 'NS_GREEN',
  EW_GREEN: 'EW_GREEN',
  NS_LEFT: 'NS_LEFT',
  EW_LEFT: 'EW_LEFT',
  N_EMERGENCY: 'N_EMERGENCY',
  S_EMERGENCY: 'S_EMERGENCY',
  E_EMERGENCY: 'E_EMERGENCY',
  W_EMERGENCY: 'W_EMERGENCY',
};

export const PHASE_LABELS = {
  NS_GREEN: 'North–South Through',
  EW_GREEN: 'East–West Through',
  NS_LEFT: 'North–South Protected Left',
  EW_LEFT: 'East–West Protected Left',
  N_EMERGENCY: 'North Emergency Priority',
  S_EMERGENCY: 'South Emergency Priority',
  E_EMERGENCY: 'East Emergency Priority',
  W_EMERGENCY: 'West Emergency Priority',
};

export const SCENARIO_PRESETS = {
  balanced: {
    id: 'balanced',
    name: 'Balanced Traffic',
    description: 'Uniform traffic flow across all four approaches.',
    densities: { N: 0.45, S: 0.45, E: 0.45, W: 0.45 },
    emergencyEnabled: false,
  },
  ns_rush: {
    id: 'ns_rush',
    name: 'North-South Rush Hour',
    description: 'Heavy commuter volume along the North-South corridor.',
    densities: { N: 0.88, S: 0.84, E: 0.25, W: 0.25 },
    emergencyEnabled: false,
  },
  ew_rush: {
    id: 'ew_rush',
    name: 'East-West Rush Hour',
    description: 'Peak arterial congestion on East-West approaches.',
    densities: { N: 0.25, S: 0.25, E: 0.88, W: 0.85 },
    emergencyEnabled: false,
  },
  surge: {
    id: 'surge',
    name: 'Sudden Traffic Surge',
    description: 'Rapid arrival waves simulating sudden highway spillover.',
    densities: { N: 0.72, S: 0.55, E: 0.82, W: 0.65 },
    emergencyEnabled: false,
  },
  emergency: {
    id: 'emergency',
    name: 'Emergency Vehicle',
    description: 'Ambulance priority routing through active intersection traffic.',
    densities: { N: 0.55, S: 0.55, E: 0.65, W: 0.6 },
    emergencyEnabled: true,
  },
  random: {
    id: 'random',
    name: 'Random Traffic',
    description: 'Continuously shifting traffic intensity across directions.',
    densities: { N: 0.5, S: 0.5, E: 0.5, W: 0.5 },
    emergencyEnabled: false,
  },
};

export const VEHICLE_SPECS = {
  car: {
    type: 'car',
    length: 28,
    width: 15,
    maxSpeed: 138,
    accel: 96,
    decel: 175,
    colors: ['#38bdf8', '#818cf8', '#f472b6', '#fbbf24', '#34d399', '#cbd5e1', '#fb7185'],
  },
  bus: {
    type: 'bus',
    length: 44,
    width: 17,
    maxSpeed: 106,
    accel: 68,
    decel: 135,
    colors: ['#f59e0b', '#eab308', '#0ea5e9'],
  },
  motorcycle: {
    type: 'motorcycle',
    length: 18,
    width: 9,
    maxSpeed: 156,
    accel: 128,
    decel: 210,
    colors: ['#f97316', '#ef4444', '#a855f7', '#22d3ee'],
  },
  ambulance: {
    type: 'ambulance',
    length: 36,
    width: 17,
    maxSpeed: 165,
    accel: 125,
    decel: 195,
    colors: ['#ffffff'],
  },
};

const WORLD_CENTER = 400;
const STOP_S = 340; // y = 300 from spawn y = -40
const BOX_ENTER_S = 368; // y = 328
const BOX_EXIT_STRAIGHT_S = 512; // y = 472
const TOTAL_STRAIGHT_S = 880;
const RIGHT_ARC_R = 18;
const RIGHT_ARC_LEN = (RIGHT_ARC_R * Math.PI) / 2;
const LEFT_ARC_R = 90;
const LEFT_ARC_LEN = (LEFT_ARC_R * Math.PI) / 2;

function createSeededRandom(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rotatePoint(x, y, dir) {
  const dx = x - WORLD_CENTER;
  const dy = y - WORLD_CENTER;
  switch (dir) {
    case 'N':
      return { x, y, rotOffset: 0 };
    case 'E':
      return { x: WORLD_CENTER - dy, y: WORLD_CENTER + dx, rotOffset: Math.PI / 2 };
    case 'S':
      return { x: WORLD_CENTER - dx, y: WORLD_CENTER - dy, rotOffset: Math.PI };
    case 'W':
      return { x: WORLD_CENTER + dy, y: WORLD_CENTER - dx, rotOffset: -Math.PI / 2 };
    default:
      return { x, y, rotOffset: 0 };
  }
}

export function getVehiclePose(dir, lane, turn, s) {
  let x = 0;
  let y = 0;
  let angle = Math.PI / 2; // North approach travels +y

  if (turn === 'straight') {
    x = lane === 0 ? 382 : 346;
    y = -40 + s;
    angle = Math.PI / 2;
  } else if (turn === 'right') {
    if (s <= BOX_ENTER_S) {
      x = 346;
      y = -40 + s;
      angle = Math.PI / 2;
    } else if (s <= BOX_ENTER_S + RIGHT_ARC_LEN) {
      const a = (s - BOX_ENTER_S) / RIGHT_ARC_R;
      x = 328 + RIGHT_ARC_R * Math.cos(a);
      y = 328 + RIGHT_ARC_R * Math.sin(a);
      angle = Math.PI / 2 + a;
    } else {
      const rem = s - BOX_ENTER_S - RIGHT_ARC_LEN;
      x = 328 - rem;
      y = 346;
      angle = Math.PI;
    }
  } else {
    // Left turn from lane 0
    if (s <= BOX_ENTER_S) {
      x = 382;
      y = -40 + s;
      angle = Math.PI / 2;
    } else if (s <= BOX_ENTER_S + LEFT_ARC_LEN) {
      const a = (s - BOX_ENTER_S) / LEFT_ARC_R;
      x = 472 - LEFT_ARC_R * Math.cos(a);
      y = 328 + LEFT_ARC_R * Math.sin(a);
      angle = Math.PI / 2 - a;
    } else {
      const rem = s - BOX_ENTER_S - LEFT_ARC_LEN;
      x = 472 + rem;
      y = 418;
      angle = 0;
    }
  }

  const rotated = rotatePoint(x, y, dir);
  return {
    x: rotated.x,
    y: rotated.y,
    angle: angle + rotated.rotOffset,
  };
}

export function getExitBoxS(turn) {
  if (turn === 'right') return BOX_ENTER_S + RIGHT_ARC_LEN;
  if (turn === 'left') return BOX_ENTER_S + LEFT_ARC_LEN;
  return BOX_EXIT_STRAIGHT_S;
}

export function getTotalPathS(turn) {
  if (turn === 'right') return BOX_ENTER_S + RIGHT_ARC_LEN + 370;
  if (turn === 'left') return BOX_ENTER_S + LEFT_ARC_LEN + 370;
  return TOTAL_STRAIGHT_S;
}

export function getExitLaneKey(dir, turn) {
  // Returns canonical outgoing corridor identifier so exiting cars keep safe distance
  const map = {
    N: { straight: 'OUT_S_1', right: 'OUT_W_1', left: 'OUT_E_0' },
    S: { straight: 'OUT_N_1', right: 'OUT_E_1', left: 'OUT_W_0' },
    E: { straight: 'OUT_W_1', right: 'OUT_N_1', left: 'OUT_S_0' },
    W: { straight: 'OUT_E_1', right: 'OUT_S_1', left: 'OUT_N_0' },
  };
  return map[dir][turn];
}

export function getOppositeDirection(dir) {
  return { N: 'S', S: 'N', E: 'W', W: 'E' }[dir];
}

export class TrafficSimulationEngine {
  constructor(options = {}) {
    this.seed = options.seed ?? null;
    this.rng = this.seed !== null ? createSeededRandom(this.seed) : () => Math.random();

    this.config = {
      spawnRate: options.spawnRate ?? 1.0,
      minGreen: options.minGreen ?? 6,
      maxGreen: options.maxGreen ?? 28,
      yellowDuration: options.yellowDuration ?? 3,
      allRedDuration: options.allRedDuration ?? 0.8,
      densities: {
        N: options.densities?.N ?? 0.45,
        S: options.densities?.S ?? 0.45,
        E: options.densities?.E ?? 0.45,
        W: options.densities?.W ?? 0.45,
      },
    };

    this.scenario = options.scenario ?? 'balanced';
    this.reset(this.seed);
  }

  reset(newSeed = this.seed) {
    this.seed = newSeed;
    this.rng = this.seed !== null ? createSeededRandom(this.seed) : () => Math.random();

    this.simTime = 0;
    this.vehicles = [];
    this.nextVehicleId = 1;

    // Signal state machine
    this.currentPhase = PHASES.NS_GREEN;
    this.pendingPhase = null;
    this.pendingDuration = 15;
    this.transitionState = 'GREEN'; // 'GREEN' | 'YELLOW' | 'ALL_RED'
    this.phaseElapsed = 0;
    this.greenDuration = 15;
    this.transitionTimer = 0;

    // Last served timestamps for starvation tracking
    this.lastServed = {
      NS_GREEN: 0,
      EW_GREEN: 0,
      NS_LEFT: 0,
      EW_LEFT: 0,
    };

    // Spawn timers per direction
    this.spawnAccumulators = { N: 0.4, S: 0.4, E: 0.4, W: 0.4 };
    this.emergencyTimer = 6;
    this.surgePhaseTimer = 0;
    this.randomShiftTimer = 0;

    // Rolling arrival tracking per direction
    this.arrivalEvents = { N: [], S: [], E: [], W: [] };
    this.passedTimestamps = [];

    // Metrics
    this.totalPassed = 0;
    this.completedWaitSum = 0;
    this.totalDelay = 0;
    this.maxQueueLength = 0;
    this.switchCount = 0;
    this.switchIntervalsSum = 0;
    this.lastSwitchSimTime = 0;

    // Time series for Recharts (sampled every 2s)
    this.history = [];
    this.nextHistorySample = 2;

    // Seed initial vehicles so intersection is alive immediately
    this.seedInitialTraffic();
  }

  seedInitialTraffic() {
    for (const dir of DIRECTIONS) {
      const initialCount = Math.max(1, Math.round(this.config.densities[dir] * 3));
      for (let i = 0; i < initialCount; i++) {
        this.spawnVehicle(dir, { initialOffset: 110 + i * 65 });
      }
    }
  }

  setScenario(scenarioId) {
    this.scenario = scenarioId;
    const preset = SCENARIO_PRESETS[scenarioId];
    if (preset) {
      this.config.densities = { ...preset.densities };
    }
    if (scenarioId === 'emergency') {
      // Spawn an ambulance soon if none active
      const hasAmb = this.vehicles.some((v) => v.type === 'ambulance' && !v.clearedBox);
      if (!hasAmb) {
        const dirs = DIRECTIONS;
        const chosen = dirs[Math.floor(this.rng() * dirs.length)];
        this.spawnVehicle(chosen, { forceType: 'ambulance' });
      }
    }
  }

  setCustomDensities(densities) {
    this.config.densities = {
      N: Math.max(0.05, Math.min(1, densities.N ?? this.config.densities.N)),
      S: Math.max(0.05, Math.min(1, densities.S ?? this.config.densities.S)),
      E: Math.max(0.05, Math.min(1, densities.E ?? this.config.densities.E)),
      W: Math.max(0.05, Math.min(1, densities.W ?? this.config.densities.W)),
    };
  }

  updateConfig(partial) {
    if (partial.spawnRate !== undefined) this.config.spawnRate = partial.spawnRate;
    if (partial.minGreen !== undefined) this.config.minGreen = partial.minGreen;
    if (partial.maxGreen !== undefined) this.config.maxGreen = partial.maxGreen;
    if (partial.densities) this.setCustomDensities(partial.densities);
  }

  triggerEmergency(dir = null) {
    const targetDir = dir || DIRECTIONS[Math.floor(this.rng() * DIRECTIONS.length)];
    return this.spawnVehicle(targetDir, { forceType: 'ambulance' });
  }

  spawnVehicle(dir, options = {}) {
    const rTurn = this.rng();
    const turn = rTurn < 0.24 ? 'left' : rTurn < 0.45 ? 'right' : 'straight';
    const lane = turn === 'left' ? 0 : 1;

    let type = options.forceType;
    if (!type) {
      const rType = this.rng();
      if (rType < 0.12) type = 'bus';
      else if (rType < 0.28) type = 'motorcycle';
      else type = 'car';
    }

    const spec = VEHICLE_SPECS[type];
    const spawnS = options.initialOffset ?? 0;

    // Prevent overlap on spawn
    const laneVehicles = this.vehicles.filter((v) => v.dir === dir && v.lane === lane);
    for (const v of laneVehicles) {
      if (Math.abs(v.s - spawnS) < (v.length + spec.length) * 0.5 + 18) {
        return null;
      }
    }

    const color = spec.colors[Math.floor(this.rng() * spec.colors.length)];
    const pose = getVehiclePose(dir, lane, turn, spawnS);

    const vehicle = {
      id: this.nextVehicleId++,
      dir,
      lane,
      turn,
      type,
      length: spec.length,
      width: spec.width,
      maxSpeed: spec.maxSpeed * (0.94 + this.rng() * 0.12),
      accel: spec.accel,
      decel: spec.decel,
      color,
      s: spawnS,
      speed: spawnS > 0 ? spec.maxSpeed * 0.65 : spec.maxSpeed * 0.78,
      x: pose.x,
      y: pose.y,
      angle: pose.angle,
      waitTime: 0,
      spawnTime: this.simTime,
      clearedBox: false,
      stopS: STOP_S,
      exitBoxS: getExitBoxS(turn),
      totalS: getTotalPathS(turn),
    };

    this.vehicles.push(vehicle);
    this.arrivalEvents[dir].push(this.simTime);
    return vehicle;
  }

  getLaneSignal(dir, lane) {
    const p = this.currentPhase;
    const isYellow = this.transitionState === 'YELLOW';
    const isAllRed = this.transitionState === 'ALL_RED';
    if (isAllRed) return 'red';

    const aspect = isYellow ? 'yellow' : 'green';

    if (p === PHASES.NS_GREEN && (dir === 'N' || dir === 'S')) return aspect;
    if (p === PHASES.EW_GREEN && (dir === 'E' || dir === 'W')) return aspect;
    if (p === PHASES.NS_LEFT && (dir === 'N' || dir === 'S') && lane === 0) return aspect;
    if (p === PHASES.EW_LEFT && (dir === 'E' || dir === 'W') && lane === 0) return aspect;

    if (p === PHASES.N_EMERGENCY && dir === 'N') return aspect;
    if (p === PHASES.S_EMERGENCY && dir === 'S') return aspect;
    if (p === PHASES.E_EMERGENCY && dir === 'E') return aspect;
    if (p === PHASES.W_EMERGENCY && dir === 'W') return aspect;

    return 'red';
  }

  /**
   * Requests a signal phase change or green extension safely through Yellow + All-Red.
   */
  applySignalDecision(targetPhase, duration, { forceEmergency = false } = {}) {
    const clampedDuration = Math.max(
      forceEmergency ? 5 : this.config.minGreen,
      Math.min(this.config.maxGreen, duration)
    );

    if (targetPhase === this.currentPhase) {
      if (this.transitionState === 'GREEN') {
        this.greenDuration = Math.max(this.phaseElapsed + 1, clampedDuration);
      }
      return false;
    }

    // Never abort an active yellow/all-red clearance interval
    if (this.transitionState !== 'GREEN') {
      this.pendingPhase = targetPhase;
      this.pendingDuration = clampedDuration;
      return false;
    }

    // Respect minimum green unless an emergency override requires immediate clearance
    if (!forceEmergency && this.phaseElapsed < this.config.minGreen) {
      return false;
    }

    this.pendingPhase = targetPhase;
    this.pendingDuration = clampedDuration;
    this.transitionState = 'YELLOW';
    this.transitionTimer = this.config.yellowDuration;
    return true;
  }

  updateSignalState(dt) {
    if (this.transitionState === 'GREEN') {
      this.phaseElapsed += dt;
      if (this.lastServed[this.currentPhase] !== undefined) {
        this.lastServed[this.currentPhase] = 0;
      }
      for (const key of Object.keys(this.lastServed)) {
        if (key !== this.currentPhase) {
          this.lastServed[key] += dt;
        }
      }
      return;
    }

    if (this.transitionState === 'YELLOW') {
      this.transitionTimer -= dt;
      if (this.transitionTimer <= 0) {
        this.transitionState = 'ALL_RED';
        this.transitionTimer = this.config.allRedDuration;
      }
      return;
    }

    if (this.transitionState === 'ALL_RED') {
      this.transitionTimer -= dt;
      if (this.transitionTimer <= 0) {
        const next = this.pendingPhase || PHASES.NS_GREEN;
        if (next !== this.currentPhase) {
          this.switchCount += 1;
          this.switchIntervalsSum += this.simTime - this.lastSwitchSimTime;
          this.lastSwitchSimTime = this.simTime;
        }
        this.currentPhase = next;
        this.greenDuration = this.pendingDuration || 12;
        this.pendingPhase = null;
        this.phaseElapsed = 0;
        this.transitionState = 'GREEN';
      }
    }
  }

  getScenarioDensityMultiplier(dir) {
    if (this.scenario === 'surge') {
      // Alternating bursts every 18s
      const cycle = Math.floor(this.simTime / 18) % 3;
      if (cycle === 0 && (dir === 'N' || dir === 'E')) return 1.35;
      if (cycle === 1 && (dir === 'S' || dir === 'W')) return 1.35;
      return 0.75;
    }
    if (this.scenario === 'random') {
      const wave = 0.55 + 0.45 * Math.sin(this.simTime * 0.14 + DIRECTIONS.indexOf(dir) * 1.7);
      return wave;
    }
    return 1.0;
  }

  updateSpawning(dt) {
    // Dynamic random scenario updates densities gently over time
    if (this.scenario === 'random') {
      this.randomShiftTimer += dt;
      if (this.randomShiftTimer >= 10) {
        this.randomShiftTimer = 0;
        for (const d of DIRECTIONS) {
          this.config.densities[d] = Number((0.2 + this.rng() * 0.75).toFixed(2));
        }
      }
    }

    // Emergency scenario spawns periodic ambulances when none active
    if (this.scenario === 'emergency') {
      const activeAmb = this.vehicles.some((v) => v.type === 'ambulance' && !v.clearedBox);
      if (!activeAmb) {
        this.emergencyTimer -= dt;
        if (this.emergencyTimer <= 0) {
          const dir = DIRECTIONS[Math.floor(this.rng() * DIRECTIONS.length)];
          this.spawnVehicle(dir, { forceType: 'ambulance' });
          this.emergencyTimer = 14 + this.rng() * 8;
        }
      }
    }

    for (const dir of DIRECTIONS) {
      const baseDensity = this.config.densities[dir];
      const mult = this.getScenarioDensityMultiplier(dir);
      // Max ~0.55 veh/sec per direction at density=1.0 & spawnRate=1.0
      const vehPerSec = Math.max(0.04, baseDensity * mult * 0.5 * this.config.spawnRate);
      this.spawnAccumulators[dir] += vehPerSec * dt;

      if (this.spawnAccumulators[dir] >= 1) {
        this.spawnAccumulators[dir] -= 1;
        this.spawnVehicle(dir);
      }
    }

    // Prune rolling arrival timestamps older than 20s
    const cutoff = this.simTime - 20;
    for (const dir of DIRECTIONS) {
      this.arrivalEvents[dir] = this.arrivalEvents[dir].filter((t) => t >= cutoff);
    }
    this.passedTimestamps = this.passedTimestamps.filter((t) => t >= this.simTime - 60);
  }

  hasOncomingStraightConflict(vehicle) {
    // Left turn in permissive NS_GREEN or EW_GREEN must yield to oncoming straight/right traffic
    if (vehicle.turn !== 'left') return false;
    if (
      this.currentPhase === PHASES.NS_LEFT ||
      this.currentPhase === PHASES.EW_LEFT ||
      this.currentPhase === PHASES[`${vehicle.dir}_EMERGENCY`]
    ) {
      return false;
    }

    const opp = getOppositeDirection(vehicle.dir);
    for (const other of this.vehicles) {
      if (other.dir !== opp || other.turn === 'left') continue;
      // If oncoming straight/right vehicle is approaching box closely or inside box
      if (other.s > STOP_S - 85 && other.s < other.exitBoxS + 10) {
        const oppSignal = this.getLaneSignal(opp, other.lane);
        if (oppSignal === 'green' || other.s > STOP_S) {
          return true;
        }
      }
    }
    return false;
  }

  hasSpatialBoxConflict(vehicle) {
    // Hard safety guard inside intersection box so vehicles never collide
    if (vehicle.s < BOX_ENTER_S - 18 || vehicle.s > vehicle.exitBoxS + 10) return false;
    const lookAhead = 22;
    const fx = vehicle.x + Math.cos(vehicle.angle) * lookAhead;
    const fy = vehicle.y + Math.sin(vehicle.angle) * lookAhead;

    for (const other of this.vehicles) {
      if (other.id === vehicle.id) continue;
      // Ignore vehicles on opposite parallel non-crossing paths unless actually close
      const dx = other.x - fx;
      const dy = other.y - fy;
      const dist = Math.hypot(dx, dy);
      const minDist = (vehicle.length + other.length) * 0.36 + 6;
      if (dist < minDist) {
        // Yield if the other vehicle is already deeper in the intersection or in front
        const otherForwardDot =
          (other.x - vehicle.x) * Math.cos(vehicle.angle) +
          (other.y - vehicle.y) * Math.sin(vehicle.angle);
        if (otherForwardDot > 4) {
          return true;
        }
      }
    }
    return false;
  }

  updateVehicles(dt) {
    // Group incoming vehicles by (dir, lane) sorted descending by s (frontmost first)
    const groups = {};
    for (const dir of DIRECTIONS) {
      groups[`${dir}_0`] = [];
      groups[`${dir}_1`] = [];
    }
    const exitGroups = {};

    for (const v of this.vehicles) {
      if (v.s <= v.exitBoxS) {
        groups[`${v.dir}_${v.lane}`].push(v);
      } else {
        const exitKey = getExitLaneKey(v.dir, v.turn);
        if (!exitGroups[exitKey]) exitGroups[exitKey] = [];
        exitGroups[exitKey].push(v);
      }
    }

    for (const key of Object.keys(groups)) {
      groups[key].sort((a, b) => b.s - a.s);
    }
    for (const key of Object.keys(exitGroups)) {
      exitGroups[key].sort((a, b) => b.s - a.s);
    }

    const toRemove = new Set();

    for (const v of this.vehicles) {
      let targetSpeed = v.maxSpeed;
      const signal = this.getLaneSignal(v.dir, v.lane);

      // 1. Signal stop line constraint (only if vehicle hasn't crossed stop line yet)
      if (v.s < v.stopS) {
        const distToStop = v.stopS - v.length * 0.5 - v.s;
        if (signal === 'red' || (signal === 'yellow' && distToStop > 24)) {
          if (distToStop <= 2) {
            targetSpeed = 0;
          } else {
            const safeStopSpeed = Math.sqrt(Math.max(0, 2 * v.decel * 0.85 * distToStop));
            targetSpeed = Math.min(targetSpeed, safeStopSpeed);
          }
        }
      }

      // 2. Permissive left-turn yield right before entering the intersection box
      if (v.turn === 'left' && v.s >= v.stopS - 10 && v.s <= BOX_ENTER_S + 8) {
        if (this.hasOncomingStraightConflict(v)) {
          targetSpeed = Math.min(targetSpeed, 0);
        }
      }

      // 3. Lead vehicle car-following in same lane (before exiting)
      if (v.s <= v.exitBoxS) {
        const laneArr = groups[`${v.dir}_${v.lane}`];
        const idx = laneArr.indexOf(v);
        if (idx > 0) {
          const lead = laneArr[idx - 1];
          const gap = lead.s - lead.length * 0.5 - (v.s + v.length * 0.5);
          const safeGap = 13 + v.speed * 0.42;
          if (gap <= 10) {
            targetSpeed = 0;
          } else if (gap < safeGap + 45) {
            const followSpeed = Math.max(0, ((gap - 10) / (safeGap + 35)) * lead.speed + (gap - 10) * 1.1);
            targetSpeed = Math.min(targetSpeed, followSpeed);
          }
        }
      } else {
        // Outgoing corridor lead vehicle check
        const exitKey = getExitLaneKey(v.dir, v.turn);
        const exitArr = exitGroups[exitKey];
        const idx = exitArr.indexOf(v);
        if (idx > 0) {
          const lead = exitArr[idx - 1];
          const gap = lead.s - lead.length * 0.5 - (v.s + v.length * 0.5);
          if (gap < 28) {
            targetSpeed = Math.min(targetSpeed, Math.max(0, lead.speed * 0.85));
          }
        }
      }

      // 4. Spatial collision guard inside box
      if (this.hasSpatialBoxConflict(v)) {
        targetSpeed = 0;
      }

      // Smooth acceleration / deceleration
      if (v.speed < targetSpeed) {
        v.speed = Math.min(targetSpeed, v.speed + v.accel * dt);
      } else if (v.speed > targetSpeed) {
        v.speed = Math.max(targetSpeed, v.speed - v.decel * dt);
      }

      v.s += v.speed * dt;

      // Track waiting time while queued before stop line
      if (!v.clearedBox && v.s <= v.stopS + 10 && v.speed < 14) {
        v.waitTime += dt;
        this.totalDelay += dt;
      }

      if (!v.clearedBox && v.s > v.exitBoxS) {
        v.clearedBox = true;
        this.totalPassed += 1;
        this.completedWaitSum += v.waitTime;
        this.passedTimestamps.push(this.simTime);
      }

      const pose = getVehiclePose(v.dir, v.lane, v.turn, v.s);
      v.x = pose.x;
      v.y = pose.y;
      v.angle = pose.angle;

      if (v.s >= v.totalS) {
        toRemove.add(v.id);
      }
    }

    if (toRemove.size > 0) {
      this.vehicles = this.vehicles.filter((v) => !toRemove.has(v.id));
    }
  }

  step(dt) {
    const safeDt = Math.min(dt, 0.1);
    this.simTime += safeDt;

    this.updateSignalState(safeDt);
    this.updateSpawning(safeDt);
    this.updateVehicles(safeDt);

    // Update peak queue length
    const snap = this.getTrafficSnapshot();
    const currentPeak = Math.max(
      snap.queues.N,
      snap.queues.S,
      snap.queues.E,
      snap.queues.W
    );
    if (currentPeak > this.maxQueueLength) {
      this.maxQueueLength = currentPeak;
    }

    // Record history sample every 2 simulated seconds
    if (this.simTime >= this.nextHistorySample) {
      this.nextHistorySample += 2;
      const metrics = this.getMetrics();
      this.history.push({
        time: Math.round(this.simTime),
        avgWaitTime: Number(metrics.avgWaitTime.toFixed(2)),
        throughput: Number(metrics.throughput.toFixed(1)),
        totalDelay: Number(metrics.totalDelay.toFixed(1)),
        maxQueue: snap.currentMaxQueue,
        queueN: snap.queues.N,
        queueS: snap.queues.S,
        queueE: snap.queues.E,
        queueW: snap.queues.W,
        densityN: Math.round(snap.densities.N * 100),
        densityS: Math.round(snap.densities.S * 100),
        densityE: Math.round(snap.densities.E * 100),
        densityW: Math.round(snap.densities.W * 100),
      });
      if (this.history.length > 90) {
        this.history.shift();
      }
    }
  }

  getTrafficSnapshot() {
    const queues = { N: 0, S: 0, E: 0, W: 0 };
    const straightQueues = { N: 0, S: 0, E: 0, W: 0 };
    const leftQueues = { N: 0, S: 0, E: 0, W: 0 };
    const waitStats = {
      N: { total: 0, max: 0, count: 0 },
      S: { total: 0, max: 0, count: 0 },
      E: { total: 0, max: 0, count: 0 },
      W: { total: 0, max: 0, count: 0 },
    };

    let emergency = { active: false, direction: null, distance: Infinity };

    for (const v of this.vehicles) {
      if (!v.clearedBox && v.s <= STOP_S + 15) {
        queues[v.dir] += 1;
        if (v.lane === 0) leftQueues[v.dir] += 1;
        else straightQueues[v.dir] += 1;

        waitStats[v.dir].count += 1;
        waitStats[v.dir].total += v.waitTime;
        if (v.waitTime > waitStats[v.dir].max) {
          waitStats[v.dir].max = v.waitTime;
        }
      }

      if (v.type === 'ambulance' && !v.clearedBox) {
        const distToBox = Math.max(0, BOX_ENTER_S - v.s);
        if (!emergency.active || distToBox < emergency.distance) {
          emergency = {
            active: true,
            direction: v.dir,
            distance: Number(distToBox.toFixed(1)),
          };
        }
      }
    }

    const arrivalRates = {};
    const densities = {};
    for (const dir of DIRECTIONS) {
      const empiricalRate = this.arrivalEvents[dir].length / Math.min(20, Math.max(2, this.simTime));
      arrivalRates[dir] = Number(empiricalRate.toFixed(3));
      // Normalized traffic density combining live queue occupancy & flow
      densities[dir] = Number(Math.min(1, queues[dir] / 10).toFixed(2));
    }

    const currentMaxQueue = Math.max(queues.N, queues.S, queues.E, queues.W);

    return {
      simTime: Number(this.simTime.toFixed(2)),
      scenario: this.scenario,
      currentPhase: this.currentPhase,
      transitionState: this.transitionState,
      phaseElapsed: Number(this.phaseElapsed.toFixed(2)),
      greenDuration: Number(this.greenDuration.toFixed(2)),
      greenRemaining:
        this.transitionState === 'GREEN'
          ? Number(Math.max(0, this.greenDuration - this.phaseElapsed).toFixed(1))
          : Number(Math.max(0, this.transitionTimer).toFixed(1)),
      queues,
      straightQueues,
      leftQueues,
      waitStats,
      arrivalRates,
      densities,
      emergency,
      lastServed: { ...this.lastServed },
      currentMaxQueue,
    };
  }

  getMetrics() {
    const activeQueued = this.vehicles.filter((v) => !v.clearedBox && v.s <= STOP_S + 15);
    const activeWaitSum = activeQueued.reduce((sum, v) => sum + v.waitTime, 0);
    const avgWaitTime =
      (this.completedWaitSum + activeWaitSum) /
      Math.max(1, this.totalPassed + activeQueued.length);

    // Rolling 60s throughput if simulation > 20s, else cumulative scaled
    const windowSec = Math.min(60, Math.max(5, this.simTime));
    const throughput = (this.passedTimestamps.length / windowSec) * 60;

    const avgSwitchTime =
      this.switchCount > 0 ? this.switchIntervalsSum / this.switchCount : 0;

    return {
      simTime: Number(this.simTime.toFixed(1)),
      avgWaitTime: Number(avgWaitTime.toFixed(2)),
      totalPassed: this.totalPassed,
      throughput: Number(throughput.toFixed(1)),
      maxQueueLength: this.maxQueueLength,
      totalDelay: Number(this.totalDelay.toFixed(1)),
      avgSwitchTime: Number(avgSwitchTime.toFixed(1)),
      activeVehicles: this.vehicles.length,
    };
  }

  getRenderState() {
    const snap = this.getTrafficSnapshot();
    const metrics = this.getMetrics();
    return {
      ...snap,
      metrics,
      signals: {
        N: [this.getLaneSignal('N', 0), this.getLaneSignal('N', 1)],
        S: [this.getLaneSignal('S', 0), this.getLaneSignal('S', 1)],
        E: [this.getLaneSignal('E', 0), this.getLaneSignal('E', 1)],
        W: [this.getLaneSignal('W', 0), this.getLaneSignal('W', 1)],
      },
      vehicles: this.vehicles.map((v) => ({
        id: v.id,
        dir: v.dir,
        lane: v.lane,
        turn: v.turn,
        type: v.type,
        length: v.length,
        width: v.width,
        color: v.color,
        x: v.x,
        y: v.y,
        angle: v.angle,
        speed: v.speed,
        waitTime: v.waitTime,
      })),
      history: this.history,
    };
  }
}
