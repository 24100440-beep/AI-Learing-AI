require('dotenv').config({ path: require('path').resolve(__dirname, '../.env'), quiet: true });
const mysql = require('mysql2/promise');

const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_SSL } = process.env;
const isLocal = ['localhost', '127.0.0.1', '::1'].includes(DB_HOST);
const useTLS = !isLocal || DB_SSL !== 'false';

const pool = mysql.createPool({
  host: DB_HOST,
  port: Number(DB_PORT || (isLocal ? 3306 : 4000)),
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
  ssl: useTLS ? { rejectUnauthorized: true, verifyIdentity: true } : undefined,
});

module.exports = pool;
