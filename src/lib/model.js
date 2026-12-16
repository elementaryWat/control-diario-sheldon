import { SCHEDULE } from './schedule'
import { DEFAULT_WATER_ML } from './nutrition'

export const INITIAL_WEIGHTS = [
  { g: 438, at: null },
  { g: 365, at: null },
  { g: 353, at: null },
]
export const AZITRO_TOTAL_DAYS = 6

export function emptySlots() {
  const slots = {}
  for (const s of SCHEDULE) slots[s.id] = { done: false, ml: s.ml }
  return slots
}

/** Crea un día nuevo heredando peso, agua y tratamiento del último día registrado. */
export function newDay(date, prev) {
  let azitroDay = 1
  if (prev) {
    const prevGiven = !!(prev.slots?.['1330'] ?? prev.slots?.['1300'])?.azitro
    azitroDay = prev.azitroDay ?? 1
    if (prevGiven) azitroDay = Math.min(azitroDay + 1, prev.azitroTotal ?? AZITRO_TOTAL_DAYS)
  }
  return {
    v: 1,
    date,
    waterMl: prev?.waterMl ?? DEFAULT_WATER_ML,
    slots: emptySlots(),
    weights: prev?.weights?.length ? prev.weights.map((w) => ({ ...w })) : INITIAL_WEIGHTS.map((w) => ({ ...w })),
    azitroDay,
    azitroTotal: prev?.azitroTotal ?? AZITRO_TOTAL_DAYS,
    thermal: { bottle: [], temp: [] },
    notes: '',
    updatedAt: Date.now(),
    updatedBy: null,
  }
}

const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d)

/** Normaliza cualquier payload (propio o de backups viejos) al formato actual. */
export function normalizeDay(raw, date) {
  const base = newDay(date || raw?.date)
  if (!raw || typeof raw !== 'object') return base
  const out = { ...base, ...raw, date: date || raw.date || base.date }
  out.waterMl = num(raw.waterMl ?? raw.water ?? raw.agua, base.waterMl)

  // slots: formato actual { "0830": {...} } o variantes por hora "08:30"
  const srcSlots = raw.slots || raw.tomas || raw.checks || {}
  out.slots = emptySlots()
  for (const s of SCHEDULE) {
    // '1300' = franja vieja de Azitromicina (13:00), migrada a 13:30
    const legacy = srcSlots[s.id] ?? srcSlots[s.time] ?? srcSlots[s.time.replace(':', '')] ?? (s.id === '1330' ? srcSlots['1300'] : undefined)
    if (legacy == null) continue
    if (typeof legacy === 'boolean') {
      out.slots[s.id].done = legacy
      continue
    }
    out.slots[s.id] = {
      ...out.slots[s.id],
      ...legacy,
      done: !!(legacy.done ?? legacy.checked ?? legacy.ok ?? legacy.recovery),
      ml: num(legacy.ml ?? legacy.mlTomados, s.ml),
    }
  }

  // peso
  if (Array.isArray(raw.weights) && raw.weights.length) {
    out.weights = raw.weights
      .map((w) => (typeof w === 'number' ? { g: w, at: null } : { g: num(w.g ?? w.peso ?? w.weight, null), at: w.at ?? null }))
      .filter((w) => w.g != null)
  } else if (raw.weight != null || raw.peso != null) {
    const g = num(raw.weight ?? raw.peso, 353)
    const hist = INITIAL_WEIGHTS.map((w) => ({ ...w }))
    if (hist[hist.length - 1].g !== g) hist.push({ g, at: null })
    out.weights = hist
  }
  if (!out.weights?.length) out.weights = base.weights

  out.azitroDay = num(raw.azitroDay ?? raw.azitromicinaDia, base.azitroDay)
  out.azitroTotal = num(raw.azitroTotal, AZITRO_TOTAL_DAYS)
  out.thermal = {
    bottle: Array.isArray(raw.thermal?.bottle) ? raw.thermal.bottle : raw.lastBottle ? [raw.lastBottle] : [],
    temp: Array.isArray(raw.thermal?.temp) ? raw.thermal.temp : raw.lastTemp ? [raw.lastTemp] : [],
  }
  out.notes = typeof raw.notes === 'string' ? raw.notes : ''
  out.updatedAt = num(raw.updatedAt, Date.now())
  return out
}

const DATE_RE = /(\d{4}-\d{2}-\d{2})/

/**
 * Acepta: export propio ({ app, days }), mapa fecha→payload, volcado crudo de localStorage
 * ({ "clave-2026-12-15": "<json string>" }) o un único día con campo `date`.
 */
export function parseBackup(json) {
  let data = typeof json === 'string' ? JSON.parse(json) : json
  const days = {}
  const add = (date, payload) => {
    if (!date || !payload || typeof payload !== 'object') return
    days[date] = normalizeDay(payload, date)
  }
  if (data && data.days && typeof data.days === 'object') data = data.days
  if (Array.isArray(data)) {
    data.forEach((d) => add(d?.date, d?.payload ?? d))
  } else if (data && typeof data === 'object') {
    if (typeof data.date === 'string' && DATE_RE.test(data.date) && (data.slots || data.weights)) {
      add(data.date, data)
    } else {
      for (const [k, v] of Object.entries(data)) {
        let val = v
        if (typeof val === 'string') {
          try { val = JSON.parse(val) } catch { continue }
        }
        const date = (k.match(DATE_RE) || [])[1] || val?.date
        add(date, val?.payload ?? val)
      }
    }
  }
  return days
}
