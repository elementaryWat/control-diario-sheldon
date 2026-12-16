import { SCHEDULE, hhmm } from '../lib/schedule'
import { Card, CheckCircle, Stepper, TaskPill } from './ui'

const TASKS = [
  { key: 'colirio', label: '👁️ Colirio', hint: '1 gota c/ ojo', color: 'blue' },
  { key: 'nutrivet', label: '⚡ Nutri-Vet', hint: '1/4 cdta', color: 'orange' },
  { key: 'nebu', label: '💨 Nebulización', hint: '10 min', color: 'teal' },
  { key: 'nasal', label: '👃 Limpieza nasal', color: 'purple' },
  { key: 'botella', label: '🍼 Botella tibia', hint: 'nido', color: 'red' },
]

export default function Schedule({ day, update, highlight }) {
  return (
    <div className="space-y-2.5">
      {SCHEDULE.map((s) => (
        <SlotRow key={s.id} s={s} st={day.slots[s.id] || {}} day={day} update={update} hl={highlight[s.id]} />
      ))}
    </div>
  )
}

function SlotRow({ s, st, day, update, hl }) {
  const setSlot = (fn) => update((d) => {
    d.slots[s.id] = d.slots[s.id] || { done: false, ml: s.ml }
    fn(d.slots[s.id], d)
  })
  const by = (x) => { x.at = Date.now(); x.by = localStorage.getItem('gatito-gris:name') || '' }

  const tasks = TASKS.filter((t) => s[t.key])
  const allDone = (s.ml ? st.done : true) && (!s.azitro || st.azitro) && tasks.every((t) => st[t.key])
  const ring = hl === 'now' ? 'ring-2 ring-ios-orange' : hl === 'next' ? 'ring-2 ring-ios-blue' : ''

  return (
    <Card className={`p-3.5 ${ring} ${allDone ? 'opacity-70' : ''}`}>
      <div className="flex items-center gap-3">
        <div className="w-16 shrink-0">
          <div className="text-xl font-bold tabular-nums leading-tight">{s.time}</div>
          {hl === 'now' && <div className="text-[11px] font-bold uppercase text-ios-orange">Ahora</div>}
          {hl === 'next' && <div className="text-[11px] font-bold uppercase text-ios-blue">Próxima</div>}
          {!hl && st.at && <div className="text-[11px] text-ios-gray">✓ {hhmm(st.at)}{st.by ? ` · ${st.by}` : ''}</div>}
        </div>

        {s.ml > 0 ? (
          <>
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-semibold leading-tight">Recovery mezcla</div>
              <div className="text-[12px] text-ios-gray">
                pauta {s.ml} ml{s.reduced && <span className="text-ios-orange"> · −2 ml por suplemento</span>}
              </div>
            </div>
            <CheckCircle
              label={`Toma ${s.time}`}
              checked={!!st.done}
              onClick={() => setSlot((x) => { x.done = !x.done; if (x.done) by(x); else { x.at = null } })}
            />
          </>
        ) : (
          <>
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-semibold leading-tight">💊 Azitromicina</div>
              <div className="text-[12px] text-ios-gray">0,1 ml jarabe · c/ 24 hs</div>
            </div>
            <CheckCircle
              label="Azitromicina"
              color="bg-ios-purple"
              checked={!!st.azitro}
              onClick={() => setSlot((x) => { x.azitro = !x.azitro; if (x.azitro) by(x); else { x.at = null } })}
            />
          </>
        )}
      </div>

      {s.ml > 0 && (
        <div className="mt-2.5 flex items-center justify-between rounded-xl bg-ios-bg/60 py-1 pl-3 pr-1">
          <span className="text-[13px] text-ios-gray">{st.done ? 'Aceptó' : 'Registrar ml'}</span>
          <Stepper
            small
            value={st.ml ?? s.ml}
            onMinus={() => setSlot((x) => { x.ml = Math.max(0, (x.ml ?? s.ml) - 1); if (!x.done) { x.done = true; by(x) } })}
            onPlus={() => setSlot((x) => { x.ml = Math.min(30, (x.ml ?? s.ml) + 1); if (!x.done) { x.done = true; by(x) } })}
          />
        </div>
      )}

      {s.azitro && (
        <div className="mt-2.5 flex items-center justify-between rounded-xl bg-ios-bg/60 py-1 pl-3 pr-1">
          <span className="text-[13px] text-ios-gray">Tratamiento</span>
          <div className="flex items-center gap-1.5">
            <button className="h-9 w-11 rounded-xl bg-ios-bg font-semibold active:bg-ios-sep" onClick={() => update((d) => { d.azitroDay = Math.max(1, d.azitroDay - 1) })}>−</button>
            <div className="min-w-20 text-center font-semibold tabular-nums">Día {day.azitroDay} / {day.azitroTotal}</div>
            <button className="h-9 w-11 rounded-xl bg-ios-bg font-semibold active:bg-ios-sep" onClick={() => update((d) => { d.azitroDay = Math.min(d.azitroTotal, d.azitroDay + 1) })}>+</button>
          </div>
        </div>
      )}

      {tasks.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {tasks.map((t) => (
            <TaskPill
              key={t.key}
              color={t.color}
              checked={!!st[t.key]}
              onClick={() => setSlot((x, d) => {
                x[t.key] = !x[t.key]
                if (t.key === 'botella' && x[t.key]) d.thermal.bottle.push(Date.now())
              })}
            >
              {t.label}
              {t.hint && <span className="font-normal opacity-70">· {t.hint}</span>}
            </TaskPill>
          ))}
        </div>
      )}
    </Card>
  )
}
