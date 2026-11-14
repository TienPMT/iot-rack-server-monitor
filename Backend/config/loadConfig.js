const REQUIRED_VARS = ['MONGO_URI', 'JWT_SECRET', 'MQTT_URL', 'MQTT_USER', 'MQTT_PASS'];
const DEFAULT_PORT = 3000;

// Hàm thuần: nhận object env, trả về config hoặc throw nếu thiếu biến bắt buộc
const loadConfig = (env) => {
    const missing = REQUIRED_VARS.filter((name) => !env[name]);
    if (missing.length > 0) {
        throw new Error(`Thiếu biến môi trường bắt buộc: ${missing.join(', ')}`);
    }
    return {
        MONGO_URI: env.MONGO_URI,
        JWT_SECRET: env.JWT_SECRET,
        MQTT_URL: env.MQTT_URL,
        MQTT_USER: env.MQTT_USER,
        MQTT_PASS: env.MQTT_PASS,
        PORT: Number(env.PORT) || DEFAULT_PORT
    };
};

module.exports = loadConfig;
