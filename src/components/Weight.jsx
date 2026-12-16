import { useState } from 'react'
import { Card } from './ui'
import { CRITICAL_WEIGHT_G, fmt1 } from '../lib/nutrition'

export default function Weight({ day, update }) {
  const ws = day.weights
  const cur = ws[ws.length - 1]?.g
  const prev = ws.length > 1 ? ws[ws.length - 2].g : null
  const delta = prev ? ((cur - prev) / prev) * 100 : null
  const critical = cur < CRITICAL_WEIGHT_G
  const [input, setInput] = useState('')
  const [editing, setEditing] = useState(false)

  const save = () => {
    const g = Math.round(Number(String(input).replace(',', '.')))
    if (!g || g < 50 || g > 5000) return
    update((d) => { d.weights.push({ g, at: Date.now() }) })
    setInput('')
    setEditing(false)
  }

  return (
    <Card className={`p-4 ${critical ? 'ring-2 ring-ios-red' : ''}`}>
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[13px] font-semibold text-ios-gray">⚖️ Peso actual</div>
          <div className="text-4xl font-bold tabular-nums">{cur}<span className="text-lg text-ios-gray"> g</span></div>
          {delta != null && (
            <div className={`text-[14px] font-semibold ${delta < 0 ? 'text-ios-red' : 'text-ios-green'}`}>
              {delta < 0 ? '▼' : delta > 0 ? '▲' : '='} {fmt1(Math.abs(delta))}% vs {prev} g
            </div>
          )}
        </div>
        {critical && (
          <div className="rounded-xl bg-ios-red/10 px-3 py-2 text-right">
            <div className="text-[13px] font-bold text-ios-red">⚠️ Zona crítica</div>
            <div className="text-[12px] text-ios-red">&lt; {CRITICAL_WEIGHT_G} g</div>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1 text-[13px] text-ios-gray">
        {ws.map((w, i) => (
          <span key={i} className="flex items-center gap-1">
            <span className={`rounded-md px-1.5 py-0.5 tabular-nums ${i === ws.length - 1 ? 'bg-ios-label text-white font-semibold' : 'bg-ios-bg text-ios-label'}`}>
              {w.g} g
            </span>
            {i < ws.length - 1 && <span>→</span>}
          </span>
        ))}
      </div>

      {editing ? (
        <div className="mt-3 flex gap-2">
          <input
            autoFocus
            type="number"
            inputMode="numeric"
            placeholder="Nuevo peso (g)"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && save()}
            className="h-11 min-w-0 flex-1 rounded-xl bg-ios-bg px-3 text-lg font-semibold outline-none focus:ring-2 focus:ring-ios-blue"
          />
          <button onClick={save} className="h-11 rounded-xl bg-ios-blue px-4 font-semibold text-white active:opacity-80">Guardar</button>
          <button onClick={() => setEditing(false)} className="h-11 rounded-xl bg-ios-bg px-3 font-semibold active:opacity-80">✕</button>
        </div>
      ) : (
        <div className="mt-3 flex gap-2">
          <button onClick={() => setEditing(true)} className="h-11 flex-1 rounded-xl bg-ios-bg font-semibold text-ios-blue active:bg-ios-sep">+ Registrar pesaje</button>
          {ws.length > 1 && (
            <button
              onClick={() => confirm(`¿Borrar el último pesaje (${cur} g)?`) && update((d) => { d.weights.pop() })}
              className="h-11 rounded-xl bg-ios-bg px-4 font-semibold text-ios-red active:bg-ios-sep"
            >
              Deshacer
            </button>
          )}
        </div>
      )}
    </Card>
  )
}
