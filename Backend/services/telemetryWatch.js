// Theo dõi telemetry trong bộ nhớ: phát hiện thiết bị im lặng (online nhưng không gửi gói, sự cố 20/11)
// và đợt lỗi cảm biến; mỗi đợt chỉ log một lần lúc bắt đầu và một lần lúc kết thúc.
const TELEMETRY_SILENCE_MS = 2 * 60 * 1000;
const TELEMETRY_CHECK_INTERVAL_MS = 30 * 1000;
const MINUTE_MS = 60 * 1000;

const toMinutes = (ms) => Math.floor(ms / MINUTE_MS);

const createTelemetryWatch = ({ now = Date.now, logger = console } = {}) => {
    // Chưa có gói nào thì tính im lặng từ lúc khởi động: tránh báo động giả ngay sau khi restart backend
    const startedAt = now();
    let lastTelemetryAt = null;
    let silenceLogged = false;
    let sensorError = null;

    const silenceStartedAt = () => (lastTelemetryAt === null ? startedAt : lastTelemetryAt.getTime());
    const isStale = () => now() - silenceStartedAt() > TELEMETRY_SILENCE_MS;

    const check = () => {
        if (silenceLogged || !isStale()) return;
        silenceLogged = true;
        const minutes = toMinutes(now() - silenceStartedAt());
        if (lastTelemetryAt === null) {
            logger.error(`CANH BAO: chua nhan telemetry nao sau ${minutes} phut tu khi khoi dong backend`);
        } else {
            logger.error(`CANH BAO: khong nhan telemetry ${minutes} phut (goi cuoi ${lastTelemetryAt.toISOString()})`);
        }
    };

    const trackRecovery = (at) => {
        if (!silenceLogged) return;
        silenceLogged = false;
        logger.log(`Telemetry phuc hoi sau ${toMinutes(at.getTime() - silenceStartedAt())} phut im lang`);
    };

    const trackSensorError = (next) => {
        if (next === sensorError) return;
        if (next !== null) {
            logger.warn(`Canh bao: cam bien ${next} loi, van luu trang thai ro nuoc`);
        } else {
            logger.log(`Cam bien ${sensorError} hoat dong lai`);
        }
        sensorError = next;
    };

    const recordTelemetry = ({ at, sensorError: next = null }) => {
        trackRecovery(at);
        trackSensorError(next);
        lastTelemetryAt = at;
    };

    const getSnapshot = () => ({
        last_telemetry_at: lastTelemetryAt,
        telemetry_stale: isStale(),
        sensor_error: sensorError
    });

    return { recordTelemetry, check, getSnapshot };
};

// Một instance dùng chung cho handler MQTT, API trạng thái và bộ kiểm tra định kỳ trong server.js
const telemetryWatch = createTelemetryWatch();

module.exports = { createTelemetryWatch, telemetryWatch, TELEMETRY_SILENCE_MS, TELEMETRY_CHECK_INTERVAL_MS };
