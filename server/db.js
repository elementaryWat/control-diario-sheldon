// Capa de datos del servidor: PostgreSQL (Railway, DATABASE_URL) o archivo JSON local como fallback.
import fs from 'node:fs/promises'
import path from 'node:path'
import pg from 'pg'

const SCHEMA = `
create table if not exists daily_logs (
  date        text primary key check (date ~ '^\\d{4}-\\d{2}-\\d{2}$'),
  payload     jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  updated_by  text
);`

export async function createDb() {
  const url = process.env.DATABASE_URL
  if (url) return createPg(url)
  return createFileDb(process.env.DATA_FILE || path.resolve('data/daily_logs.json'))
}

async function createPg(url) {
  const local = /localhost|127\.0\.0\.1|\.railway\.internal/.test(url)
  const pool = new pg.Pool({
    connectionString: url,
    ssl: local || process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false },
    max: 5,
  })
  await pool.query(SCHEMA)
  return {
    kind: 'postgres',
    async get(date) {
      const r = await pool.query('select payload from daily_logs where date = $1', [date])
      return r.rows[0]?.payload ?? null
    },
    async previous(before) {
      const r = await pool.query('select payload from daily_logs where date < $1 order by date desc limit 1', [before])
      return r.rows[0]?.payload ?? null
    },
    async all() {
      const r = await pool.query('select date, payload from daily_logs order by date')
      return r.rows
    },
    async upsert(rows) {
      const client = await pool.connect()
      try {
        await client.query('begin')
        for (const { date, payload, updated_by } of rows) {
          await client.query(
            `insert into daily_logs (date, payload, updated_at, updated_by) values ($1, $2, now(), $3)
             on conflict (date) do update set payload = excluded.payload, updated_at = now(), updated_by = excluded.updated_by`,
            [date, payload, updated_by ?? null]
          )
        }
        await client.query('commit')
      } catch (e) {
        await client.query('rollback')
        throw e
      } finally {
        client.release()
      }
    },
  }
}

async function createFileDb(file) {
  await fs.mkdir(path.dirname(file), { recursive: true })
  let data = {}
  try { data = JSON.parse(await fs.readFile(file, 'utf8')) } catch { /* archivo nuevo */ }
  let writing = Promise.resolve()
  const persist = () => (writing = writing.then(() => fs.writeFile(file, JSON.stringify(data, null, 2))))
  return {
    kind: 'file',
    async get(date) { return data[date]?.payload ?? null },
    async previous(before) {
      const k = Object.keys(data).filter((d) => d < before).sort().pop()
      return k ? data[k].payload : null
    },
    async all() { return Object.keys(data).sort().map((date) => ({ date, payload: data[date].payload })) },
    async upsert(rows) {
      for (const { date, payload, updated_by } of rows) data[date] = { payload, updated_by, updated_at: new Date().toISOString() }
      await persist()
    },
  }
}
