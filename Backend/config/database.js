const mongoose = require('mongoose');
const config = require('./env');

const connectDB = async () => {
    try {
        await mongoose.connect(config.MONGO_URI);
        console.log('🟢 Đã kết nối MongoDB thành công!');
    } catch (err) {
        console.error('🔴 Lỗi kết nối CSDL:', err.message);
        process.exit(1);
    }
};

module.exports = connectDB;