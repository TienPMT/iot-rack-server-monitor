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
  var historyRequestId = 0;
  var HISTORY_RANGES = ['realtime', '1h', '24h', '7d'];
  var HISTORY_EMPTY_MSG = 'Chưa có dữ liệu trong khoảng này';
  var HISTORY_ERROR_MSG = 'Không tải được lịch sử';
  var rulesCardActive = false;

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

  function formatVnDateTime(date) {
    var d = date instanceof Date ? date : new Date(date);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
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
      if (rulesCardActive) fillRuleForm(state.rules);
    }
  }

  var THRESHOLD_FIELDS = [
    { id: 'fan_temp_threshold', label: 'Ngưỡng bật quạt' },
    { id: 'critical_temp_threshold', label: 'Ngưỡng nguy hiểm' },
    { id: 'humidity_alert_threshold', label: 'Ngưỡng cảnh báo độ ẩm' },
  ];
  var SWITCH_FIELDS = [
    'fan_rule_enabled',
    'leak_alarm_enabled',
    'humidity_alarm_enabled',
    'critical_power_enabled',
  ];

  function fillRuleForm(rules) {
    if (!rules) return;
    THRESHOLD_FIELDS.forEach(function (f) {
      var el = $(f.id);
      if (el && rules[f.id] !== undefined && rules[f.id] !== null) el.value = String(rules[f.id]);
    });
    SWITCH_FIELDS.forEach(function (id) {
      var el = $(id);
      if (el) el.checked = rules[id] === true;
    });
    var modeEl = $('mode');
    if (modeEl && (rules.mode === 'auto' || rules.mode === 'manual')) modeEl.value = rules.mode;
  }

  function collectRuleForm() {
    var v = {};
    THRESHOLD_FIELDS.forEach(function (f) {
      var raw = $(f.id).value;
      v[f.id] = String(raw).trim() === '' ? NaN : Number(raw);
    });
    SWITCH_FIELDS.forEach(function (id) {
      v[id] = $(id).checked === true;
    });
    v.mode = $('mode').value;
    return v;
  }

  function validateRuleForm(v) {
    var errors = [];
    THRESHOLD_FIELDS.forEach(function (f) {
      var n = v[f.id];
      if (!isFiniteNumber(n) || n < 0 || n > 100) {
        errors.push(f.label + ' phải từ 0 đến 100');
      }
    });
    if (
      isFiniteNumber(v.fan_temp_threshold) &&
      isFiniteNumber(v.critical_temp_threshold) &&
      v.fan_temp_threshold >= v.critical_temp_threshold
    ) {
      errors.push('Ngưỡng bật quạt phải nhỏ hơn ngưỡng nguy hiểm');
    }
    return errors;
  }

  function showRulesMsg(kind, text) {
    var el = $('rulesMsg');
    if (!el) return;
    el.className = 'alert alert-' + kind;
    el.textContent = text;
  }

  function showRulesErrorList(messages) {
    // Always render as a list so each error is an <li>
    var el = $('rulesMsg');
    if (!el) return;
    el.className = 'alert alert-danger';
    el.textContent = '';
    var ul = document.createElement('ul');
    ul.className = 'mb-0';
    messages.forEach(function (m) {
      var li = document.createElement('li');
      li.textContent = m;
      ul.appendChild(li);
    });
    el.appendChild(ul);
  }

  async function saveRules() {
    var btn = $('saveRules');
    var values = collectRuleForm();
    var errors = validateRuleForm(values);
    if (errors.length) {
      showRulesErrorList(errors);
      return;
    }
    if (btn) btn.disabled = true;
    try {
      var res = await window.RackApi.apiFetch('/api/rules', { method: 'PUT', body: values });
      if (res.status === 200 && res.ok) {
        if (res.data && typeof res.data === 'object') {
          state.rules = res.data;
          if (state.lastReading) applyLevels(state.lastReading);
        }
        showRulesMsg('success', 'Đã lưu cấu hình');
      } else if (res.status === 400) {
        var list = res.data && Array.isArray(res.data.errors)
          ? res.data.errors.filter(function (e) { return typeof e === 'string'; })
          : [];
        if (!list.length && res.data && typeof res.data.message === 'string') list = [res.data.message];
        if (!list.length) list = ['Không lưu được cấu hình, thử lại sau'];
        showRulesErrorList(list);
      } else if (res.status === 403) {
        showRulesMsg('danger', 'Cần quyền Admin');
      } else {
        showRulesMsg('danger', 'Không lưu được cấu hình, thử lại sau');
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function setupRulesCard() {
    var card = $('rulesCard');
    if (!card || window.RackApi.getRole() !== 'admin') return false;
    card.classList.remove('d-none');
    var form = $('rulesForm');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        saveRules();
      });
    }
    return true;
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

  function setHistoryMsg(text) {
    var el = $('historyMsg');
    if (el) el.textContent = text;
  }

  function clearChart() {
    if (!historyChart) return;
    var data = historyChart.data;
    data.labels.length = 0;
    data.datasets[0].data.length = 0;
    data.datasets[1].data.length = 0;
    historyChart.update();
  }

  function setActiveRange(range) {
    var buttons = document.querySelectorAll('button[data-range]');
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      if (b.getAttribute('data-range') === range) b.classList.add('active');
      else b.classList.remove('active');
    }
  }

  function drawHistory(range, rows) {
    var fmt = range === '1h' ? formatVnTime : formatVnDateTime;
    var data = historyChart.data;
    data.labels.length = 0;
    data.datasets[0].data.length = 0;
    data.datasets[1].data.length = 0;
    rows.forEach(function (r) {
      if (!r || !isFiniteNumber(r.temperature) || !isFiniteNumber(r.humidity)) return;
      data.labels.push(fmt(r.timestamp));
      data.datasets[0].data.push(Number(formatOneDecimal(r.temperature)));
      data.datasets[1].data.push(Number(formatOneDecimal(r.humidity)));
    });
    historyChart.update();
  }

  async function selectRange(range) {
    if (HISTORY_RANGES.indexOf(range) === -1) return;
    var requestId = ++historyRequestId;
    state.mode = range;
    setActiveRange(range);
    setHistoryMsg('');
    clearChart();
    if (range === 'realtime') return;

    var res = await window.RackApi.apiFetch('/api/history?range=' + encodeURIComponent(range));
    if (requestId !== historyRequestId) return; // stale response
    if (!res.ok || !Array.isArray(res.data)) {
      clearChart();
      setHistoryMsg(HISTORY_ERROR_MSG);
      return;
    }
    if (res.data.length === 0) {
      clearChart();
      setHistoryMsg(HISTORY_EMPTY_MSG);
      return;
    }
    drawHistory(range, res.data);
  }

  function setupRangeButtons() {
    var buttons = document.querySelectorAll('button[data-range]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function (e) {
        selectRange(e.currentTarget.getAttribute('data-range'));
      });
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
    setupRangeButtons();
    connectMqtt();
    rulesCardActive = setupRulesCard();
    loadRules();
    refreshDeviceStatus();
    window.setInterval(refreshDeviceStatus, DEVICE_POLL_MS);
  }

  window.RackDashboard = {
    formatOneDecimal: formatOneDecimal,
    formatVnTime: formatVnTime,
    formatVnDateTime: formatVnDateTime,
    selectRange: selectRange,
    parseTelemetry: parseTelemetry,
    applyTelemetry: applyTelemetry,
    refreshDeviceStatus: refreshDeviceStatus,
    loadRules: loadRules,
    collectRuleForm: collectRuleForm,
    validateRuleForm: validateRuleForm,
    saveRules: saveRules,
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
