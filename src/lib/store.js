import { createClient } from '@supabase/supabase-js'

const URL_ = import.meta.env.NEXT_PUBLIC_SUPABASE_URL || import.meta.env.VITE_SUPABASE_URL
const KEY_ = import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY
const TABLE = 'daily_logs'
const LS_PREFIX = 'gatito-gris:day:'

export const supabase = URL_ && KEY_ ? createClient(URL_, KEY_, { realtime: { params: { eventsPerSecond: 10 } } }) : null
// Backend propio (Railway: Node + PostgreSQL). Se activa con VITE_DATA_BACKEND=api (lo hace `npm run build:railway`).
const API = !supabase && import.meta.env.VITE_DATA_BACKEND === 'api'
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
export const MODE = supabase ? 'supabase' : API ? 'api' : 'local'
export const MODE_LABEL = {
  supabase: 'Supabase (sincronizado en vivo)',
  api: 'Servidor propio + PostgreSQL (Railway, en vivo)',
  local: 'localStorage (solo este dispositivo)',
}[MODE]

async function api(path, opts = {}) {
  const res = await fetch(API_BASE + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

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
  if (API) {
    const { payload } = await api(`/api/days/${date}`)
    if (payload) lsSet(date, payload)
    return payload
  }
  if (!supabase) return lsGet(date)
  const { data, error } = await supabase.from(TABLE).select('payload').eq('date', date).maybeSingle()
  if (error) throw error
  if (data?.payload) lsSet(date, data.payload)
  return data?.payload ?? null
}

/** Último día registrado anterior a `date` (para heredar peso / tratamiento). */
export async function loadPrevious(date) {
  if (API) {
    try {
      const { payload } = await api(`/api/days/${date}/previous`)
      if (payload) return payload
    } catch { /* offline → caché */ }
  }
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
  if (API) {
    await api(`/api/days/${date}`, { method: 'PUT', body: { payload, clientId: CLIENT_ID } })
    return
  }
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
  if (API) {
    const rows = await api('/api/days')
    const out = { ...local }
    for (const r of rows) out[r.date] = r.payload
    return out
  }
  if (!supabase) return local
  const { data, error } = await supabase.from(TABLE).select('date,payload').order('date')
  if (error) throw error
  const out = { ...local }
  for (const r of data) out[r.date] = r.payload
  return out
}

export async function saveMany(days) {
  for (const [date, payload] of Object.entries(days)) lsSet(date, payload)
  if (API) {
    await api('/api/days/bulk', { method: 'POST', body: { days, clientId: CLIENT_ID } })
    return
  }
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
  if (API) {
    onStatus('connecting')
    let es = null
    let closed = false
    let hadError = false
    let retry = null
    const connect = () => {
      es = new EventSource(`${API_BASE}/api/days/${date}/events`)
      es.onopen = async () => {
        onStatus('live')
        if (hadError) {
          // reconexión: traer el estado actual por si se perdió algún evento
          hadError = false
          try {
            const { payload } = await api(`/api/days/${date}`)
            if (payload && !closed) { lsSet(date, payload); onChange(payload) }
          } catch { /* ignore */ }
        }
      }
      es.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data)
          if (msg.updated_by === CLIENT_ID || !msg.payload) return
          lsSet(date, msg.payload)
          onChange(msg.payload)
        } catch { /* ignore */ }
      }
      es.onerror = () => {
        hadError = true
        onStatus('offline')
        if (es.readyState === EventSource.CLOSED && !closed) retry = setTimeout(connect, 3000)
      }
    }
    connect()
    return () => { closed = true; clearTimeout(retry); es?.close() }
  }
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
