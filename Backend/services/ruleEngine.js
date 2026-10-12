const RuleConfig = require('../models/RuleConfig');

const evaluateRules = async (payload, mqttClient) => {
    try {
        let config = await RuleConfig.findOne();
        if (!config) {
            config = new RuleConfig();
            await config.save();
        }

        const { temperature, water_leak } = payload;
        
        let fanCommand = 'OFF';
        let alarmCommand = 'OFF';
        let systemPower = 'ON';

        // Nhiệt độ vượt ngưỡng cảnh báo -> Bật quạt tản nhiệt
        if (temperature > config.fan_temp_threshold) {
            fanCommand = 'ON';
            console.log(`Phat hien nhiet do cao (${temperature}C). Da ra lenh bat Quat.`);
        }

        // Có nước rò rỉ -> Bật đèn báo động
        if (water_leak) {
            alarmCommand = 'ON';
            console.log('Phat hien ro ri nuoc. Da ra lenh bat den bao dong.');
        }

        // Nhiệt độ cực cao và có nước -> Ngắt toàn bộ điện tủ rack
        if (temperature > config.critical_temp_threshold && water_leak) {
            systemPower = 'OFF';
            console.log('NGUY HIEM: Qua nhiet va ngap nuoc! Ra lenh ngat toan bo dien he thong.');
        }

        // Đóng gói lệnh điều khiển và Publish xuống mạch ESP32
        const controlPayload = JSON.stringify({
            fan: fanCommand,
            alarm: alarmCommand,
            power: systemPower
        });

        mqttClient.publish('rack01/control', controlPayload);

    } catch (error) {
        console.error('Loi thuc thi Rule Engine:', error);
    }
};

module.exports = { evaluateRules };