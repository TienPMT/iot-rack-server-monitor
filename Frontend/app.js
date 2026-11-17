(function () {
  'use strict';

  var MAX_POINTS = 20;
  var DEVICE_POLL_MS = 15000;
  var DEFAULT_TELEMETRY_TOPIC = 'rack01/telemetry';

  var DEVICE_BADGES = {
    online: { text: 'Thiết bị trực tuyến', cls: 'bg-success' },
    offline: { text: 'Thiết bị mất kết nối', cls: 'bg-danger' },
  };
  var DEVICE_BADGE_UNKNOWN = { text: 'Chưa rõ trạng thái', cls: 'bg-secondary' };
  var BADGE_CLASSES = ['bg-secondary', 'bg-success', 'bg-danger'];

  var state = { mode: 'realtime', rules: null, role: null, lastReading: null };
  var historyChart = null;

  function $(id) {
    return document.getElementById(id);
  }

  function formatOneDecimal(n) {
    return Number(n).toFixed(1);
  }

  function formatVnTime(date) {
    var d = date instanceof Date ? date : new Date(date);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false });
  }

  function isFiniteNumber(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function parseTelemetry(text) {
    var obj;
    try {
      obj = JSON.parse(text);
    } catch (_) {
      return null;
    }
    if (!obj || typeof obj !== 'object') return null;
    if (!isFiniteNumber(obj.temperature) || !isFiniteNumber(obj.humidity)) return null;
    if (typeof obj.water_leak !== 'boolean') return null;
    return { temperature: obj.temperature, humidity: obj.humidity, water_leak: obj.water_leak };
  }

  var LEVEL_CLASSES = { warn: 'text-warning', critical: 'text-danger' };

  function tempLevel(t, rules) {
    if (!rules) return 'normal';
    if (t >= rules.critical_temp_threshold) return 'critical';
    if (t >= rules.fan_temp_threshold) return 'warn';
    return 'normal';
  }

  function humidityLevel(h, rules) {
    if (!rules) return 'normal';
    if (h >= rules.humidity_alert_threshold) return 'critical';
    return 'normal';
  }

  function setLevelClass(el, level) {
    el.classList.remove('text-warning', 'text-danger');
    if (LEVEL_CLASSES[level]) el.classList.add(LEVEL_CLASSES[level]);
  }

  function applyLevels(reading) {
    setLevelClass($('currentTemp'), tempLevel(reading.temperature, state.rules));
    setLevelClass($('currentHum'), humidityLevel(reading.humidity, state.rules));
  }

  async function loadRules() {
    var res = await window.RackApi.apiFetch('/api/rules');
    if (res.ok && res.data && typeof res.data === 'object') {
      state.rules = res.data;
      if (state.lastReading) applyLevels(state.lastReading);
    }
  }

  function applyTelemetry(reading) {
    state.lastReading = reading;
    $('currentTemp').textContent = formatOneDecimal(reading.temperature) + ' °C';
    $('currentHum').textContent = formatOneDecimal(reading.humidity) + ' %';
    applyLevels(reading);

    var waterEl = $('currentWater');
    if (reading.water_leak) {
      waterEl.textContent = 'CẢNH BÁO RÒ NƯỚC';
      waterEl.className = 'alert-text';
    } else {
      waterEl.textContent = 'An toàn';
      waterEl.className = 'text-success';
    }

    if (state.mode === 'realtime' && historyChart) {
      var data = historyChart.data;
      data.labels.push(formatVnTime(new Date()));
      data.datasets[0].data.push(reading.temperature);
      data.datasets[1].data.push(reading.humidity);
      while (data.labels.length > MAX_POINTS) {
        data.labels.shift();
        data.datasets[0].data.shift();
        data.datasets[1].data.shift();
      }
      historyChart.update();
    }
  }

  function setBadge(info) {
    var el = $('deviceBadge');
    if (!el) return;
    BADGE_CLASSES.forEach(function (c) {
      el.classList.remove(c);
    });
    el.classList.add(info.cls);
    el.textContent = info.text;
  }

  async function refreshDeviceStatus() {
    var res = await window.RackApi.apiFetch('/api/device/status');
    var info = DEVICE_BADGE_UNKNOWN;
    if (res.ok && res.data && Object.prototype.hasOwnProperty.call(DEVICE_BADGES, res.data.status)) {
      info = DEVICE_BADGES[res.data.status];
    }
    setBadge(info);
  }

  function createChart() {
    return new window.Chart($('historyChart'), {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          { label: 'Nhiệt độ (°C)', borderColor: '#dc3545', backgroundColor: 'rgba(220, 53, 69, 0.1)', borderWidth: 2, tension: 0.4, fill: true, data: [], yAxisID: 'y' },
          { label: 'Độ ẩm (%)', borderColor: '#0d6efd', backgroundColor: 'rgba(13, 110, 253, 0.1)', borderWidth: 2, tension: 0.4, fill: true, data: [], yAxisID: 'y1' },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        scales: {
          y: { type: 'linear', position: 'left', min: 20, max: 50, title: { display: true, text: 'Nhiệt độ (°C)' } },
          y1: { type: 'linear', position: 'right', min: 40, max: 100, title: { display: true, text: 'Độ ẩm (%)' }, grid: { drawOnChartArea: false } },
        },
      },
    });
  }

  function connectMqtt() {
    // Cấu hình broker nằm trong Frontend/config.js (git-ignored, xem config.example.js)
    var cfg = window.RACK_CONFIG;
    var statusEl = $('mqttStatus');

    if (!cfg || !cfg.mqttUrl) {
      statusEl.textContent = 'Thiếu cấu hình MQTT (Frontend/config.js)';
      return;
    }

    var topic = cfg.telemetryTopic || DEFAULT_TELEMETRY_TOPIC;
    statusEl.textContent = 'Đang kết nối MQTT...';
    var client = window.mqtt.connect(cfg.mqttUrl, {
      clientId: 'web_dashboard_' + Math.random().toString(16).substr(2, 8),
      username: cfg.mqttUsername,
      password: cfg.mqttPassword,
      clean: true,
    });

    client.on('connect', function () {
      client.subscribe(topic);
      statusEl.textContent = 'Đã kết nối MQTT';
    });

    client.on('reconnect', function () {
      statusEl.textContent = 'Đang kết nối lại MQTT...';
    });
    client.on('offline', function () {
      statusEl.textContent = 'Mất kết nối MQTT';
    });
    client.on('close', function () {
      statusEl.textContent = 'Mất kết nối MQTT';
    });
    client.on('error', function () {
      statusEl.textContent = 'Lỗi kết nối MQTT';
    });

    client.on('message', function (msgTopic, message) {
      if (msgTopic !== topic) return;
      var reading = parseTelemetry(String(message));
      if (reading) applyTelemetry(reading);
    });
  }

  var ROLE_LABELS = { admin: 'Quản trị viên', user: 'Người dùng' };

  function setupSession() {
    var roleEl = $('userRole');
    if (roleEl) roleEl.textContent = ROLE_LABELS[state.role] || '';
    var logoutBtn = $('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        window.RackApi.clearSession();
        window.RackApi.navigate('login.html');
      });
    }
  }

  function init() {
    if (!window.RackApi.requireLogin()) return;
    state.role = window.RackApi.getRole();
    setupSession();
    historyChart = createChart();
    connectMqtt();
    loadRules();
    refreshDeviceStatus();
    window.setInterval(refreshDeviceStatus, DEVICE_POLL_MS);
  }

  window.RackDashboard = {
    formatOneDecimal: formatOneDecimal,
    formatVnTime: formatVnTime,
    parseTelemetry: parseTelemetry,
    applyTelemetry: applyTelemetry,
    refreshDeviceStatus: refreshDeviceStatus,
    loadRules: loadRules,
    tempLevel: tempLevel,
    humidityLevel: humidityLevel,
    state: state,
    DEVICE_POLL_MS: DEVICE_POLL_MS,
    // Exposed for tests
    get chart() {
      return historyChart;
    },
  };

  init();
})();
