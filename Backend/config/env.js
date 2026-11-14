require('dotenv').config({ quiet: true });

const loadConfig = require('./loadConfig');

module.exports = loadConfig(process.env);
