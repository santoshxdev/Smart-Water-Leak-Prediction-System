/* ============================================
   AI SMART WATER LEAK PREDICTION SYSTEM
   script.js — Sensor Simulation + AI Logic
   ============================================ */

/* ========================================
   STATE — tracks all live data
   ======================================== */
const state = {
  isLeakSimulated: false,   // true when "Simulate Leak" is active
  alertCount: 0,            // total alerts fired today

  // Current sensor readings
  flow:     18,   // L/min  (normal: 12–25)
  pressure: 52,   // PSI    (normal: 35–65)
  humidity: 45,   // %      (normal: 30–65)
  temp:     22,   // °C     (normal: 10–35)

  // Previous readings (used to detect sudden drops/spikes)
  prevFlow:     18,
  prevPressure: 52,
  prevHumidity: 45,

  // Historical data for charts (last 20 readings)
  history: {
    labels:    [],
    pressure:  [],
    flow:      [],
    humidity:  [],
    temp:      []
  }
};

/* ========================================
   CHART SETUP (Chart.js)
   ======================================== */

/**
 * Factory: creates a standard dark-themed line chart on a given canvas.
 * @param {string} canvasId - Canvas element ID
 * @param {string} label    - Dataset label
 * @param {string} color    - RGB stroke color e.g. "14, 165, 233"
 */
function createChart(canvasId, label, color) {
  const ctx = document.getElementById(canvasId).getContext('2d');

  return new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        label,
        data: [],
        borderColor: `rgb(${color})`,
        backgroundColor: `rgba(${color}, 0.07)`,
        borderWidth: 2,
        pointRadius: 2,
        pointBackgroundColor: `rgb(${color})`,
        tension: 0.4,
        fill: true
      }]
    },
    options: {
      responsive: true,
      animation: { duration: 400 },
      plugins: {
        legend: { display: false }
      },
      scales: {
        x: {
          ticks: { color: '#475569', font: { size: 9 }, maxTicksLimit: 6 },
          grid: { color: 'rgba(255,255,255,0.04)' }
        },
        y: {
          ticks: { color: '#475569', font: { size: 9 } },
          grid: { color: 'rgba(255,255,255,0.04)' }
        }
      }
    }
  });
}

// Instantiate all four charts
const charts = {
  pressure: createChart('pressureChart', 'PSI',    '59, 130, 246'),
  flow:     createChart('flowChart',     'L/min',  '14, 165, 233'),
  humidity: createChart('humidityChart', '%',      '6, 182, 212'),
  temp:     createChart('tempChart',     '°C',     '249, 115, 22')
};

/* ========================================
   SENSOR DATA GENERATOR
   ======================================== */

/**
 * Clamp a value between min and max.
 */
function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

/**
 * Generate realistic random sensor values with slight drift.
 * During a simulated leak, values are pushed into the danger zone.
 */
function generateSensorData() {
  // Save previous readings for delta analysis
  state.prevFlow     = state.flow;
  state.prevPressure = state.pressure;
  state.prevHumidity = state.humidity;

  if (state.isLeakSimulated) {
    // ---- SIMULATED LEAK SCENARIO ----
    // Pressure drops sharply (pipe rupture effect)
    state.pressure = clamp(state.pressure - (Math.random() * 6 + 3), 12, 80);
    // Flow rate becomes erratic / unstable
    state.flow = clamp(state.flow + (Math.random() * 12 - 4), 3, 40);
    // Humidity spikes (moisture escaping from broken pipe)
    state.humidity = clamp(state.humidity + (Math.random() * 8 + 3), 20, 100);
    // Temperature slightly affected
    state.temp = clamp(state.temp + (Math.random() * 2 - 1), 5, 45);
  } else {
    // ---- NORMAL OPERATION ----
    // Small random fluctuations simulating real sensor noise
    state.pressure = clamp(state.pressure + (Math.random() * 4 - 2), 30, 72);
    state.flow     = clamp(state.flow     + (Math.random() * 3 - 1.5), 10, 28);
    state.humidity = clamp(state.humidity + (Math.random() * 4 - 2), 28, 70);
    state.temp     = clamp(state.temp     + (Math.random() * 2 - 1), 10, 36);
  }
}

/* ========================================
   AI PREDICTION ENGINE
   ======================================== */

/**
 * AI LOGIC — Rule-based anomaly detection system.
 *
 * Rules evaluated in priority order:
 *   1. CRITICAL  — Pressure dropped >12 PSI AND humidity rose >10% → HIGH LEAK RISK
 *   2. CRITICAL  — Pressure below 22 PSI (extreme drop)            → HIGH LEAK RISK
 *   3. WARNING   — Flow rate variance >8 L/min from last reading    → UNSTABLE FLOW
 *   4. WARNING   — Humidity above 80%                               → MOISTURE ALERT
 *   5. WARNING   — Pressure dropped >6 PSI (moderate drop)         → PRESSURE WARNING
 *   6. NORMAL    — All sensors within nominal range
 *
 * Returns an object describing the prediction result.
 */
function runAIPrediction() {
  const deltaPressure = state.prevPressure - state.pressure; // positive = drop
  const deltaHumidity = state.humidity - state.prevHumidity; // positive = rise
  const deltaFlow     = Math.abs(state.flow - state.prevFlow);

  let status    = 'normal';  // 'normal' | 'warning' | 'danger'
  let probScore = 5;         // Leak probability 0–100
  let verdict   = 'System operating within normal parameters.';

  // ---- Rule 1: Classic leak signature ----
  // A simultaneous pressure drop and humidity spike is the strongest
  // indicator of a pipe rupture. This triggers the highest alert level.
  if (deltaPressure > 12 && deltaHumidity > 10) {
    status    = 'danger';
    probScore = clamp(70 + deltaPressure + deltaHumidity, 70, 99);
    verdict   = '🔴 CRITICAL: Pressure drop + humidity spike detected. Possible pipe rupture!';
  }
  // ---- Rule 2: Extremely low pressure alone ----
  else if (state.pressure < 22) {
    status    = 'danger';
    probScore = clamp(60 + (22 - state.pressure) * 1.5, 60, 97);
    verdict   = '🔴 CRITICAL: Pressure critically low. Immediate inspection required!';
  }
  // ---- Rule 3: Erratic flow rate ----
  else if (deltaFlow > 8) {
    status    = 'warning';
    probScore = clamp(30 + deltaFlow * 2, 30, 65);
    verdict   = '⚠️ WARNING: Unstable flow rate detected. Monitor for developing leak.';
  }
  // ---- Rule 4: High humidity ----
  else if (state.humidity > 80) {
    status    = 'warning';
    probScore = clamp(25 + (state.humidity - 80) * 1.2, 25, 60);
    verdict   = '⚠️ WARNING: Elevated humidity around pipe. Check for micro-leaks.';
  }
  // ---- Rule 5: Moderate pressure drop ----
  else if (deltaPressure > 6) {
    status    = 'warning';
    probScore = clamp(20 + deltaPressure * 2, 20, 50);
    verdict   = '⚠️ WARNING: Pressure drop detected. Monitoring situation closely.';
  }
  // ---- Normal ----
  else {
    probScore = clamp(5 + Math.random() * 8, 2, 15);
    verdict   = '✅ System operating within normal parameters. No anomalies detected.';
  }

  return {
    status,
    probScore: Math.round(probScore),
    verdict,
    deltaPressure,
    deltaHumidity,
    deltaFlow,
    rules: {
      pressure: deltaPressure,
      humidity: deltaHumidity,
      flow:     deltaFlow,
      temp:     state.temp
    }
  };
}

/* ========================================
   UI UPDATERS
   ======================================== */

/**
 * Update a single sensor card's display values.
 */
function updateSensorCard(id, value, unit, min, max, warnThreshold, dangerFn) {
  const valEl  = document.getElementById(`val-${id}`);
  const barEl  = document.getElementById(`bar-${id}`);
  const dotEl  = document.getElementById(`dot-${id}`);
  const cardEl = document.getElementById(`card-${id}`);

  const displayed = parseFloat(value.toFixed(1));
  valEl.textContent = displayed + unit;

  // Fill bar as percentage of range
  const pct = ((value - min) / (max - min)) * 100;
  barEl.style.width = clamp(pct, 2, 100) + '%';

  // Determine status
  const isDanger  = typeof dangerFn === 'function' ? dangerFn(value) : false;
  const isWarning = value > warnThreshold;

  if (isDanger) {
    valEl.className = 'sensor-value danger';
    dotEl.className = 'sensor-status-dot danger';
    barEl.style.background = 'linear-gradient(90deg, #ef4444, #f97316)';
    cardEl.className = 'sensor-card danger';
  } else if (isWarning) {
    valEl.className = 'sensor-value warn';
    dotEl.className = 'sensor-status-dot warn';
    barEl.style.background = 'linear-gradient(90deg, #eab308, #f97316)';
    cardEl.className = 'sensor-card warning';
  } else {
    valEl.className = 'sensor-value';
    dotEl.className = 'sensor-status-dot';
    barEl.style.background = 'linear-gradient(90deg, var(--cyan), var(--teal))';
    cardEl.className = 'sensor-card';
  }
}

/**
 * Update all four sensor cards.
 */
function updateSensorDashboard() {
  updateSensorCard('flow',     state.flow,     ' L/m', 8,  30, 25, v => v < 8 || v > 32);
  updateSensorCard('pressure', state.pressure, ' psi', 20, 80, 65, v => v < 22 || v > 75);
  updateSensorCard('humidity', state.humidity, '%',    20, 100, 75, v => v > 85);
  updateSensorCard('temp',     state.temp,     '°C',   5,  45, 38, v => v > 40 || v < 6);
}

/**
 * Update the AI prediction orb, probability bar, rules, and verdict.
 */
function updatePredictionUI(prediction) {
  const orb     = document.getElementById('predictionOrb');
  const icon    = document.getElementById('orbIcon');
  const label   = document.getElementById('orbLabel');
  const probBar = document.getElementById('probBar');
  const probVal = document.getElementById('probValue');
  const verdict = document.getElementById('aiVerdict');

  // Update orb state
  orb.className = `prediction-orb ${prediction.status === 'danger' ? 'danger' : prediction.status === 'warning' ? 'warning' : ''}`;
  icon.textContent  = prediction.status === 'danger' ? '!' : prediction.status === 'warning' ? '⚠' : '✓';
  label.textContent = prediction.status === 'danger' ? 'LEAK RISK' : prediction.status === 'warning' ? 'WARNING' : 'NORMAL';

  // Update probability bar color and width
  const prob = prediction.probScore;
  probBar.style.width = prob + '%';
  probBar.style.background =
    prob > 60 ? 'linear-gradient(90deg, #ef4444, #f97316)' :
    prob > 30 ? 'linear-gradient(90deg, #eab308, #f97316)' :
    'linear-gradient(90deg, #22c55e, #06b6d4)';
  probVal.textContent = prob + '%';

  // Update AI rule indicators
  updateRule('pressure', prediction.deltaPressure > 12 ? 'bad' : prediction.deltaPressure > 6 ? 'warn' : 'ok',
    `Pressure change: ${prediction.deltaPressure > 0 ? '-' : '+'}${Math.abs(prediction.deltaPressure).toFixed(1)} PSI`);

  updateRule('humidity', prediction.deltaHumidity > 10 ? 'bad' : prediction.deltaHumidity > 5 ? 'warn' : 'ok',
    `Humidity change: ${prediction.deltaHumidity > 0 ? '+' : ''}${prediction.deltaHumidity.toFixed(1)}% · Current: ${state.humidity.toFixed(0)}%`);

  updateRule('flow', prediction.deltaFlow > 8 ? 'bad' : prediction.deltaFlow > 4 ? 'warn' : 'ok',
    `Flow variance: ±${prediction.deltaFlow.toFixed(1)} L/min · Current: ${state.flow.toFixed(1)} L/min`);

  updateRule('temp', state.temp > 40 || state.temp < 6 ? 'bad' : state.temp > 36 ? 'warn' : 'ok',
    `Ambient temperature: ${state.temp.toFixed(1)}°C — ${state.temp > 38 ? 'Elevated' : 'Normal'}`);

  // Verdict box
  verdict.className = `ai-verdict ${prediction.status === 'danger' ? 'danger-verdict' : prediction.status === 'warning' ? 'warning-verdict' : ''}`;
  verdict.textContent = prediction.verdict;
}

/**
 * Update a single AI rule row's status icon and description.
 */
function updateRule(ruleId, status, desc) {
  const row  = document.getElementById(`rule-${ruleId}`);
  const icon = document.getElementById(`rule-${ruleId}-icon`);
  const descEl = document.getElementById(`rule-${ruleId}-desc`);

  row.className  = `ai-rule ${status}`;
  icon.textContent = status === 'ok' ? '●' : status === 'warn' ? '◈' : '✕';
  if (descEl) descEl.textContent = desc;
}

/**
 * Update chart histories and redraw.
 */
function updateCharts() {
  const now = new Date().toLocaleTimeString('en-US', { hour12: false, hour:'2-digit', minute:'2-digit', second:'2-digit' });

  // Push new data point
  state.history.labels.push(now);
  state.history.pressure.push(parseFloat(state.pressure.toFixed(1)));
  state.history.flow.push(parseFloat(state.flow.toFixed(1)));
  state.history.humidity.push(parseFloat(state.humidity.toFixed(1)));
  state.history.temp.push(parseFloat(state.temp.toFixed(1)));

  // Keep only last 20 readings
  const MAX = 20;
  if (state.history.labels.length > MAX) {
    state.history.labels.shift();
    state.history.pressure.shift();
    state.history.flow.shift();
    state.history.humidity.shift();
    state.history.temp.shift();
  }

  // Update each chart dataset
  [
    { chart: charts.pressure, key: 'pressure' },
    { chart: charts.flow,     key: 'flow' },
    { chart: charts.humidity, key: 'humidity' },
    { chart: charts.temp,     key: 'temp' }
  ].forEach(({ chart, key }) => {
    chart.data.labels          = [...state.history.labels];
    chart.data.datasets[0].data = [...state.history[key]];
    chart.update('none');
  });
}

/* ========================================
   ALERT SYSTEM
   ======================================== */

/**
 * Show the top alert banner with appropriate color and message.
 */
function showAlert(status, message) {
  const banner = document.getElementById('alertBanner');
  const msgEl  = document.getElementById('alertMessage');

  banner.style.display = 'block';
  banner.className = `alert-banner ${status}`;
  msgEl.textContent = message;

  // Show leak drop on pipe SVG
  if (status === 'critical') {
    document.getElementById('leakDrop').classList.add('active');
  }
}

/**
 * Dismiss / hide the alert banner.
 */
function dismissAlert() {
  document.getElementById('alertBanner').style.display = 'none';
  document.getElementById('leakDrop').classList.remove('active');
}

/* ========================================
   SYSTEM STATUS PANEL
   ======================================== */

/**
 * Add a new entry to the event log (newest at top).
 */
function logEvent(type, message) {
  const log = document.getElementById('eventLog');
  const now = new Date().toLocaleTimeString();

  const entry = document.createElement('div');
  entry.className = `event-entry event-${type}`;
  entry.innerHTML = `<span class="event-time">${now}</span><span class="event-msg">${message}</span>`;

  log.insertBefore(entry, log.firstChild);

  // Keep log to max 30 entries
  while (log.children.length > 30) {
    log.removeChild(log.lastChild);
  }
}

/**
 * Update the status panel cards.
 */
function updateStatusPanel(prediction) {
  document.getElementById('lastPrediction').textContent = new Date().toLocaleTimeString();

  if (prediction.status === 'danger') {
    state.alertCount++;
    document.getElementById('alertsToday').textContent = state.alertCount;
    document.getElementById('systemHealth').textContent = '⚠ Critical Alert';
    document.getElementById('systemHealth').style.color = 'var(--red)';

    showAlert('critical', '🔴 HIGH LEAK RISK DETECTED — Immediate inspection required! Pressure drop + humidity spike identified.');
    logEvent('danger', 'AI ALERT: High leak risk — pressure drop + humidity spike.');
  } else if (prediction.status === 'warning') {
    document.getElementById('systemHealth').textContent = '◈ Warning';
    document.getElementById('systemHealth').style.color = 'var(--yellow)';
    state.alertCount++;
    document.getElementById('alertsToday').textContent = state.alertCount;

    showAlert('warning', `⚠️ ${prediction.verdict}`);
    logEvent('warn', `Warning: ${prediction.verdict.replace(/[⚠️🔴✅]/g, '').trim()}`);
  } else {
    document.getElementById('systemHealth').textContent = 'Operational';
    document.getElementById('systemHealth').style.color = 'var(--green)';
    dismissAlert();
    logEvent('ok', `Sensors normal — P:${state.pressure.toFixed(0)}psi F:${state.flow.toFixed(1)}L/m H:${state.humidity.toFixed(0)}%`);
  }
}

/* ========================================
   SIMULATE LEAK (Public Function)
   Called by "Simulate Leak" button in HTML
   ======================================== */

/**
 * Toggle the simulated leak scenario on/off.
 * When active, sensors are pushed into danger zone to demo the AI.
 */
function simulateLeak() {
  const btn = document.getElementById('simulateBtn');

  if (!state.isLeakSimulated) {
    // Activate simulation
    state.isLeakSimulated = true;
    btn.textContent = '✕ Stop Simulation';
    btn.style.background = 'rgba(239,68,68,0.15)';
    btn.style.color = '#f97316';
    btn.style.borderColor = '#f97316';

    // Immediately trigger a dramatic pressure drop for instant effect
    state.pressure = 45;
    state.humidity = 60;

    logEvent('warn', '⚡ SIMULATION MODE ACTIVATED — Leak scenario initiated.');
  } else {
    // Deactivate simulation — restore normal values
    state.isLeakSimulated = false;
    btn.textContent = '⚡ Simulate Leak';
    btn.style.background = 'transparent';
    btn.style.color = 'var(--red)';
    btn.style.borderColor = 'var(--red)';

    // Reset sensors to normal range
    state.pressure = 52;
    state.flow     = 18;
    state.humidity = 45;
    state.temp     = 22;

    dismissAlert();
    logEvent('info', '✅ SIMULATION ENDED — System restored to normal operation.');
  }
}

/* ========================================
   MAIN LOOP
   ======================================== */

/**
 * Main update tick — runs every 3 seconds.
 * Sequence: generate data → predict → update UI → log charts
 */
function mainLoop() {
  // 1. Generate new sensor readings
  generateSensorData();

  // 2. Run AI prediction engine
  const prediction = runAIPrediction();

  // 3. Update sensor card displays
  updateSensorDashboard();

  // 4. Update AI prediction panel
  updatePredictionUI(prediction);

  // 5. Update system status and alerts
  updateStatusPanel(prediction);

  // 6. Push data to charts
  updateCharts();
}

/* ========================================
   INITIALIZATION
   ======================================== */
(function init() {
  // Log startup event
  logEvent('info', 'HydroSense AI system initialized. All sensors online.');
  logEvent('info', 'AI prediction engine active. Monitoring pipeline network.');

  // Pre-fill history with 10 stable readings so charts aren't empty on load
  for (let i = 0; i < 10; i++) {
    generateSensorData();
    updateCharts();
  }

  // Run immediately to populate UI
  mainLoop();

  // Then run every 3 seconds
  setInterval(mainLoop, 3000);
})();
