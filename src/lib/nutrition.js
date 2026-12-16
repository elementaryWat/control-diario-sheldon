import { SCHEDULE } from './schedule'

export const RECOVERY_KCAL_PER_G = 1.25 // Sieger Vet Care Recovery puro
export const NUTRIVET_KCAL_PER_DOSE = 7 // 1/4 cdta
export const NUTRIVET_DOSES_PER_DAY = SCHEDULE.filter((s) => s.nutrivet).length // cada 12 hs: 13:30 y 00:30
export const MIX_TARGET_ML = SCHEDULE.reduce((a, s) => a + s.ml, 0) // 92 ml
export const DEFAULT_WATER_ML = 20
export const CRITICAL_WEIGHT_G = 380

/**
 * Densidad de la mezcla: con 92 ml de mezcla y W ml de agua → (92 - W) g de Recovery puro.
 * Ej: W=20 → 72 g → 90 kcal → 0.978 kcal/ml.
 */
export function mixParams(waterMl = DEFAULT_WATER_ML) {
  const w = Math.min(Math.max(waterMl, 0), MIX_TARGET_ML)
  const recoveryG = MIX_TARGET_ML - w
  const recoveryKcal = recoveryG * RECOVERY_KCAL_PER_G
  return {
    waterMl: w,
    recoveryG,
    recoveryKcal,
    gPerMl: recoveryG / MIX_TARGET_ML,
    waterPerMl: w / MIX_TARGET_ML,
    kcalPerMl: recoveryKcal / MIX_TARGET_ML,
    nutrivetKcalTarget: NUTRIVET_KCAL_PER_DOSE * NUTRIVET_DOSES_PER_DAY,
    totalKcalTarget: recoveryKcal + NUTRIVET_KCAL_PER_DOSE * NUTRIVET_DOSES_PER_DAY,
  }
}

export function computeTotals(day) {
  const p = mixParams(day.waterMl)
  let mixMl = 0
  let nutrivetDoses = 0
  let feedsDone = 0
  let feedsTotal = 0
  for (const s of SCHEDULE) {
    const st = day.slots[s.id] || {}
    if (s.ml > 0) {
      feedsTotal++
      if (st.done) {
        feedsDone++
        mixMl += Number(st.ml ?? s.ml) || 0
      }
    }
    if (s.nutrivet && st.nutrivet) nutrivetDoses++
  }
  const recoveryKcal = mixMl * p.kcalPerMl
  const nutrivetKcal = nutrivetDoses * NUTRIVET_KCAL_PER_DOSE
  const kcal = recoveryKcal + nutrivetKcal
  return {
    ...p,
    mixMl,
    recoveryGConsumed: mixMl * p.gPerMl,
    waterConsumed: mixMl * p.waterPerMl,
    recoveryKcalConsumed: recoveryKcal,
    nutrivetDoses,
    nutrivetKcal,
    kcal,
    pct: p.totalKcalTarget > 0 ? (kcal / p.totalKcalTarget) * 100 : 0,
    feedsDone,
    feedsTotal,
  }
}

export const fmt1 = (n) => (Math.round(n * 10) / 10).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
export const fmt0 = (n) => Math.round(n).toLocaleString('es-AR')
