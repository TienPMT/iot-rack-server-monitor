// Khởi tạo biểu đồ Chart.js
const historyCanvas = document.getElementById('historyChart');
const historyChart = new Chart(historyCanvas, {
    type: 'line',
    data: {
        labels: [],
        datasets: [
            { label: 'Nhiệt độ (°C)', borderColor: '#dc3545', backgroundColor: 'rgba(220, 53, 69, 0.1)', borderWidth: 2, tension: 0.4, fill: true, data: [], yAxisID: 'y' },
            { label: 'Độ ẩm (%)', borderColor: '#0d6efd', backgroundColor: 'rgba(13, 110, 253, 0.1)', borderWidth: 2, tension: 0.4, fill: true, data: [], yAxisID: 'y1' }
        ]
    },
    options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        scales: {
            y: { type: 'linear', position: 'left', min: 20, max: 50, title: { display: true, text: 'Nhiệt độ (°C)' }},
            y1: { type: 'linear', position: 'right', min: 40, max: 100, title: { display: true, text: 'Độ ẩm (%)' }, grid: { drawOnChartArea: false }}
        }
    }
});

// KẾT NỐI MQTT QUA WEBSOCKET
// Cấu hình broker nằm trong Frontend/config.js (git-ignored, xem config.example.js)
const cfg = window.RACK_CONFIG;
const mqttStatusEl = document.getElementById('mqttStatus');
let client = null;

if (!cfg || !cfg.mqttUrl) {
    mqttStatusEl.textContent = 'Thiếu cấu hình MQTT (Frontend/config.js)';
} else {
    mqttStatusEl.textContent = 'Đang kết nối MQTT...';
    client = mqtt.connect(cfg.mqttUrl, {
        clientId: 'web_dashboard_' + Math.random().toString(16).substr(2, 8),
        username: cfg.mqttUsername,
        password: cfg.mqttPassword,
        clean: true
    });

    client.on('connect', () => {
        client.subscribe(cfg.telemetryTopic);
        mqttStatusEl.textContent = 'Đã kết nối MQTT';
    });
}

if (client) client.on('message', (topic, message) => {
    if (topic === cfg.telemetryTopic) {
        // Bóc tách chuỗi JSON từ ESP32
        const payload = JSON.parse(message.toString());
        const timeString = new Date().toLocaleTimeString();

        // Cập nhật các thẻ thông số hiện tại
        document.getElementById('currentTemp').innerText = `${payload.temperature} °C`;
        document.getElementById('currentHum').innerText = `${payload.humidity} %`;
        
        const waterEl = document.getElementById('currentWater');
        if (payload.water_leak) {
            waterEl.innerText = "CẢNH BÁO NƯỚC!";
            waterEl.className = "alert-text";
        } else {
            waterEl.innerText = "An Toàn";
            waterEl.className = "text-success";
        }

        // Cảnh báo màu đỏ nếu nhiệt độ vượt 33 độ
        document.getElementById('currentTemp').style.color = payload.temperature > 33 ? '#dc3545' : '#000';

        // Cập nhật Biểu đồ realtime
        historyChart.data.labels.push(timeString);
        historyChart.data.datasets[0].data.push(payload.temperature);
        historyChart.data.datasets[1].data.push(payload.humidity);

        // Giữ lại 20 điểm dữ liệu mới nhất trên biểu đồ để không bị tràn màn hình
        if (historyChart.data.labels.length > 20) {
            historyChart.data.labels.shift();
            historyChart.data.datasets[0].data.shift();
            historyChart.data.datasets[1].data.shift();
        }
        historyChart.update();
    }
});

// Logic Nút Điều Khiển
function toggleDevice(btnId, deviceName) {
    const btn = document.getElementById(btnId);
    if (btn.classList.contains('btn-secondary')) {
        btn.classList.replace('btn-secondary', 'btn-success');
        btn.innerText = `Đang bật: ${deviceName}`;
    } else {
        btn.classList.replace('btn-success', 'btn-secondary');
        btn.innerText = `Bật ${deviceName}`;
    }
}
