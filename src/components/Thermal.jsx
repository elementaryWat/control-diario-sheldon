import { Card } from './ui'
import { agoLabel, hhmm } from '../lib/schedule'

const BOTTLE_EVERY_MS = 2 * 60 * 60 * 1000

export default function Thermal({ day, update, now }) {
  const lastBottle = day.thermal.bottle.at(-1)
  const lastTemp = day.thermal.temp.at(-1)
  const bottleDue = !lastBottle || now - lastBottle >= BOTTLE_EVERY_MS
  const bottleIn = lastBottle ? lastBottle + BOTTLE_EVERY_MS - now : null

  const Btn = ({ icon, title, sub, last, alert, onTap, onUndo, count }) => (
    <div className={`rounded-xl p-3 ${alert ? 'bg-ios-red/10' : 'bg-ios-bg'}`}>
      <button onClick={onTap} className="w-full text-left active:opacity-70">
        <div className="text-[15px] font-semibold">{icon} {title}</div>
        <div className="text-[12px] text-ios-gray">{sub}</div>
        <div className={`mt-1.5 text-2xl font-bold tabular-nums ${alert ? 'text-ios-red' : ''}`}>{hhmm(last)}</div>
        <div className={`text-[12px] ${alert ? 'text-ios-red font-semibold' : 'text-ios-gray'}`}>{agoLabel(last, now)}</div>
      </button>
      <div className="mt-2 flex gap-1.5">
        <button onClick={onTap} className="h-10 flex-1 rounded-lg bg-ios-label text-[13px] font-semibold text-white active:opacity-80">Registrar</button>
        {count > 0 && <button onClick={onUndo} className="h-10 rounded-lg bg-white px-3 text-[13px] font-semibold text-ios-red active:opacity-80">↺</button>}
      </div>
    </div>
  )

  return (
    <Card className="p-3">
      <div className="grid grid-cols-2 gap-2">
        <Btn
          icon="🍼" title="Botella tibia" sub="Recambio c/ 2 hs"
          last={lastBottle}
          alert={bottleDue && !!lastBottle}
          count={day.thermal.bottle.length}
          onTap={() => update((d) => { d.thermal.bottle.push(Date.now()) })}
          onUndo={() => update((d) => { d.thermal.bottle.pop() })}
        />
        <Btn
          icon="🌡️" title="Temperatura" sub="Orejas / patitas tibias"
          last={lastTemp}
          count={day.thermal.temp.length}
          onTap={() => update((d) => { d.thermal.temp.push(Date.now()) })}
          onUndo={() => update((d) => { d.thermal.temp.pop() })}
        />
      </div>
      <div className="mt-2 px-1 text-[12px] text-ios-gray">
        {lastBottle
          ? bottleDue ? '⚠️ Toca recambiar la botella del nido.' : `Próximo recambio en ~${Math.ceil(bottleIn / 60000)} min.`
          : 'Todavía no se registró recambio hoy.'}
        {' '}Recambios hoy: {day.thermal.bottle.length} · Chequeos: {day.thermal.temp.length}
      </div>
    </Card>
  )
}
