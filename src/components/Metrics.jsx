import { Card, Stepper } from './ui'
import { fmt1, fmt0, MIX_TARGET_ML, NUTRIVET_KCAL_PER_DOSE, NUTRIVET_DOSES_PER_DAY } from '../lib/nutrition'

export default function Metrics({ t, day, update }) {
  const pct = Math.min(t.pct, 999)
  const barColor = pct >= 95 ? 'bg-ios-green' : pct >= 60 ? 'bg-ios-blue' : 'bg-ios-orange'
  return (
    <Card className="p-4">
      <div className="flex items-end justify-between">
        <div>
          <div className="text-[13px] font-semibold text-ios-gray">Total diario</div>
          <div className="text-[56px] leading-none font-bold tracking-tight tabular-nums">
            {fmt0(pct)}<span className="text-3xl text-ios-gray">%</span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold tabular-nums">
            {fmt1(t.kcal)}<span className="text-base font-semibold text-ios-gray"> / {fmt0(t.totalKcalTarget)} kcal</span>
          </div>
          <div className="text-[13px] text-ios-gray">{t.feedsDone}/{t.feedsTotal} tomas · {t.nutrivetDoses}/{NUTRIVET_DOSES_PER_DAY} Nutri-Vet</div>
        </div>
      </div>
      <div className="mt-3 h-3 w-full rounded-full bg-ios-bg overflow-hidden" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className={`h-full ${barColor} rounded-full transition-all duration-500`} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-ios-bg p-3">
          <div className="text-[12px] font-semibold text-ios-gray">Recovery</div>
          <div className="text-xl font-bold tabular-nums">{fmt1(t.recoveryKcalConsumed)} <span className="text-sm text-ios-gray">kcal</span></div>
          <div className="text-[12px] text-ios-gray">meta {fmt0(t.recoveryKcal)} kcal</div>
        </div>
        <div className="rounded-xl bg-ios-bg p-3">
          <div className="text-[12px] font-semibold text-ios-gray">Nutri-Vet</div>
          <div className="text-xl font-bold tabular-nums">{fmt0(t.nutrivetKcal)} <span className="text-sm text-ios-gray">kcal</span></div>
          <div className="text-[12px] text-ios-gray">meta {fmt0(t.nutrivetKcalTarget)} kcal · {NUTRIVET_KCAL_PER_DOSE}/dosis</div>
        </div>
        <div className="rounded-xl bg-ios-bg p-3 col-span-2">
          <div className="flex items-baseline justify-between">
            <div className="text-[12px] font-semibold text-ios-gray">Mezcla tomada</div>
            <div className="text-[12px] text-ios-gray">prep. {fmt0(t.recoveryG)} g + {fmt0(t.waterMl)} ml agua</div>
          </div>
          <div className="mt-0.5 text-xl font-bold tabular-nums">
            {fmt0(t.mixMl)} <span className="text-sm text-ios-gray">/ {MIX_TARGET_ML} ml mezcla</span>
          </div>
          <div className="text-[13px] text-ios-label tabular-nums">
            <b>{fmt1(t.recoveryGConsumed)} g</b> Recovery puro + <b>{fmt1(t.waterConsumed)} ml</b> agua
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between rounded-xl border border-ios-sep px-3 py-2">
        <div>
          <div className="text-[14px] font-semibold">💧 Agua de dilución</div>
          <div className="text-[12px] text-ios-gray">densidad {t.kcalPerMl.toFixed(3).replace('.', ',')} kcal/ml</div>
        </div>
        <Stepper
          small
          step={5}
          value={day.waterMl}
          onMinus={() => update((d) => { d.waterMl = Math.max(0, d.waterMl - 5) })}
          onPlus={() => update((d) => { d.waterMl = Math.min(60, d.waterMl + 5) })}
        />
      </div>
    </Card>
  )
}
