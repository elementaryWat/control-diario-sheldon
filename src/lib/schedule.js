// Cronograma diario exacto (08:30 → 00:30). La toma de 00:30 pertenece al MISMO día clínico.
export const SCHEDULE = [
  { id: '0830', time: '08:30', ml: 8, colirio: true, nebu: true, nasal: true },
  { id: '1000', time: '10:00', ml: 8 },
  { id: '1130', time: '11:30', ml: 8 },
  { id: '1230', time: '12:30', ml: 6, reduced: true }, // −2 ml por el Nutri-Vet de las 13:30
  { id: '1330', time: '13:30', ml: 0, azitro: true, nutrivet: true },
  { id: '1400', time: '14:00', ml: 8 },
  { id: '1530', time: '15:30', ml: 8 },
  { id: '1630', time: '16:30', ml: 8, colirio: true, nebu: true },
  { id: '1800', time: '18:00', ml: 8 },
  { id: '1930', time: '19:30', ml: 8 },
  { id: '2100', time: '21:00', ml: 8 },
  { id: '2230', time: '22:30', ml: 8 },
  { id: '0030', time: '00:30', ml: 6, reduced: true, colirio: true, nutrivet: true, nebu: true, botella: true, nextDay: true },
]

// El día clínico arranca a las 04:00: entre 00:00 y 03:59 se sigue mostrando el día anterior
// (así la toma de 00:30 queda en la planilla correcta).
export const DAY_CUTOFF_HOUR = 4

const pad = (n) => String(n).padStart(2, '0')
export const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function clinicalToday(now = new Date()) {
  const d = new Date(now)
  if (d.getHours() < DAY_CUTOFF_HOUR) d.setDate(d.getDate() - 1)
  return toKey(d)
}

export function shiftKey(key, days) {
  const [y, m, d] = key.split('-').map(Number)
  const dt = new Date(y, m - 1, d + days)
  return toKey(dt)
}

export function slotDate(key, slot) {
  const [y, m, d] = key.split('-').map(Number)
  const [hh, mm] = slot.time.split(':').map(Number)
  return new Date(y, m - 1, d + (slot.nextDay ? 1 : 0), hh, mm, 0, 0)
}

export function formatKeyLong(key) {
  const [y, m, d] = key.split('-').map(Number)
  const s = new Date(y, m - 1, d).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function hhmm(ts) {
  if (!ts) return '--:--'
  const d = new Date(ts)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function countdown(ms) {
  if (ms == null || ms < 0) return '--:--'
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`
}

export function agoLabel(ts, now = Date.now()) {
  if (!ts) return 'sin registro'
  const min = Math.round((now - ts) / 60000)
  if (min < 1) return 'recién'
  if (min < 60) return `hace ${min} min`
  const h = Math.floor(min / 60)
  return `hace ${h} h ${pad(min % 60)} min`
}
