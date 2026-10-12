// Khởi tạo biểu đồ Chart.js
const ctx = document.getElementById('historyChart').getContext('2d');
const historyChart = new Chart(ctx, {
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
// Sử dụng giao thức wss:// qua cổng 8084 của EMQX
const mqttHost = 'wss://lca2a2a6.ala.asia-southeast1.emqxsl.com:8084/mqtt';
const options = {
    clientId: 'web_dashboard_' + Math.random().toString(16).substr(2, 8),
    username: 'tien',
    password: '123456789',
    clean: true
};

const client = mqtt.connect(mqttHost, options);

client.on('connect', () => {
    console.log('Web Dashboard đã kết nối thành công tới EMQX Cloud!');
    // Đăng ký nghe kênh dữ liệu từ mạch ESP32
    client.subscribe('rack01/telemetry');
    
    // Đổi trạng thái trên giao diện
    const statusEl = document.querySelector('.status-online');
    statusEl.innerText = '● Đang kết nối';
});

client.on('message', (topic, message) => {
    if (topic === 'rack01/telemetry') {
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

setInterval(generateFakeData, 2000);