# Smart Traffic Signal Optimization Using AI Search and Decision-Making Techniques

**SmartFlow AI** is an interactive, real-time Smart Traffic Signal Optimization System built with React, HTML5 Canvas, Recharts, Node.js, and Express.js. It evaluates live four-way intersection dynamics and silently optimizes traffic signal phases in the background using **A* Search**, **Heuristic Search (Greedy Best-First)**, and **Minimax with Alpha-Beta Pruning**, benchmarked against a **Traditional Fixed-Time Signal Controller**.

---

## 1. Introduction

Urban road networks experience severe congestion at signalized intersections where static, pre-timed signal cycles fail to adapt to fluctuating directional demand. Fixed-time controllers allocate equal green intervals regardless of whether an approach is empty or heavily queued, leading to excessive vehicle waiting times, wasted fuel, elevated emissions, and delayed emergency response.

This project models an intelligent four-way intersection controlled by a dedicated **AI Decision-Making Engine**. While the operator dashboard presents a clean, real-time traffic management interface (live intersection simulation, signal countdowns, traffic density meters, emergency overrides, and analytics), the backend continuously executes classical AI search and adversarial decision-making algorithms to select optimal signal phases and green-light durations.

---

## 2. Problem Statement

Traditional fixed-time traffic light controllers suffer from three fundamental inefficiencies:

1. **Inability to Adapt to Dynamic Demand**: A rigid 15-second North–South / 15-second East–West cycle wastes green time on low-density approaches while heavy queues accumulate on orthogonal corridors.
2. **Lack of Multi-Step Foresight and Adversarial Resilience**: Simple reactive timers cannot plan phase sequences across upcoming arrivals or guard against sudden traffic surges.
3. **Absence of Emergency Corridor Prioritization**: Standard fixed cycles cannot safely interrupt and transition signals to clear approaching emergency vehicles such as ambulances.

The problem is to design and implement a real-time traffic signal control system that models intersection states formally and optimizes signal timing via **A* Search**, **Heuristic Search**, and **Alpha-Beta Pruning** while maintaining strict signal safety invariants (yellow/all-red clearance intervals, minimum/maximum green limits, anti-starvation, and collision avoidance).

---

## 3. Project Objectives

- Simulate a realistic, continuous, multi-lane, top-down 2D four-way intersection with cars, buses, motorcycles, and emergency vehicles (ambulances).
- Implement three genuine AI decision-making algorithms independently in modular JavaScript:
  - **A* Search** for optimal multi-step signal phase sequence planning.
  - **Heuristic Search (Greedy Best-First)** using a weighted multi-factor traffic urgency heuristic.
  - **Minimax with Alpha-Beta Pruning** modeling signal control against worst-case traffic surges.
- Execute all AI algorithms silently in a Node.js/Express backend without exposing internal search trees, node expansions, or mathematical internals on the operational dashboard.
- Implement a **Traditional Fixed-Time Control** baseline (15s North–South Green, 3s Yellow, 15s East–West Green, 3s Yellow).
- Provide an **Automatic AI Mode** that dynamically selects the most suitable algorithm based on current traffic conditions and scenario volatility.
- Deliver real-time analytics and a controlled benchmark comparison module using actual simulation measurements.

---

## 4. Existing System

Conventional intersection control relies predominantly on **Fixed-Time (Pre-Timed) Signal Plans** or basic loop-detector actuation:

- **Fixed Timing**: Cycles through `NS_GREEN (15s) → Yellow (3s) → EW_GREEN (15s) → Yellow (3s)` regardless of queue lengths.
- **Disadvantages**:
  - High average waiting time during asymmetric rush hours (e.g., heavy North–South demand with near-empty East–West lanes).
  - Unbounded queue buildup during sudden arrival surges.
  - No mechanism to detect and prioritize emergency vehicles.
  - High cumulative vehicle delay and stop-and-go fuel wastage.

---

## 5. Proposed System

The proposed **SmartFlow AI** system separates **Traffic Simulation & Presentation** from **Background AI Decision-Making**:

1. **Continuous Sensing**: Queue lengths (through and left-turn lanes), per-direction waiting times, rolling arrival rates, and ambulance presence are extracted every simulation cycle.
2. **Backend AI Processing**: The Express.js AI engine evaluates candidate conflict-free phases (`NS_GREEN`, `EW_GREEN`, `NS_LEFT`, `EW_LEFT`) using the selected AI algorithm (`A*`, `Heuristic Search`, `Alpha-Beta Pruning`, or `Automatic AI`).
3. **Safe Actuation**: Decisions pass through safety guards (minimum/maximum green enforcement, starvation prevention, yellow & all-red clearance transitions, and emergency corridor override) before updating the live intersection signals.
4. **Operational Dashboard**: Presents only real-time traffic visualization, active phase/countdown, optimization status, density meters, performance analytics, and side-by-side controller comparisons.

---

## 6. System Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                      React + Vite Frontend (UI)                      │
│  ┌────────────────────┐  ┌──────────────────┐  ┌──────────────────┐  │
│  │  TrafficCanvas     │  │ MetricsDashboard │  │ ComparisonDash   │  │
│  │  (HTML5 2D Engine) │  │ (Recharts Live)  │  │ (Benchmark UI)   │  │
│  └─────────▲──────────┘  └────────▲─────────┘  └────────▲─────────┘  │
│            │                      │                     │            │
│  ┌─────────┴──────────────────────┴─────────────────────┴─────────┐  │
│  │       TrafficSimulationEngine (src/engine/trafficSimulation)   │  │
│  └─────────────────────────────┬──────────────────────────────────┘  │
└────────────────────────────────┼─────────────────────────────────────┘
                                 │ REST API (JSON over HTTP /api/*)
┌────────────────────────────────▼─────────────────────────────────────┐
│                   Node.js + Express Backend (server/)                │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │                BackendAIEngine (server/aiEngine.js)            │  │
│  │  • Automatic Strategy Selector  • Emergency Priority Override  │  │
│  │  • Safety & Starvation Guards   • Comparison Runner            │  │
│  └──────┬──────────────────┬──────────────────┬───────────────────┘  │
│         │                  │                  │                      │
│  ┌──────▼──────┐    ┌──────▼──────┐    ┌──────▼──────┐               │
│  │  aStar.js   │    │ heuristic   │    │ alphaBeta   │               │
│  │  (f=g+h)    │    │ Search.js   │    │ .js         │               │
│  └─────────────┘    └─────────────┘    └─────────────┘               │
└──────────────────────────────────────────────────────────────────────┘
```

### Project Directory Layout

- `src/engine/trafficSimulation.js` — Vehicle physics, multi-lane queueing, signal transitions, collision avoidance, and metrics collection.
- `src/algorithms/trafficModel.js` — Shared state-space model, saturation flow discharge equations, and safety bounds.
- `src/algorithms/aStar.js` — A* Search with binary Min-Heap priority queue.
- `src/algorithms/heuristicSearch.js` — Weighted Greedy Best-First Search.
- `src/algorithms/alphaBeta.js` — Minimax decision tree with Alpha-Beta Pruning.
- `src/algorithms/fixedTime.js` — Traditional 15s fixed-cycle baseline controller.
- `src/components/TrafficCanvas.jsx` — Animated 2D HTML5 Canvas intersection renderer.
- `src/components/TrafficDashboard.jsx` — Main operational dashboard and control loop.
- `src/components/MetricsDashboard.jsx` — Real-time performance metrics and 5 Recharts visualizations.
- `src/components/ComparisonDashboard.jsx` — Controlled multi-algorithm benchmark UI.
- `src/components/ScenarioControls.jsx` — Scenario presets, directional density sliders, and advanced parameter settings.
- `server/index.js`, `server/aiEngine.js`, `server/comparisonRunner.js` — Express REST APIs, silent AI orchestrator, and deterministic benchmark runner.

---

## 7. Hardware Requirements

| Component | Minimum Requirement | Recommended |
| :--- | :--- | :--- |
| **Processor** | Dual-Core 2.0 GHz (Intel i3 / Ryzen 3) | Quad-Core 2.5 GHz+ (Intel i5 / Ryzen 5) |
| **RAM** | 4 GB | 8 GB or higher |
| **Storage** | 500 MB free disk space | 1 GB SSD |
| **Display** | 1280 × 720 resolution | 1920 × 1080 Full HD |

---

## 8. Software Requirements

| Layer | Technology / Tool |
| :--- | :--- |
| **Operating System** | Windows 10 / 11 (or macOS / Linux) |
| **Runtime** | Node.js v18+ & npm v9+ |
| **Frontend Framework** | React 18, Vite 6, Tailwind CSS 3 |
| **Visualization & Icons** | HTML5 Canvas API, Recharts 2, Lucide React |
| **Backend Framework** | Express.js 4, CORS, dotenv |

---

## 9. Traffic Simulation Methodology

The intersection operates in an $800 \times 800$ logical world space centered at $(400, 400)$ with four bidirectional approaches (`N`, `S`, `E`, `W`). Each approach has two incoming lanes and two outgoing lanes:

- **Lane 0 (Inner)**: Left-turn corridor (permissive yield during `NS_GREEN`/`EW_GREEN`, protected arrow during `NS_LEFT`/`EW_LEFT`).
- **Lane 1 (Outer)**: Straight and right-turn corridor.

### Vehicle Physics & Collision Avoidance

Each vehicle tracks arc-length progress $s$ along its exact geometric path (linear approach, circular turning arc of radius $R=18$ for right turns and $R=90$ for left turns, and linear exit). Velocity updates follow smooth acceleration/deceleration car-following dynamics:

$$v_{\text{safe}} = \sqrt{2 \cdot a_{\text{decel}} \cdot 0.85 \cdot d_{\text{stop}}}$$

Four independent safety layers prevent collisions:
1. **Signal Stop-Line Constraint**: Vehicles upstream of the stop line decelerate smoothly to rest before the crosswalk on red or yellow.
2. **Car-Following Headway**: Maintains minimum bumper-to-bumper spacing ($13 + 0.42v$ units) behind the lead vehicle in the same lane or outgoing corridor.
3. **Permissive Left-Turn Yielding**: Left-turning vehicles check oncoming straight/right traffic inside the conflict zone before entering the turning arc.
4. **Spatial Box Guard**: Detects forward proximity inside the intersection box to guarantee zero overlapping trajectories.

---

## 10. State-Space Representation

Each search state $S$ in the AI engine encapsulates the intersection snapshot:

$$S = \langle Q, W, \Lambda, \phi, t_{\text{elapsed}}, L_{\text{served}}, E \rangle$$

where:
- $Q = \{N_S, N_L, S_S, S_L, E_S, E_L, W_S, W_L\} \in \mathbb{R}_{\ge 0}^8$: queue lengths for straight/right (`_S`) and left-turn (`_L`) lanes across all four directions.
- $W = \{W_N, W_S, W_E, W_W\}$: maximum waiting time (seconds) per approach.
- $\Lambda = \{\lambda_{N_S}, \dots, \lambda_{W_L}\}$: rolling vehicle arrival rates (veh/s).
- $\phi \in \{\text{NS\_GREEN}, \text{EW\_GREEN}, \text{NS\_LEFT}, \text{EW\_LEFT}\}$: active signal phase.
- $t_{\text{elapsed}}$: elapsed time in current green phase.
- $L_{\text{served}}$: time elapsed since each phase was last served (anti-starvation tracking).
- $E = \langle \text{active}, \text{dir}, \text{dist} \rangle$: emergency vehicle indicator.

### Transition Model

Selecting a phase $\phi'$ for green duration $d \in [d_{\min}, d_{\max}]$ incurs switching clearance $t_{\text{sw}} = 3.8\text{s}$ (3.0s yellow + 0.8s all-red) whenever $\phi' \neq \phi$:

$$Q_k^{\text{sw}} = Q_k + \lambda_k \cdot t_{\text{sw}}$$
$$Q_k' = \max\left(0,\; Q_k^{\text{sw}} + \lambda_k \cdot d - \mu_k(\phi') \cdot d\right)$$

where $\mu_k(\phi')$ is the saturation discharge rate ($\mu_{\text{through}} = 0.74\text{ veh/s}$, $\mu_{\text{left}} = 0.62\text{ veh/s}$, $\mu_{\text{permissive}} = 0.20\text{ veh/s}$).

---

## 11. A* Search Algorithm

A* Search plans a multi-step sequence of future signal phases up to configurable depth $D_{\text{A*}}$ (default 4) using a binary Min-Heap priority queue ordered by:

$$f(n) = g(n) + h(n)$$

- **$g(n)$ (Actual Accumulated Cost)**: Sum of vehicle-seconds of delay accrued during switch clearance and green intervals from the root state to node $n$, plus switching penalty ($4.5$) and starvation penalties if $W_{\text{dir}} > 40\text{s}$.
- **$h(n)$ (Admissible Remaining Delay Estimate)**: Conservative lower bound of delay needed to clear all remaining queues at maximum parallel saturation flow:

$$h(n) = \frac{Q_{\text{NS,S}}^2}{4\mu_{\text{through}}} + \frac{Q_{\text{EW,S}}^2}{4\mu_{\text{through}}} + \frac{Q_{\text{NS,L}}^2}{4\mu_{\text{left}}} + \frac{Q_{\text{EW,L}}^2}{4\mu_{\text{left}}} + 0.15 \sum_{d \in \{N,S,E,W\}} W_d \cdot Q_d$$

The first action $(\phi_1, d_1)$ of the lowest-$f$ terminal sequence is applied to the intersection controller.

---

## 12. Heuristic Search Algorithm

Heuristic Search implements **Greedy Best-First evaluation** over candidate phases $\phi' \in \{\text{NS\_GREEN}, \text{EW\_GREEN}, \text{NS\_LEFT}, \text{EW\_LEFT}\}$. Each candidate phase is projected one step forward with queue-proportional green duration $d \in [d_{\min}, d_{\max}]$, and scored by:

$$h(n) = w_1 \times \text{Queue Length} + w_2 \times \text{Maximum Waiting Time} + w_3 \times \text{Arrival Rate} - \text{Emergency Priority Bonus}$$

The controller selects the phase minimizing $h(\text{nextState})$, subject to minimum/maximum green constraints and an anti-starvation override when any non-empty direction exceeds $40\text{s}$ wait time.

---

## 13. Minimax Algorithm

Minimax models signal timing as a two-player sequential game up to depth $D_{\alpha\beta}$ (default 4):

- **MAX Player (Signal Controller)**: Chooses $(\phi', d)$ to **maximize** traffic utility (equivalently, minimize congestion, queue imbalance, delay, and starvation risk).
- **MIN Player (Adversarial Traffic Environment)**: Selects challenging arrival surge patterns (`NS_SURGE` $1.55\times$ NS, `EW_SURGE` $1.55\times$ EW, or `ALL_PEAK` $1.30\times$ all approaches) to stress-test the controller's choice.

---

## 14. Alpha-Beta Pruning

To search deeper lookahead horizons in real time without unnecessary computation, Minimax is enhanced with **Alpha-Beta Pruning**:

- $\alpha$ tracks the best (highest) utility guaranteed to MAX along the current path.
- $\beta$ tracks the worst (lowest) utility guaranteed to MIN along the current path.
- Candidate phases at MAX nodes are ordered by descending immediate demand to trigger early cutoffs whenever $\beta \le \alpha$.

---

## 15. Cost Function and Heuristic Function

### A* Step Delay Cost

$$\text{StepDelay}(S, \phi', d) = \sum_{k} \left( \frac{Q_k + Q_k^{\text{sw}}}{2} \cdot t_{\text{sw}} + \frac{Q_k^{\text{sw}} + Q_k'}{2} \cdot d \right) + P_{\text{switch}} + P_{\text{starve}}$$

### Heuristic Search Scoring Function

$$h(n) = w_1 \sum_{k} Q_k' + w_2 \max_{d} W_d' + w_3 \left(10 \sum_{d \notin \text{served}(\phi')} \lambda_d\right) - B_{\text{emergency}}$$

Default weights: $w_1 = 2.4$, $w_2 = 1.6$, $w_3 = 1.2$, $B_{\text{emergency}} = 120$.

### Alpha-Beta Terminal Utility

$$U(S) = -\left(0.45 \cdot D_{\text{cum}} + 3.8 \sum_k Q_k + 1.4 |Q_{\text{NS}} - Q_{\text{EW}}| + 2.1 \max_d W_d + P_{\text{emergency}}\right)$$

### Sample Calculation

Suppose North–South has $Q_{\text{NS,S}} = 8$ vehicles ($\lambda_{\text{NS}} = 0.40\text{ veh/s}$, $W_{\text{NS}} = 14\text{s}$), East–West has $Q_{\text{EW,S}} = 2$ vehicles ($\lambda_{\text{EW}} = 0.15\text{ veh/s}$, $W_{\text{EW}} = 6\text{s}$), current phase is `EW_GREEN`, and no emergency is active:

1. **Candidate `NS_GREEN` ($d = 10\text{s}$, switch overhead $t_{\text{sw}} = 3.8\text{s}$)**:
   - During switch: $Q_{\text{NS,S}}^{\text{sw}} = 8 + 0.4(3.8) = 9.52$.
   - During green ($10\text{s}$ at $2 \times 0.74 = 1.48\text{ veh/s}$): up to $14.8$ cleared, so $Q_{\text{NS,S}}' = 0$.
   - East–West accumulates $Q_{\text{EW,S}}' = 2 + 0.15(13.8) = 4.07$, $W_{\text{EW}}' = 6 + 13.8 = 19.8\text{s}$.
   - Heuristic score: $h = 2.4(4.07) + 1.6(19.8) + 1.2(1.5) - 0 = 9.77 + 31.68 + 1.80 = \mathbf{43.25}$.
2. **Candidate `EW_GREEN` (staying on EW for $d = 6\text{s}$, $t_{\text{sw}} = 0$)**:
   - $Q_{\text{EW,S}}' = 0$, while North–South grows to $Q_{\text{NS,S}}' = 8 + 0.4(6) = 10.4$, $W_{\text{NS}}' = 20\text{s}$.
   - Heuristic score: $h = 2.4(10.4) + 1.6(20) + 1.2(4.0) = 24.96 + 32.0 + 4.80 = \mathbf{61.76}$.
3. **Result**: `NS_GREEN` achieves the lower heuristic ($43.25 < 61.76$), so the AI switches cleanly to `NS_GREEN`.

---

## 16. Backend AI Workflow

1. Frontend simulation emits live traffic snapshot to `POST /api/signal/decide`.
2. `BackendAIEngine` validates configuration bounds (`minGreen`, `maxGreen`, depths, weights).
3. If `mode === 'fixed'`, runs `runFixedTimeControl` (15s fixed cycle).
4. Otherwise, checks **Emergency Vehicle Priority**: if an ambulance is detected on direction `D`, overrides immediately with safe transition to `D_EMERGENCY`.
5. Checks **Anti-Starvation Guard**: if any non-empty approach exceeded `40s` max wait, prioritizes that corridor.
6. In **Automatic AI Mode (`auto`)**:
   - Volatile/surge/random traffic $\rightarrow$ **Alpha-Beta Pruning**.
   - Skewed directional rush hour (imbalance $\ge 1.65\times$) $\rightarrow$ **Heuristic Search**.
   - Balanced or multi-directional flow $\rightarrow$ **A* Search**.
7. Returns `{ targetPhase, greenDuration, forceEmergency, optimizationActive, statusLabel }` while retaining internal search diagnostics strictly on the backend.

---

## 17. System Flowchart

```mermaid
flowchart TD
    A["Start Simulation Tick"] --> B["Collect Queues, Wait Times & Arrival Rates"]
    B --> C["Send Snapshot to Backend POST /api/signal/decide"]
    C --> D{"Control Mode?"}
    D -- "Fixed-Time" --> E["Run 15s Fixed Cycle Controller"]
    D -- "AI Mode" --> F{"Emergency Vehicle Detected?"}
    F -- "Yes" --> G["Select Safe Emergency Corridor Phase"]
    F -- "No" --> H{"Starvation Wait > 40s?"}
    H -- "Yes" --> I["Prioritize Starving Approach"]
    H -- "No" --> J{"Active AI Strategy"}
    J -- "Balanced" --> K["Execute A* Search (f = g + h)"]
    J -- "Skewed Rush" --> L["Execute Heuristic Search h(n)"]
    J -- "Surge / Volatile" --> M["Execute Alpha-Beta Pruning"]
    E --> N["Apply Yellow + All-Red Safety Transition"]
    G --> N
    I --> N
    K --> N
    L --> N
    M --> N
    N --> O["Update Traffic Signals & Vehicle Physics"]
    O --> A
```

---

## 18. Algorithm Pseudocode

### A. A* Search

```text
function A_STAR_SIGNAL_SEARCH(rootState, maxDepth):
    openSet <- MinHeap()
    openSet.push({ state: rootState, depth: 0, g: 0, f: h(rootState), firstAction: null })
    bestG <- empty map

    while openSet is not empty and expansions < MAX_EXPANSIONS:
        current <- openSet.pop()
        if current.depth == maxDepth:
            return current.firstAction
        if bestG[key(current)] < current.g:
            continue
        bestG[key(current)] <- current.g

        for each phase in [NS_GREEN, EW_GREEN, NS_LEFT, EW_LEFT]:
            for each duration in candidateDurations(current.state, phase):
                (nextState, stepCost) <- SIMULATE_PHASE(current.state, phase, duration)
                gNext <- current.g + stepCost
                fNext <- gNext + h(nextState)
                openSet.push({
                    state: nextState,
                    depth: current.depth + 1,
                    g: gNext,
                    f: fNext,
                    firstAction: current.firstAction or (phase, duration)
                })
```

### B. Heuristic Search (Greedy Best-First)

```text
function HEURISTIC_SEARCH(state, weights):
    if starvationDetected(state):
        return starvingPhaseDecision(state)
    bestPhase <- state.currentPhase
    bestH <- +INFINITY

    for each phase in [NS_GREEN, EW_GREEN, NS_LEFT, EW_LEFT]:
        duration <- COMPUTE_DURATION(state, phase, minGreen, maxGreen)
        nextState <- SIMULATE_PHASE(state, phase, duration)
        hVal <- w1 * totalQueue(nextState)
              + w2 * maxWaitTime(nextState)
              + w3 * unservedArrivalRate(nextState)
              - emergencyBonusIfServed(nextState, phase)
        if hVal < bestH:
            bestH <- hVal
            bestPhase <- phase
            bestDuration <- duration

    return (bestPhase, bestDuration)
```

### C. Minimax with Alpha-Beta Pruning

```text
function ALPHA_BETA(state, depth, alpha, beta, isMaxPlayer):
    if depth == 0:
        return EVALUATE_UTILITY(state)

    if isMaxPlayer:
        value <- -INFINITY
        for each phase ordered by demand(state, phase) desc:
            nextState <- SIMULATE_PHASE(state, phase, duration)
            value <- max(value, ALPHA_BETA(nextState, depth - 1, alpha, beta, false))
            alpha <- max(alpha, value)
            if beta <= alpha:
                break // Beta cutoff
        return value
    else:
        value <- +INFINITY
        for each adversarialPattern in [NS_SURGE, EW_SURGE, ALL_PEAK]:
            nextState <- SIMULATE_ADVERSARIAL_ARRIVAL(state, adversarialPattern)
            value <- min(value, ALPHA_BETA(nextState, depth - 1, alpha, beta, true))
            beta <- min(beta, value)
            if beta <= alpha:
                break // Alpha cutoff
        return value
```

---

## 19. Implementation Details

- **Frontend–Backend Separation**: `TrafficCanvas.jsx` renders 60 FPS animations using HTML5 Canvas, while signal timing decisions are fetched asynchronously from `POST /api/signal/decide` on the Express server.
- **Hidden Algorithm Internals**: The frontend receives only operational control outputs (`targetPhase`, `greenDuration`, `statusLabel`, `emergencyActive`). All search metrics, node counts, heuristic formulas, and pruned branch counts remain strictly inside `src/algorithms/` and `server/aiEngine.js`.
- **Configurable Parameters**: Search depths, heuristic weights, spawn rate, and min/max green intervals are adjustable inside the collapsible **Advanced Engine & Timing Parameters** panel under **Scenarios & Settings**.

---

## 20. Performance Evaluation

The **Performance Comparison** tab executes `POST /api/compare/run` on the backend (`server/comparisonRunner.js`). For fairness and reproducibility:

- All four controllers (**Fixed-Time Control**, **A* Search**, **Heuristic Search**, and **Alpha-Beta Pruning**) run against identical deterministic seeded random streams (`Mulberry32` PRNG) for the same simulated duration (`60s`, `90s`, or `120s`).
- Measured KPIs:
  - **Average Vehicle Waiting Time (s)**
  - **Total Vehicles Passed**
  - **Traffic Throughput (vehicles/minute)**
  - **Maximum Queue Length (vehicles)**
  - **Total Vehicle Delay (vehicle-seconds)**
  - **Average Signal Switching Time (s)**

---

## 21. Results and Comparison

Results are dynamically generated from live simulation runs and rendered in tables and Recharts bar charts inside the **Performance Comparison** view. Typical observed behavioral characteristics across scenarios:

- **Balanced Traffic**: **A* Search** plans multi-step phase transitions cleanly, minimizing cumulative intersection delay while avoiding unnecessary switches.
- **North–South / East–West Rush Hour**: **Heuristic Search** quickly prioritizes heavily congested corridors via its weighted queue + max-wait heuristic while preventing minor-road starvation.
- **Sudden Traffic Surge**: **Alpha-Beta Pruning** anticipates worst-case burst arrivals and balances corridor capacity conservatively to cap maximum queue spikes.
- **Emergency Vehicle**: All AI controllers detect the ambulance immediately, transition safely through Yellow + All-Red clearance, and hold conflicting movements at red until the ambulance clears the box.

---

## 22. Advantages

- Adapts signal timings dynamically to real-time queue lengths and arrival rates.
- Reduces average waiting time and total delay compared to static 15s fixed-time cycles.
- Prevents green-light starvation on low-volume side roads via strict wait-time guards.
- Guarantees safe emergency vehicle clearance without conflicting green signals.
- Clean separation of AI intelligence (backend) from traffic control presentation (frontend).

---

## 23. Limitations

- Simulates a single isolated four-way intersection rather than a multi-intersection arterial corridor (no green-wave coordination across adjacent junctions).
- Arrival rate estimation uses a rolling 20-second window rather than external camera/IoT loop-sensor feeds.
- Simulation physics run in 2D without pedestrian crosswalk agent modeling.

---

## 24. Future Enhancements

- Multi-intersection green-wave coordination using distributed multi-agent reinforcement learning or coordinated A*.
- Integration with real-time CCTV vehicle detection (YOLOv8 / OpenCV) video feeds.
- V2X (Vehicle-to-Everything) connected emergency preemption and transit signal priority.
- Pedestrian demand push-button phases and adaptive crosswalk timers.

---

## 25. Installation and Execution Instructions (Windows)

### Prerequisites

1. Install **Node.js (v18 or higher)** from [nodejs.org](https://nodejs.org/).
2. Verify installation in Command Prompt or PowerShell:
   ```cmd
   node -v
   npm -v
   ```

### Setup & Running Locally

1. **Navigate to the project directory**:
   ```cmd
   cd "c:\Users\karthik\OneDrive\Desktop\New folder (2)"
   ```
2. **Install dependencies**:
   ```cmd
   npm install
   ```
3. **Configure environment variables (optional)**:
   ```cmd
   copy .env.example .env
   ```
4. **Start both Backend (port `5000`) and Frontend (port `5173`)**:
   ```cmd
   npm run dev
   ```
   Or run them in two separate terminals:
   - Terminal 1 (Backend): `npm run dev:server`
   - Terminal 2 (Frontend): `npm run dev:client`
5. **Open the Application**:
   Open `http://localhost:5173` in your browser.
6. **Production Build**:
   ```cmd
   npm run build
   ```
