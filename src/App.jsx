import { useEffect, useMemo, useState } from 'react'
import { useDay } from './lib/useDay'
import { SCHEDULE, clinicalToday, shiftKey, slotDate, countdown, formatKeyLong } from './lib/schedule'
import { computeTotals, NUTRIVET_DOSES_PER_DAY, fmt0 } from './lib/nutrition'
import { buildReport, copyText } from './lib/report'
import { Card, SectionTitle } from './components/ui'
import Metrics from './components/Metrics'
import Weight from './components/Weight'
import Schedule from './components/Schedule'
import Thermal from './components/Thermal'
import BackupModal from './components/BackupModal'
import InstallApp from './components/InstallApp'

const STATUS = {
  live: { dot: 'bg-ios-green', text: 'En vivo', long: 'Sincronizado en vivo', emoji: '🟢' },
  connecting: { dot: 'bg-ios-orange animate-pulse', text: 'Conectando…', emoji: '🟡' },
  offline: { dot: 'bg-ios-red', text: 'Sin conexión', emoji: '🔴' },
  local: { dot: 'bg-ios-gray', text: 'Modo local', emoji: '⚪' },
}

function useNow() {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  return now
}

function slotComplete(s, st = {}) {
  if (s.ml > 0 && !st.done) return false
  if (s.azitro && !st.azitro) return false
  return ['colirio', 'nutrivet', 'nebu', 'nasal', 'botella'].every((k) => !s[k] || st[k])
}

export default function App() {
  const now = useNow()
  const today = clinicalToday(new Date(now))
  const [date, setDate] = useState(today)
  const [showBackup, setShowBackup] = useState(false)
  const [toastMsg, setToastMsg] = useState(null)
  const { day, update, status, saving, error } = useDay(date)
  const isToday = date === today

  // si la app queda abierta y cambia el día clínico, seguir al día nuevo
  const [lastToday, setLastToday] = useState(today)
  useEffect(() => {
    if (today !== lastToday) {
      if (date === lastToday) setDate(today)
      setLastToday(today)
    }
  }, [today, lastToday, date])

  const toast = (m) => {
    setToastMsg(m)
    clearTimeout(window.__toastT)
    window.__toastT = setTimeout(() => setToastMsg(null), 2600)
  }

  const totals = useMemo(() => (day ? computeTotals(day) : null), [day])

  // toma actual / próxima
  const { highlight, nowSlot, nextSlot, msToNext } = useMemo(() => {
    const res = { highlight: {}, nowSlot: null, nextSlot: null, msToNext: null }
    if (!isToday || !day) return res
    const times = SCHEDULE.map((s) => ({ s, t: slotDate(date, s).getTime() }))
    const next = times.find((x) => x.t > now)
    const past = times.filter((x) => x.t <= now)
    const cur = past.reverse().find((x) => now - x.t < 45 * 60000 && !slotComplete(x.s, day.slots[x.s.id]))
    if (cur) { res.highlight[cur.s.id] = 'now'; res.nowSlot = cur.s }
    if (next) { res.highlight[next.s.id] = res.highlight[next.s.id] || 'next'; res.nextSlot = next.s; res.msToNext = next.t - now }
    return res
  }, [isToday, day, date, now])

  const st = STATUS[status] || STATUS.connecting
  const clock = new Date(now).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })

  const sendReport = async () => {
    if (!day) return
    const ok = await copyText(buildReport(day))
    toast(ok ? '📋 Parte copiado — pegalo en WhatsApp' : 'No se pudo copiar')
  }

  const slotSummary = (s) => {
    if (!s) return ''
    const parts = []
    if (s.ml) parts.push(`Recovery ${s.ml} ml`)
    if (s.azitro) parts.push('Azitromicina 0,1 ml')
    if (s.colirio) parts.push('Colirio')
    if (s.nutrivet) parts.push('Nutri-Vet')
    if (s.nebu) parts.push('Nebulización')
    if (s.botella) parts.push('Botella')
    return parts.join(' + ')
  }

  return (
    <div className="mx-auto min-h-dvh max-w-lg px-3 pt-safe pb-32 text-ios-label">
      {/* Header */}
      <header className="sticky top-0 z-30 -mx-3 bg-ios-bg/85 px-3 pb-2 pt-safe backdrop-blur-xl">
        <div className="flex items-center justify-between gap-2 pt-1">
          <div>
            <h1 className="text-[18px] min-[390px]:text-[20px] font-bold leading-tight tracking-tight whitespace-nowrap">Control Diario Sheldon</h1>
            <div className="text-[13px] font-semibold text-ios-gray">🐱 Seguimiento clínico</div>
          </div>
          <div className="shrink-0 text-right">
            <div className="flex items-center justify-end gap-1.5 whitespace-nowrap text-[11px] font-medium text-ios-gray">
              <span className={`inline-block h-2 w-2 rounded-full ${st.dot}`} />
              {saving ? 'Guardando…' : <><span className="min-[390px]:hidden">{st.text}</span><span className="hidden min-[390px]:inline">{st.long || st.text}</span></>}
            </div>
            <div className="text-[17px] min-[390px]:text-[20px] font-bold tabular-nums">{clock}</div>
          </div>
        </div>

        {/* Selector de fecha */}
        <div className="mt-2 flex items-center gap-2">
          <button onClick={() => setDate(shiftKey(date, -1))} className="h-10 w-10 rounded-xl bg-white text-lg font-bold active:bg-ios-sep" aria-label="Día anterior">‹</button>
          <label className="relative flex h-10 min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-xl bg-white text-[14px] font-semibold">
            {formatKeyLong(date)}{isToday && <span className="ml-1.5 rounded-md bg-ios-blue px-1.5 py-0.5 text-[11px] text-white">Hoy</span>}
            <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} className="absolute inset-0 opacity-0" aria-label="Elegir fecha" />
          </label>
          <button disabled={date >= today} onClick={() => setDate(shiftKey(date, 1))} className="h-10 w-10 rounded-xl bg-white text-lg font-bold active:bg-ios-sep disabled:opacity-30" aria-label="Día siguiente">›</button>
          {!isToday && <button onClick={() => setDate(today)} className="h-10 rounded-xl bg-ios-blue px-3 text-[14px] font-semibold text-white">Hoy</button>}
        </div>
      </header>

      <InstallApp />

      {error && <div className="mt-2 rounded-xl bg-ios-orange/15 px-3 py-2 text-[13px] font-medium text-ios-orange">{error}</div>}

      {!day || !totals ? (
        <div className="mt-20 text-center text-ios-gray">Cargando…</div>
      ) : (
        <>
          {/* Próxima toma */}
          {isToday && (
            <Card className="mt-2 overflow-hidden">
              <div className="flex items-stretch">
                <div className="flex-1 p-3.5">
                  {nowSlot ? (
                    <>
                      <div className="text-[12px] font-bold uppercase text-ios-orange">Ahora · {nowSlot.time}</div>
                      <div className="text-[14px] font-semibold leading-snug">{slotSummary(nowSlot)}</div>
                      {nextSlot && <div className="mt-1 text-[12px] text-ios-gray">Luego {nextSlot.time}: {slotSummary(nextSlot)}</div>}
                    </>
                  ) : nextSlot ? (
                    <>
                      <div className="text-[12px] font-bold uppercase text-ios-blue">Próxima · {nextSlot.time}</div>
                      <div className="text-[14px] font-semibold leading-snug">{slotSummary(nextSlot)}</div>
                    </>
                  ) : (
                    <>
                      <div className="text-[12px] font-bold uppercase text-ios-gray">Día completo</div>
                      <div className="text-[14px] font-semibold">Próxima toma 08:30 de mañana</div>
                    </>
                  )}
                </div>
                <div className="flex w-28 flex-col items-center justify-center bg-ios-label text-white">
                  <div className="text-[11px] font-semibold uppercase opacity-60">Faltan</div>
                  <div className="text-2xl font-bold tabular-nums">{countdown(msToNext)}</div>
                </div>
              </div>
            </Card>
          )}

          <div className="mt-3"><Metrics t={totals} day={day} update={update} /></div>

          <SectionTitle>Peso y evolución</SectionTitle>
          <Weight day={day} update={update} />

          <SectionTitle>Control térmico · nido</SectionTitle>
          <Thermal day={day} update={update} now={now} />

          <SectionTitle right={<span className="text-[12px] text-ios-gray">08:30 → 00:30</span>}>Cronograma del día</SectionTitle>
          <Schedule day={day} update={update} highlight={highlight} />

          <SectionTitle>Observaciones</SectionTitle>
          <Card className="p-3">
            <textarea
              key={date}
              defaultValue={day.notes}
              onBlur={(e) => e.target.value !== day.notes && update((d) => { d.notes = e.target.value })}
              rows={3}
              placeholder="Deposiciones, orina, ánimo, estornudos, secreción ocular…"
              className="w-full resize-none bg-transparent text-[15px] outline-none"
            />
          </Card>
          <p className="mt-4 px-1 text-center text-[11px] text-ios-gray">
            Sieger Recovery 1,25 kcal/g · Nutri-Vet ~7 kcal/dosis · Meta 92 ml mezcla + {NUTRIVET_DOSES_PER_DAY} dosis Nutri-Vet ({fmt0(totals?.totalKcalTarget ?? 0)} kcal). El día clínico cambia a las 04:00.
          </p>
        </>
      )}

      {/* Barra inferior (uso con una mano) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-ios-sep bg-white/90 backdrop-blur-xl pb-safe">
        <div className="mx-auto flex max-w-lg gap-2 px-3 pt-2">
          <button onClick={sendReport} className="h-13 flex-1 rounded-2xl bg-ios-green text-[16px] font-bold text-white active:opacity-80">📋 Parte WhatsApp</button>
          <button onClick={() => update((d) => { d.thermal.bottle.push(Date.now()) })} className="h-13 w-14 rounded-2xl bg-ios-bg text-xl active:bg-ios-sep" aria-label="Registrar recambio de botella">🍼</button>
          <button onClick={() => setShowBackup(true)} className="h-13 w-14 rounded-2xl bg-ios-bg text-xl active:bg-ios-sep" aria-label="Respaldo">💾</button>
        </div>
      </nav>

      {showBackup && <BackupModal onClose={() => setShowBackup(false)} onImported={() => location.reload()} toast={toast} />}

      {toastMsg && (
        <div className="fixed inset-x-0 bottom-24 z-50 flex justify-center px-4">
          <div className="rounded-full bg-ios-label/90 px-4 py-2.5 text-[14px] font-semibold text-white shadow-lg">{toastMsg}</div>
        </div>
      )}
    </div>
  )
}
