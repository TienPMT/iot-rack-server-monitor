const path = require('path');
const express = require('express');
const cors = require('cors');

const apiRoutes = require('./routes/api');

const FRONTEND_DIR = path.join(__dirname, '..', 'Frontend');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api', apiRoutes);

// Phục vụ giao diện web cùng origin với API
app.use(express.static(FRONTEND_DIR));

module.exports = app;
