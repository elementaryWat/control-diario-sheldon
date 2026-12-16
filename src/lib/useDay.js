import { useCallback, useEffect, useRef, useState } from 'react'
import { loadDay, loadPrevious, saveDay, subscribeDay, lsGet, CLIENT_ID, getDeviceName } from './store'
import { newDay, normalizeDay } from './model'

/**
 * Estado sincronizado de un día.
 * - Los cambios locales se aplican al instante y se envían con un pequeño debounce.
 * - Si llega un cambio remoto mientras hay cambios locales sin enviar, se re-aplican
 *   esas operaciones locales encima del estado remoto (no se pisan entre celulares).
 */
export function useDay(date) {
  const [day, setDay] = useState(() => {
    const cached = lsGet(date)
    return cached ? normalizeDay(cached, date) : null
  })
  const [status, setStatus] = useState('connecting')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const dayRef = useRef(day)
  const pending = useRef([])
  const timer = useRef(null)
  const dateRef = useRef(date)

  const commit = (d) => {
    dayRef.current = d
    setDay(d)
  }

  // carga + suscripción
  useEffect(() => {
    let alive = true
    dateRef.current = date
    pending.current = []
    clearTimeout(timer.current)
    const cached = lsGet(date)
    commit(cached ? normalizeDay(cached, date) : null)

    ;(async () => {
      try {
        let remote = await loadDay(date)
        if (!alive) return
        if (!remote) {
          const prev = await loadPrevious(date)
          if (!alive) return
          remote = newDay(date, prev ? normalizeDay(prev, prev.date) : null)
          await saveDay(date, remote)
        }
        if (alive) commit(normalizeDay(remote, date))
        setError(null)
      } catch (e) {
        console.error(e)
        if (!alive) return
        setError('Sin conexión: trabajando con copia local')
        setStatus('offline')
        if (!dayRef.current) commit(newDay(date, null))
      }
    })()

    const unsub = subscribeDay(
      date,
      (payload) => {
        if (!alive) return
        let next = normalizeDay(payload, date)
        for (const op of pending.current) next = op(next)
        commit(next)
      },
      (s) => alive && setStatus(s)
    )
    return () => {
      alive = false
      unsub()
    }
  }, [date])

  const flush = useCallback(async () => {
    const d = dayRef.current
    if (!d) return
    const ops = pending.current
    pending.current = []
    setSaving(true)
    try {
      await saveDay(d.date, d)
      setError(null)
    } catch (e) {
      console.error(e)
      pending.current = [...ops, ...pending.current]
      setError('No se pudo guardar — reintentando…')
      clearTimeout(timer.current)
      timer.current = setTimeout(flush, 3000)
    } finally {
      setSaving(false)
    }
  }, [])

  /** update(fn): fn recibe un borrador clonado y lo modifica (o devuelve uno nuevo). */
  const update = useCallback(
    (fn) => {
      const op = (d) => {
        const draft = structuredClone(d)
        const r = fn(draft) || draft
        r.updatedAt = Date.now()
        r.updatedBy = getDeviceName() || CLIENT_ID
        return r
      }
      if (!dayRef.current) return
      pending.current.push(op)
      commit(op(dayRef.current))
      clearTimeout(timer.current)
      timer.current = setTimeout(flush, 250)
    },
    [flush]
  )

  // guardar al ocultar la app (cambio de app en el celular)
  useEffect(() => {
    const h = () => document.visibilityState === 'hidden' && pending.current.length && flush()
    document.addEventListener('visibilitychange', h)
    return () => document.removeEventListener('visibilitychange', h)
  }, [flush])

  // al volver a la app, refrescar por si se perdió algún evento realtime
  useEffect(() => {
    const h = async () => {
      if (document.visibilityState !== 'visible' || pending.current.length) return
      try {
        const remote = await loadDay(dateRef.current)
        if (remote && !pending.current.length) commit(normalizeDay(remote, dateRef.current))
      } catch { /* offline */ }
    }
    document.addEventListener('visibilitychange', h)
    window.addEventListener('online', h)
    return () => {
      document.removeEventListener('visibilitychange', h)
      window.removeEventListener('online', h)
    }
  }, [])

  return { day, update, status, saving, error }
}
