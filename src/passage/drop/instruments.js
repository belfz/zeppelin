import { indication } from './boreas.js'
import { forecast, bulletin, rotation, pin, timeLeft } from './plot.js'
import { printPlot } from './paper.js'
import { print, distance } from '../readings.js'
import { riskSeconds } from './release.js'
import './instruments.css'

const bearing = (deg) => String(Math.round(deg) % 360).padStart(3, '0') + '°'
const direction = (dial, heading) => {
  dial.hidden = heading == null
  if (!dial.hidden) dial.style.rotate = rotation(heading) + 'rad'
}
export function instrumentsAtHatch(field) {
  const card = document.createElement('aside')
  card.id = 'drop-board'
  card.setAttribute('aria-label', 'S04 flight instruments')
  card.innerHTML = `<div class="drop-title"><b></b><span></span></div>
    <canvas role="img"></canvas>
    <div class="drop-estimate"><b></b><span></span></div>
    <dl><dt>Wind</dt><dd><i>➜</i><span></span></dd>
        <dt>Drift</dt><dd><i>➜</i><span></span></dd>
        <dt>Altitude</dt><dd><span></span></dd>
        <dt class="drive-name">Boreas</dt><dd class="drive"><i hidden>➜</i><span>Not fitted</span></dd></dl>
    <section class="drop-warning"><i></i><strong aria-live="polite"></strong><span></span><div></div></section>`
  field.append(card)
  const $ = (s) => card.querySelector(s)
  const canvas = $('canvas'),
    plot = printPlot(canvas)
  const [wind, drift, altitude, drive] = card.querySelectorAll('dd span')
  const weather = $('dt')
  const driveTitle = $('.drive-name')
  const [vane, arrow, correction] = card.querySelectorAll('dd i')
  const siteName = $('b'),
    range = $('.drop-title span'),
    estimate = $('.drop-estimate span'),
    hdg = $('.drop-estimate b')
  const badge = $('section i'),
    state = $('section strong'),
    note = $('section span'),
    progress = $('section div')
  let lastRun, lastStep, prediction
  function update(r) {
    if (lastRun === r && lastStep === r.steps) return prediction
    lastRun = r
    lastStep = r.steps
    prediction = forecast(r)
    const { fix, seconds, opening, distance: predicted } = prediction
    const { site, hatch, ground, altitude: level, climb, direction: from, wind: w } = fix
    const [code, glyph, title, hint] = bulletin(r, prediction)
    const point = pin(hatch, site)
    const driftTowards = ground.track == null ? 'Still' : 'to ' + bearing(ground.track)
    const hd = bearing(r.ship.heading)
    print(siteName, site.name)
    print(range, (point.off ? 'Off map · ' : 'S04 · ') + distance(fix.range))
    print(hdg, 'HDG ' + hd)
    print(estimate, 'Est. ' + distance(predicted) + ' in ' + timeLeft(seconds) + ' s')
    direction(vane, from + 180)
    direction(arrow, ground.track)
    const p = indication(r)
    direction(correction, p.direction)
    print(driveTitle, p.grade ? 'Boreas ' + p.grade.name.slice(3) : 'Boreas')
    print(drive, p.state + (p.target ? ' · ' + Math.round(p.effort * 100) + '%' : ''))
    drive.parentElement.classList.toggle('overload', p.state === 'At limit')
    drive.parentElement.classList.toggle('locked', !!p.target)
    print(
      weather,
      w.trend === 'Gust'
        ? 'Gust'
        : w.trend === 'Building'
          ? 'Wind ↑'
          : w.trend === 'Easing'
            ? 'Wind ↓'
            : 'Wind',
    )
    print(wind, Math.hypot(w.s, w.t).toFixed(1) + ' m/s from ' + bearing(from))
    print(drift, ground.speed.toFixed(1) + ' m/s · ' + driftTowards)
    const tendency =
      Math.abs(climb) < 0.05 ? 'Level' : (climb > 0 ? '↑ ' : '↓ ') + Math.abs(climb).toFixed(1) + ' m/s'
    print(altitude, Math.round(level) + ' m ASL · ' + tendency)
    print(badge, glyph)
    print(state, title)
    print(note, hint)
    if (card.dataset.state !== code) card.dataset.state = code
    progress.hidden = !opening
    if (opening) progress.style.transform = 'scaleX(' + seconds / riskSeconds + ')'
    canvas.setAttribute(
      'aria-label',
      `${site.name} · ${site.radius} m radius · ${site.low} to ${site.high} m ASL · S04 range ${distance(fix.range)} · Heading ${hd}`,
    )
    plot(r, prediction)
    return prediction
  }
  return { card, update }
}
