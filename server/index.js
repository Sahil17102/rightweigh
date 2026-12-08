import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import pg from 'pg';

const { Pool } = pg;
const app = express();
const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
      max: 5,
    })
  : null;

const allowedOrigins = (process.env.FRONTEND_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origin is not allowed by CORS'));
  },
}));
app.use(express.json());

app.get('/api/health', async (_req, res) => {
  let database = 'not configured';
  if (pool) {
    try {
      await pool.query('SELECT 1');
      database = 'connected';
    } catch (error) {
      console.error('Database health check failed:', error.message);
      return res.status(503).json({ status: 'error', app: 'RightWeigh', database: 'unavailable' });
    }
  }
  res.json({ status: 'ok', app: 'RightWeigh', database });
});

const port = process.env.PORT || 5000;
app.listen(port, '0.0.0.0', () => console.log(`RightWeigh API listening on port ${port}`));

process.on('SIGTERM', async () => {
  await pool?.end();
  process.exit(0);
});
