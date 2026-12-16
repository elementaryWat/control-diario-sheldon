// Servidor para Railway: sirve la PWA compilada + API REST + eventos en vivo (SSE).
import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createDb } from './db.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(__dirname, '../dist')
const PORT = process.env.PORT || 3000
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

const db = await createDb()
const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '5mb' }))

// ---- tiempo real: clientes SSE suscritos por fecha
const subscribers = new Map() // date -> Set<res>
function broadcast(date, payload, updated_by) {
  const set = subscribers.get(date)
  if (!set) return
  const msg = `data: ${JSON.stringify({ date, payload, updated_by })}\n\n`
  for (const res of set) res.write(msg)
}

const validDate = (req, res, next) => (DATE_RE.test(req.params.date) ? next() : res.status(400).json({ error: 'fecha inválida' }))
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error(e); res.status(500).json({ error: 'error interno' }) })

app.get('/api/health', (_req, res) => res.json({ ok: true, db: db.kind }))

app.get('/api/days', wrap(async (_req, res) => res.json(await db.all())))

app.get('/api/days/:date/previous', validDate, wrap(async (req, res) => {
  res.json({ payload: await db.previous(req.params.date) })
}))

app.get('/api/days/:date', validDate, wrap(async (req, res) => {
  res.json({ payload: await db.get(req.params.date) })
}))

app.put('/api/days/:date', validDate, wrap(async (req, res) => {
  const { payload, clientId } = req.body || {}
  if (!payload || typeof payload !== 'object') return res.status(400).json({ error: 'payload requerido' })
  await db.upsert([{ date: req.params.date, payload, updated_by: clientId }])
  broadcast(req.params.date, payload, clientId)
  res.json({ ok: true })
}))

app.post('/api/days/bulk', wrap(async (req, res) => {
  const { days, clientId } = req.body || {}
  const rows = Object.entries(days || {})
    .filter(([d, p]) => DATE_RE.test(d) && p && typeof p === 'object')
    .map(([date, payload]) => ({ date, payload, updated_by: clientId }))
  await db.upsert(rows)
  for (const r of rows) broadcast(r.date, r.payload, clientId)
  res.json({ ok: true, count: rows.length })
}))

app.get('/api/days/:date/events', validDate, (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' })
  res.flushHeaders()
  res.write('retry: 3000\n: conectado\n\n')
  const { date } = req.params
  if (!subscribers.has(date)) subscribers.set(date, new Set())
  subscribers.get(date).add(res)
  const ping = setInterval(() => res.write(': ping\n\n'), 25000) // evita que el proxy corte la conexión
  req.on('close', () => {
    clearInterval(ping)
    subscribers.get(date)?.delete(res)
  })
})

// ---- PWA estática
app.get('/sw.js', (_req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(DIST, 'sw.js')))
app.use(express.static(DIST, { index: false, maxAge: '1h' }))
app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(DIST, 'index.html')))

app.listen(PORT, () => console.log(`Control Diario Sheldon escuchando en :${PORT} (db: ${db.kind})`))
