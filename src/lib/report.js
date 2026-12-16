import { SCHEDULE, formatKeyLong, hhmm } from './schedule'
import { computeTotals, fmt0, fmt1, CRITICAL_WEIGHT_G, MIX_TARGET_ML, NUTRIVET_DOSES_PER_DAY } from './nutrition'

export function buildReport(day) {
  const t = computeTotals(day)
  const ws = day.weights
  const cur = ws.at(-1)?.g
  const prev = ws.length > 1 ? ws.at(-2).g : null
  const delta = prev ? ((cur - prev) / prev) * 100 : null
  const cnt = (k) => SCHEDULE.filter((s) => s[k] && day.slots[s.id]?.[k]).length
  const tot = (k) => SCHEDULE.filter((s) => s[k]).length
  const az = day.slots['1330']?.azitro

  const lines = []
  lines.push(`🐱 *Parte Sheldon*`)
  lines.push(`📅 ${formatKeyLong(day.date)}`)
  lines.push('')
  lines.push(`📊 *${fmt0(t.pct)}% del total diario* (${fmt1(t.kcal)} / ${fmt0(t.totalKcalTarget)} kcal)`)
  lines.push(`• Recovery: ${fmt1(t.recoveryKcalConsumed)} kcal — ${fmt0(t.mixMl)}/${MIX_TARGET_ML} ml mezcla`)
  lines.push(`   ↳ ${fmt1(t.recoveryGConsumed)} g Recovery puro + ${fmt1(t.waterConsumed)} ml agua`)
  lines.push(`• Nutri-Vet: ${t.nutrivetDoses}/${NUTRIVET_DOSES_PER_DAY} dosis (${fmt0(t.nutrivetKcal)} kcal)`)
  lines.push(`• Tomas: ${t.feedsDone}/${t.feedsTotal} · dilución ${day.waterMl} ml agua`)
  lines.push('')
  let w = `⚖️ Peso: *${cur} g*`
  if (delta != null) w += ` (${delta > 0 ? '+' : ''}${fmt1(delta)}% vs ${prev} g)`
  if (cur < CRITICAL_WEIGHT_G) w += ` ⚠️ zona crítica`
  lines.push(w)
  lines.push(`   Evolución: ${ws.map((x) => x.g).join(' → ')} g`)
  lines.push('')
  lines.push(`💊 Azitromicina: ${az ? '✅' : '⬜'} Día ${day.azitroDay}/${day.azitroTotal}`)
  lines.push(`👁️ Colirio: ${cnt('colirio')}/${tot('colirio')} · 💨 Nebulización: ${cnt('nebu')}/${tot('nebu')}`)
  lines.push(`🔥 Botella tibia: ${hhmm(day.thermal.bottle.at(-1))} (${day.thermal.bottle.length} recambios) · 🌡️ Temp: ${hhmm(day.thermal.temp.at(-1))}`)
  lines.push('')
  lines.push('*Tomas:*')
  for (const s of SCHEDULE) {
    const st = day.slots[s.id] || {}
    if (s.ml > 0) {
      const extra = []
      if (s.colirio) extra.push(`colirio ${st.colirio ? '✓' : '✗'}`)
      if (s.nutrivet) extra.push(`Nutri-Vet ${st.nutrivet ? '✓' : '✗'}`)
      if (s.nebu) extra.push(`nebu ${st.nebu ? '✓' : '✗'}`)
      const ml = st.done ? `${st.ml ?? s.ml} ml` : '—'
      const diff = st.done && (st.ml ?? s.ml) !== s.ml ? ` (pauta ${s.ml})` : ''
      lines.push(`${st.done ? '✅' : '⬜'} ${s.time} ${ml}${diff}${extra.length ? ' · ' + extra.join(', ') : ''}`)
    } else {
      lines.push(`${st.azitro ? '✅' : '⬜'} ${s.time} Azitromicina 0,1 ml${s.nutrivet ? ` · Nutri-Vet ${st.nutrivet ? '✓' : '✗'}` : ''}`)
    }
  }
  if (day.notes?.trim()) {
    lines.push('')
    lines.push(`📝 ${day.notes.trim()}`)
  }
  return lines.join('\n')
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}
