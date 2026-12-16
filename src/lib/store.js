import { createClient } from '@supabase/supabase-js'

const URL_ = import.meta.env.NEXT_PUBLIC_SUPABASE_URL || import.meta.env.VITE_SUPABASE_URL
const KEY_ = import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY
const TABLE = 'daily_logs'
const LS_PREFIX = 'gatito-gris:day:'

export const supabase = URL_ && KEY_ ? createClient(URL_, KEY_, { realtime: { params: { eventsPerSecond: 10 } } }) : null
export const MODE = supabase ? 'supabase' : 'local'

export const CLIENT_ID = (() => {
  let id = localStorage.getItem('gatito-gris:client')
  if (!id) {
    id = Math.random().toString(36).slice(2, 10)
    localStorage.setItem('gatito-gris:client', id)
  }
  return id
})()

export const getDeviceName = () => localStorage.getItem('gatito-gris:name') || ''
export const setDeviceName = (n) => localStorage.setItem('gatito-gris:name', n)

// ---------- caché local (sirve como backend en modo local y como caché offline en modo Supabase)
export function lsGet(date) {
  try {
    const raw = localStorage.getItem(LS_PREFIX + date)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}
export function lsSet(date, payload) {
  localStorage.setItem(LS_PREFIX + date, JSON.stringify(payload))
}
export function lsAll() {
  const out = {}
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k?.startsWith(LS_PREFIX)) {
      try { out[k.slice(LS_PREFIX.length)] = JSON.parse(localStorage.getItem(k)) } catch { /* ignore */ }
    }
  }
  return out
}

// ---------- API
export async function loadDay(date) {
  if (!supabase) return lsGet(date)
  const { data, error } = await supabase.from(TABLE).select('payload').eq('date', date).maybeSingle()
  if (error) throw error
  if (data?.payload) lsSet(date, data.payload)
  return data?.payload ?? null
}

/** Último día registrado anterior a `date` (para heredar peso / tratamiento). */
export async function loadPrevious(date) {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from(TABLE).select('payload').lt('date', date).order('date', { ascending: false }).limit(1).maybeSingle()
      if (!error && data?.payload) return data.payload
    } catch { /* offline → caché */ }
  }
  const all = lsAll()
  const prevKey = Object.keys(all).filter((k) => k < date).sort().pop()
  return prevKey ? all[prevKey] : null
}

export async function saveDay(date, payload) {
  lsSet(date, payload)
  if (!supabase) {
    bc?.postMessage({ date, payload })
    return
  }
  const { error } = await supabase
    .from(TABLE)
    .upsert({ date, payload, updated_at: new Date().toISOString(), updated_by: CLIENT_ID }, { onConflict: 'date' })
  if (error) throw error
}

export async function loadAll() {
  const local = lsAll()
  if (!supabase) return local
  const { data, error } = await supabase.from(TABLE).select('date,payload').order('date')
  if (error) throw error
  const out = { ...local }
  for (const r of data) out[r.date] = r.payload
  return out
}

export async function saveMany(days) {
  for (const [date, payload] of Object.entries(days)) lsSet(date, payload)
  if (!supabase) return
  const rows = Object.entries(days).map(([date, payload]) => ({
    date, payload, updated_at: new Date().toISOString(), updated_by: CLIENT_ID,
  }))
  if (!rows.length) return
  const { error } = await supabase.from(TABLE).upsert(rows, { onConflict: 'date' })
  if (error) throw error
}

// Modo local: sincroniza pestañas del mismo navegador
const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('gatito-gris') : null

/**
 * Suscripción en vivo a un día. onChange(payload) recibe cambios hechos por OTRO dispositivo.
 * onStatus('live' | 'connecting' | 'offline' | 'local').
 */
export function subscribeDay(date, onChange, onStatus) {
  if (!supabase) {
    onStatus('local')
    const h = (e) => e.data?.date === date && onChange(e.data.payload)
    const s = (e) => e.key === LS_PREFIX + date && e.newValue && onChange(JSON.parse(e.newValue))
    bc?.addEventListener('message', h)
    window.addEventListener('storage', s)
    return () => {
      bc?.removeEventListener('message', h)
      window.removeEventListener('storage', s)
    }
  }
  onStatus('connecting')
  const channel = supabase
    .channel(`daily_logs:${date}:${CLIENT_ID}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: TABLE, filter: `date=eq.${date}` }, (msg) => {
      const row = msg.new
      if (!row?.payload) return
      if (row.updated_by === CLIENT_ID) return // eco propio
      lsSet(date, row.payload)
      onChange(row.payload)
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') onStatus('live')
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') onStatus('offline')
    })
  return () => { supabase.removeChannel(channel) }
}
