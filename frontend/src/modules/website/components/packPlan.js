/*
  A pack is S cells in series (for the voltage) times P cells in parallel (for the capacity).
  The cells, choices and rounding come from the admin (Site settings → Pack designer).
  The layout is indicative: the final design is always confirmed with the customer.
*/
const ROUND = { round: Math.round, ceil: Math.ceil, floor: Math.floor }
// 51.2 / 3.2 is 16.000000000000004 in floating point; trim that before rounding up or down.
const clean = x => Number(x.toFixed(6))
const trim = (x, d = 2) => Number(x.toFixed(d))

export function planPack({ v, ah, chem, seriesRounding = 'round', parallelRounding = 'ceil' }) {
  const s = Math.max(1, (ROUND[seriesRounding] || Math.round)(clean(v / chem.cellV)))
  const p = Math.max(1, (ROUND[parallelRounding] || Math.ceil)(clean(ah / chem.cellAh)))
  const packV = trim(s * chem.cellV)
  const packAh = trim(p * chem.cellAh)
  return { s, p, cells: s * p, packV, packAh, kwh: trim((packV * packAh) / 1000), chem }
}

/** Replaces {word} with vars.word; unknown words stay as written. */
export const fillText = (tpl, vars) => String(tpl || '').replace(/\{(\w+)\}/g, (all, k) => (k in vars ? vars[k] : all))
