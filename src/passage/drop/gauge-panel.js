import { print } from '../readings.js'
import { trimStops } from './automatic-trim.js'
import { loadGauge } from './load-gauge.js'
import { riskSeconds } from './release.js'
import './gauge-panel.css'

function moments(cells, trim) {
  function axis(cell, n, left, right) {
    const pct = Math.round(Math.abs(n) * 100)
    print(cell, pct + '%' + (pct ? ' ' + (n > 0 ? right : left) : ''))
    cell.classList.toggle('over', Math.abs(n) > 1)
  }
  axis(cells[1], trim.fore, 'Bow', 'Stern')
  axis(cells[2], trim.side, 'Port', 'Stbd')
}

function servo(panel, r, output) {
  panel.hidden = !output
  if (!output) return
  const { lift, roll, liftLimited, rollLimited } = output
  const limit = liftLimited || rollLimited
  const state = !r.ship.gyro
    ? 'No power'
    : limit
      ? (liftLimited && rollLimited ? 'Both' : liftLimited ? 'Lift' : 'List') + ' at limit'
      : lift > 0.005 || Math.abs(roll) > 0.005
        ? 'Correcting'
        : 'Ready'
  panel.classList.toggle('limit', !r.ship.gyro || limit)
  print(panel.querySelector('b'), state)
  const [down, side] = panel.querySelectorAll('div')
  print(down.lastElementChild, lift.toFixed(2) + ' m/s down')
  print(side.lastElementChild, Math.abs(roll).toFixed(2) + '°' +
    (Math.abs(roll) < 0.005 ? '' : roll > 0 ? ' Stbd' : ' Port'))
  down.style.setProperty('--stroke', lift / trimStops.lift)
  side.style.setProperty('--stroke', Math.abs(roll) / trimStops.list)
  print(panel.querySelector('small'), !r.ship.gyro
    ? 'Restore the gyropilot in forward service.'
    : limit
      ? 'Allow for ' + (liftLimited && rollLimited ? 'rise and drift.' : liftLimited ? 'more rise.' : 'side drift.')
      : 'Stops at ' + trimStops.lift + ' m/s down and ' + trimStops.list + '° of list.')
}

export function gaugePanel(field) {
  const card = document.createElement('aside')
  card.id = 'load-gauge'
  card.setAttribute('aria-label', 'S04 load gauge')
  card.hidden = true
  card.innerHTML = `<section>
    <h4>Load gauge <b></b></h4>
    <table aria-label="Balance after release">
      <thead><tr><th>Case</th><th>Fore / aft</th><th>Side</th><th>Rise</th></tr></thead>
      <tbody><tr><th>Now</th><td></td><td></td><td>—</td></tr>
        ${'<tr><th></th><td></td><td></td><td></td></tr>'.repeat(3)}
      </tbody>
    </table>
    <small>After release · Peak rise over ${riskSeconds} s</small>
  </section>
  <section class="auto-trim">
    <h4>Automatic trim <b></b></h4>
    <div>Lift<i></i><span></span></div>
    <div>List<i></i><span></span></div>
    <small></small>
  </section>`
  field.append(card)
  const comparison = card.firstElementChild
  const advice = comparison.querySelector('b')
  const [current, ...cases] = comparison.querySelectorAll('tbody tr')
  function update(r, outlook) {
    const gauge = loadGauge(r, outlook)
    card.hidden = !gauge || (!gauge.rows.length && !gauge.auto)
    if (card.hidden) return
    const { rows, best, hook, now, auto } = gauge
    servo(card.lastElementChild, r, auto)
    comparison.hidden = !rows.length
    if (!rows.length) return
    const { site } = r.job
    print(advice, hook ? 'On hook · ' + rows[0].number
      : best && rows.length > 1 ? 'Best balance · ' + best.number : '')
    moments(current.cells, now)
    for (const [i, tr] of cases.entries()) {
      const row = rows[i]
      tr.hidden = !row
      if (!row) continue
      const { item, number, after, lift } = row
      tr.classList.toggle('best', rows.length > 1 && row === best)
      const cells = tr.cells
      print(cells[0], hook ? 'Case ' + number : number + ' · ' + item.bay)
      moments(cells, after)
      print(cells[3], lift ? '+' + lift.rise.toFixed(1) + ' m' : 'Repair')
      cells[3].classList.toggle('over', !lift || lift.peak > site.high || lift.low < site.low)
    }
  }
  return { card, update }
}
