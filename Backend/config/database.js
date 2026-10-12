const mongoose = require('mongoose');

const connectDB = async () => {
    try {
        const MONGO_URI = 'mongodb://127.0.0.1:27017/rack_server_monitor'; 
        await mongoose.connect(MONGO_URI);
        console.log('🟢 Đã kết nối MongoDB Local thành công!');
    } catch (err) {
        console.error('🔴 Lỗi kết nối CSDL:', err);
        process.exit(1);
    }
};

module.exports = connectDB;