import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSite } from './siteState.js'
import Arrow from './Arrow.jsx'
import { fillText, planPack } from './packPlan.js'

function Choice({ name, value, current, onChange, children }) {
  const checked = String(current) === String(value)
  return (
    <label className={`choice${checked ? ' is-on' : ''}`}>
      <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} />
      <span>{children}</span>
    </label>
  )
}

const clamp = (n, min, max) => Math.min(max, Math.max(min, n))

export default function PackBuilder() {
  const uid = useId()
  const { settings, whatsappTextUrl } = useSite()
  const cfg = settings.builder
  const L = cfg.labels
  const chems = cfg.chemistries
  const start = cfg.vehicles.find(x => x.id === cfg.defaultVehicle) || cfg.vehicles[0]

  const [vehicle, setVehicle] = useState(start?.id || '')
  const [chemId, setChem] = useState(start?.chemistry || chems[0].id)
  const [v, setV] = useState(start?.voltage ?? cfg.voltages[0])
  const [ah, setAh] = useState(clamp(start?.capacity ?? cfg.capMin, cfg.capMin, cfg.capMax))

  const pickVehicle = id => {
    const x = cfg.vehicles.find(i => i.id === id)
    if (!x) return
    setVehicle(id)
    setV(x.voltage)
    setAh(clamp(x.capacity, cfg.capMin, cfg.capMax))
    setChem(x.chemistry)
  }
  const chem = chems.find(c => c.id === chemId) || chems[0]
  const plan = planPack({ v, ah, chem, seriesRounding: cfg.seriesRounding, parallelRounding: cfg.parallelRounding })
  const vehicleLabel = cfg.vehicles.find(i => i.id === vehicle)?.label || ''

  const summary = `${plan.packV} V ${plan.packAh} Ah ${chem.label} pack (${plan.s}S${plan.p}P, ${plan.kwh} kWh)${vehicleLabel ? `. Vehicle: ${vehicleLabel}` : ''}`
  const quote = `/custom?${new URLSearchParams({ ...(vehicleLabel && { vehicle: vehicleLabel }), voltage: String(plan.packV), capacity: String(plan.packAh), chemistry: chem.label })}`
  const whatsapp = whatsappTextUrl(fillText(cfg.whatsappMessage, { site: settings.siteName, summary }))
  const note = fillText(cfg.note, { cell: chem.cell, chemistry: chem.label })

  const across = cfg.layout !== 'series-down'
  const draw = plan.cells <= cfg.maxDrawn
  const gridStyle = {
    '--cols': across ? plan.s : plan.p,
    '--rows': across ? plan.p : plan.s,
    '--gap': `${cfg.cellGap}px`,
    '--cell-max': `${cfg.maxCellSize}px`,
    '--cell-radius': { round: '50%', rounded: '25%', square: '0' }[cfg.cellShape] || '50%',
    ...(cfg.cellColor && { '--cell-color': cfg.cellColor }),
  }

  return (
    <div className="builder grid grid--top">
      <div className="builder__controls span-5">
        {cfg.showVehicle && cfg.vehicles.length > 0 && (
          <fieldset className="builder__group">
            <legend>{L.vehicle}</legend>
            <div className="choices">
              {cfg.vehicles.map(x => <Choice key={x.id} name={`${uid}-vehicle`} value={x.id} current={vehicle} onChange={pickVehicle}>{x.label}</Choice>)}
            </div>
          </fieldset>
        )}
        {cfg.showChemistry && (
          <fieldset className="builder__group">
            <legend>{L.chemistry}</legend>
            <div className="choices">
              {chems.map(c => <Choice key={c.id} name={`${uid}-chem`} value={c.id} current={chem.id} onChange={setChem}>{c.label}</Choice>)}
            </div>
          </fieldset>
        )}
        {cfg.showVoltage && (
          <fieldset className="builder__group">
            <legend>{L.voltage}</legend>
            <div className="choices">
              {cfg.voltages.map(x => <Choice key={x} name={`${uid}-volt`} value={x} current={v} onChange={val => setV(Number(val))}>{x} V</Choice>)}
            </div>
          </fieldset>
        )}
        {cfg.showCapacity && (
          <div className="builder__group">
            <label className="builder__range" htmlFor={`${uid}-ah`}>
              <span>{L.capacity}</span>
              <output htmlFor={`${uid}-ah`}>{ah} Ah</output>
            </label>
            <input id={`${uid}-ah`} type="range" min={cfg.capMin} max={cfg.capMax} step={cfg.capStep} value={ah} onChange={e => setAh(Number(e.target.value))} />
          </div>
        )}
        {note && <p className="t-small muted">{note}</p>}
      </div>

      <div className="builder__panel span-7">
        <dl className="builder__stats">
          <div><dt>{L.layout}</dt><dd>{plan.s}S {plan.p}P</dd></div>
          <div><dt>{L.packVoltage}</dt><dd>{plan.packV} V</dd></div>
          <div><dt>{L.packCapacity}</dt><dd>{plan.packAh} Ah</dd></div>
          <div><dt>{L.energy}</dt><dd>{plan.kwh} kWh</dd></div>
        </dl>
        <div className="builder__cells" role="img" aria-label={`${plan.cells} ${L.cells}: ${plan.s} in series, ${plan.p} in parallel`}>
          {draw ? (
            <div key={`${plan.s}-${plan.p}-${chem.id}-${cfg.layout}`} className="cellgrid" style={gridStyle}>
              {Array.from({ length: plan.cells }, (_, i) => <i key={i} style={{ '--i': i }} />)}
            </div>
          ) : (
            <p className="builder__toomany">{L.tooMany}</p>
          )}
        </div>
        <div className="builder__foot">
          <p><b>{plan.cells}</b> {L.cells}</p>
          <div className="btn-row">
            <Link className="btn btn--primary" to={quote}>{L.quoteButton}<Arrow /></Link>
            <a className="btn btn--secondary" href={whatsapp} target="_blank" rel="noopener noreferrer">{L.whatsappButton}</a>
          </div>
        </div>
      </div>
    </div>
  )
}
