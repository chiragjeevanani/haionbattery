import { ArrowUp, Plus, X } from 'lucide-react'
import { Check, Field, Input, Select, Textarea } from './ui.jsx'
import { planPack } from '../../website/components/packPlan.js'

/*
  Site settings → Pack designer. Everything the "Design your pack" section on the home page uses:
  which choices it shows, the cells, the arithmetic, the drawing and every word.
  Numbers are kept as typed (so "3." can become "3.2") and the server turns them into numbers on save.
*/
const newId = prefix => `${prefix}-${Date.now().toString(36)}`
const n = v => Number(v)

const LABELS = [
  ['vehicle', 'Heading above the vehicles'],
  ['chemistry', 'Heading above the chemistries'],
  ['voltage', 'Heading above the voltages'],
  ['capacity', 'Heading of the capacity slider'],
  ['layout', 'Result: layout'],
  ['packVoltage', 'Result: voltage'],
  ['packCapacity', 'Result: capacity'],
  ['energy', 'Result: energy'],
  ['cells', 'Word after the cell count'],
  ['quoteButton', 'Quote button'],
  ['whatsappButton', 'WhatsApp button'],
  ['tooMany', 'Shown instead of the drawing when there are too many cells'],
]

export default function BuilderSettings({ s, set, text }) {
  const b = s.builder
  const put = (key, value) => set(`builder.${key}`, value)
  const row = (list, i, key, value) => put(list, b[list].map((r, k) => (k === i ? { ...r, [key]: value } : r)))
  const remove = (list, i) => put(list, b[list].filter((_, k) => k !== i))
  const up = (list, i) => {
    if (i === 0) return
    const next = [...b[list]]
    ;[next[i - 1], next[i]] = [next[i], next[i - 1]]
    put(list, next)
  }
  const voltagesText = Array.isArray(b.voltages) ? b.voltages.join(', ') : b.voltages

  const chemFor = id => b.chemistries.find(c => c.id === id) || b.chemistries[0]
  const preview = b.vehicles.map(x => {
    const chem = chemFor(x.chemistry)
    if (!chem || !(n(chem.cellV) > 0) || !(n(chem.cellAh) > 0) || !(n(x.voltage) > 0) || !(n(x.capacity) > 0)) return { x, chem, plan: null }
    return { x, chem, plan: planPack({ v: n(x.voltage), ah: n(x.capacity), chem: { ...chem, cellV: n(chem.cellV), cellAh: n(chem.cellAh) }, seriesRounding: b.seriesRounding, parallelRounding: b.parallelRounding }) }
  })

  return (
    <>
      <div className="a-card a-form">
        <h2>Section</h2>
        <p className="lede muted">The "Design your pack" section on the home page. Visitors pick a vehicle, chemistry, voltage and capacity and see how many cells the pack takes.</p>
        <Check label="Show this section on the home page" checked={b.show} onChange={v => put('show', v)} />
        <div className="a-grid two">
          <Field label="Heading"><Input maxLength={60} {...text('text.designerHeading')} /></Field>
          <Field label="Second line (shown lighter)"><Input maxLength={60} {...text('text.designerSub')} /></Field>
        </div>
        <p className="muted small">Which choices visitors see. A hidden choice keeps the value of the vehicle that opens first.</p>
        <div className="a-grid two">
          <Check label="Vehicle buttons" checked={b.showVehicle} onChange={v => put('showVehicle', v)} />
          <Check label="Chemistry buttons" checked={b.showChemistry} onChange={v => put('showChemistry', v)} />
          <Check label="Voltage buttons" checked={b.showVoltage} onChange={v => put('showVoltage', v)} />
          <Check label="Capacity slider" checked={b.showCapacity} onChange={v => put('showCapacity', v)} />
        </div>
      </div>

      <div className="a-card a-form">
        <h2>Cells and chemistries</h2>
        <p className="lede muted">One reference cell per chemistry. Its voltage and capacity drive the whole calculation.</p>
        <div className="a-tablewrap">
          <table className="a-table a-rows">
            <thead><tr><th>Name</th><th>Cell voltage (V)</th><th>Cell capacity (Ah)</th><th>Cell description, shown in the note</th><th /></tr></thead>
            <tbody>
              {b.chemistries.map((c, i) => (
                <tr key={c.id || i}>
                  <td><Input aria-label="Chemistry name" value={c.label} onChange={e => row('chemistries', i, 'label', e.target.value)} /></td>
                  <td><Input aria-label="Cell voltage" inputMode="decimal" value={c.cellV} onChange={e => row('chemistries', i, 'cellV', e.target.value)} /></td>
                  <td><Input aria-label="Cell capacity" inputMode="decimal" value={c.cellAh} onChange={e => row('chemistries', i, 'cellAh', e.target.value)} /></td>
                  <td><Input aria-label="Cell description" value={c.cell} onChange={e => row('chemistries', i, 'cell', e.target.value)} /></td>
                  <td className="actions">
                    <button type="button" className="a-btn a-btn--icon" aria-label={`Move ${c.label} up`} onClick={() => up('chemistries', i)} disabled={i === 0}><ArrowUp /></button>
                    <button type="button" className="a-btn a-btn--icon" aria-label={`Remove ${c.label}`} onClick={() => remove('chemistries', i)} disabled={b.chemistries.length < 2}><X /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div><button type="button" className="a-btn a-btn--sm" onClick={() => put('chemistries', [...b.chemistries, { id: newId('chem'), label: '', cellV: '', cellAh: '', cell: '' }])}><Plus /> Add a chemistry</button></div>
      </div>

      <div className="a-card a-form">
        <h2>Vehicles</h2>
        <p className="lede muted">Each vehicle button fills in a voltage, capacity and chemistry. Visitors can change them after.</p>
        <div className="a-tablewrap">
          <table className="a-table a-rows">
            <thead><tr><th>Opens first</th><th>Name</th><th>Voltage (V)</th><th>Capacity (Ah)</th><th>Chemistry</th><th /></tr></thead>
            <tbody>
              {b.vehicles.map((x, i) => (
                <tr key={x.id || i}>
                  <td><input type="radio" name="builder-default" aria-label={`${x.label} opens first`} checked={b.defaultVehicle === x.id} onChange={() => put('defaultVehicle', x.id)} /></td>
                  <td><Input aria-label="Vehicle name" value={x.label} onChange={e => row('vehicles', i, 'label', e.target.value)} /></td>
                  <td><Input aria-label="Voltage" inputMode="decimal" value={x.voltage} onChange={e => row('vehicles', i, 'voltage', e.target.value)} /></td>
                  <td><Input aria-label="Capacity" inputMode="decimal" value={x.capacity} onChange={e => row('vehicles', i, 'capacity', e.target.value)} /></td>
                  <td>
                    <Select aria-label="Chemistry" value={x.chemistry} onChange={e => row('vehicles', i, 'chemistry', e.target.value)}>
                      {b.chemistries.map(c => <option key={c.id} value={c.id}>{c.label || 'Unnamed'}</option>)}
                    </Select>
                  </td>
                  <td className="actions">
                    <button type="button" className="a-btn a-btn--icon" aria-label={`Move ${x.label} up`} onClick={() => up('vehicles', i)} disabled={i === 0}><ArrowUp /></button>
                    <button type="button" className="a-btn a-btn--icon" aria-label={`Remove ${x.label}`} onClick={() => remove('vehicles', i)}><X /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div><button type="button" className="a-btn a-btn--sm" onClick={() => put('vehicles', [...b.vehicles, { id: newId('vehicle'), label: '', voltage: '', capacity: '', chemistry: b.chemistries[0]?.id }])}><Plus /> Add a vehicle</button></div>
        <p className="muted small">Tip: a vehicle's voltage is only highlighted among the voltage buttons when it is also in the list below.</p>
      </div>

      <div className="a-card a-form">
        <h2>Voltage and capacity choices</h2>
        <Field label="Voltage buttons" hint="Separated by commas, like 12, 24, 36, 48, 51.2, 60, 72, 96. They are sorted from low to high.">
          <Input value={voltagesText} onChange={e => put('voltages', e.target.value)} />
        </Field>
        <div className="a-grid three">
          <Field label="Capacity slider: lowest (Ah)"><Input inputMode="decimal" value={b.capMin} onChange={e => put('capMin', e.target.value)} /></Field>
          <Field label="Highest (Ah)"><Input inputMode="decimal" value={b.capMax} onChange={e => put('capMax', e.target.value)} /></Field>
          <Field label="Step (Ah)"><Input inputMode="decimal" value={b.capStep} onChange={e => put('capStep', e.target.value)} /></Field>
        </div>
      </div>

      <div className="a-card a-form">
        <h2>Calculation</h2>
        <p className="lede muted">
          Cells in series (S) = chosen voltage ÷ cell voltage. Cells in parallel (P) = chosen capacity ÷ cell capacity.
          Total cells = S × P. Pack voltage = S × cell voltage, pack capacity = P × cell capacity, energy = voltage × capacity ÷ 1000.
        </p>
        <div className="a-grid two">
          <Field label="Series count (S) is rounded" hint="Nearest gives the voltage closest to the one picked.">
            <Select value={b.seriesRounding} onChange={e => put('seriesRounding', e.target.value)}>
              <option value="round">To the nearest whole cell</option>
              <option value="ceil">Up (voltage never below the one picked)</option>
              <option value="floor">Down (voltage never above the one picked)</option>
            </Select>
          </Field>
          <Field label="Parallel count (P) is rounded" hint="Up makes sure the pack has at least the capacity picked.">
            <Select value={b.parallelRounding} onChange={e => put('parallelRounding', e.target.value)}>
              <option value="ceil">Up (capacity never below the one picked)</option>
              <option value="round">To the nearest whole cell</option>
              <option value="floor">Down (capacity never above the one picked)</option>
            </Select>
          </Field>
        </div>
      </div>

      <div className="a-card a-form">
        <h2>Cell drawing</h2>
        <div className="a-grid two">
          <Field label="Direction">
            <Select value={b.layout} onChange={e => put('layout', e.target.value)}>
              <option value="series-across">Series across, parallel down</option>
              <option value="series-down">Series down, parallel across</option>
            </Select>
          </Field>
          <Field label="Cell shape">
            <Select value={b.cellShape} onChange={e => put('cellShape', e.target.value)}>
              <option value="round">Round (cylindrical cells)</option>
              <option value="rounded">Rounded square</option>
              <option value="square">Square (prismatic cells)</option>
            </Select>
          </Field>
          <Field label="Cell colour" hint="Untick to use the site's gold.">
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <input type="color" aria-label="Cell colour" value={b.cellColor || '#f4bf48'} onChange={e => put('cellColor', e.target.value)} />
              <Check label="Own colour" checked={Boolean(b.cellColor)} onChange={v => put('cellColor', v ? b.cellColor || '#f4bf48' : '')} />
            </div>
          </Field>
          <Field label="Space between cells (px)" hint="0 to 12."><Input inputMode="numeric" value={b.cellGap} onChange={e => put('cellGap', e.target.value)} /></Field>
          <Field label="Largest cell size (px)" hint="Cells shrink to fit; this is the size for small packs."><Input inputMode="numeric" value={b.maxCellSize} onChange={e => put('maxCellSize', e.target.value)} /></Field>
          <Field label="Most cells to draw" hint="Above this the drawing is replaced by a short message, so phones stay fast."><Input inputMode="numeric" value={b.maxDrawn} onChange={e => put('maxDrawn', e.target.value)} /></Field>
        </div>
      </div>

      <div className="a-card a-form">
        <h2>Wording</h2>
        <Field label="Note under the choices" hint="{cell} is the cell description, {chemistry} its name. Leave empty to hide the note."><Textarea rows={2} value={b.note} onChange={e => put('note', e.target.value)} /></Field>
        <Field label="WhatsApp message" hint="{site} is the business name, {summary} the pack, like 96.2 V 100 Ah NMC pack (26S20P, 9.62 kWh). Vehicle: Car"><Textarea rows={2} value={b.whatsappMessage} onChange={e => put('whatsappMessage', e.target.value)} /></Field>
        <div className="a-grid two">
          {LABELS.map(([k, label]) => (
            <Field key={k} label={label}><Input value={b.labels[k]} onChange={e => put('labels', { ...b.labels, [k]: e.target.value })} /></Field>
          ))}
        </div>
      </div>

      <div className="a-card a-form">
        <h2>Check the results</h2>
        <p className="lede muted">What each vehicle button gives with the numbers above. Updates as you type; save to put it on the website.</p>
        <div className="a-tablewrap">
          <table className="a-table">
            <thead><tr><th>Vehicle</th><th>Chemistry</th><th>Layout</th><th>Voltage</th><th>Capacity</th><th>Energy</th><th>Cells</th></tr></thead>
            <tbody>
              {preview.map(({ x, chem, plan }, i) => (
                <tr key={x.id || i}>
                  <td>{x.label || 'Unnamed'}</td>
                  <td>{chem?.label}</td>
                  {plan ? (
                    <>
                      <td>{plan.s}S {plan.p}P</td>
                      <td>{plan.packV} V</td>
                      <td>{plan.packAh} Ah</td>
                      <td>{plan.kwh} kWh</td>
                      <td>{plan.cells}{plan.cells > n(b.maxDrawn) ? ' (not drawn)' : ''}</td>
                    </>
                  ) : <td colSpan={5} className="muted">Fill in every number</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
