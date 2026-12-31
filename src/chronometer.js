import { calendarYears } from './voyage-clock.js'
import './chronometer.css'

const months =
  'January February March April May June July August September October November December'.split(' ')
const week = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const [firstYear, lastYear] = calendarYears
const limits = { year: calendarYears, hour: [0, 23], minute: [0, 59] }
const inRange = (d) => d.getUTCFullYear() >= firstYear && d.getUTCFullYear() <= lastYear
const digits = (n) => String(n).padStart(2, '0')
const weekday = (date) => (date.getUTCDay() + 6) % 7
const stamp = (d) =>
  `${week[weekday(d)]} ${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`

function step(name, delta) {
  const action = delta > 0 ? 'Next' : 'Previous'
  return `<button type="button" tabindex="-1" data-step="${name}" data-delta="${delta}"
    aria-label="${action} ${name}"><i></i></button>`
}

function field(name) {
  const [min, max] = limits[name]
  const label = { year: 'Year', hour: 'Hours', minute: 'Minutes' }[name]
  return `<input name="${name}" aria-label="${label}" type="text" inputmode="numeric"
    autocomplete="off" maxlength="${String(max).length}" role="spinbutton"
    aria-valuemin="${min}" aria-valuemax="${max}">`
}

// Keep the previous and next numbers on either side of the reading so
// even a 59 → 00 carry only turns the drum by one notch.
function reel(name) {
  const centre = name === 'month' ? '<span></span>' : field(name)
  return `<div class="chrono-reel"><b aria-hidden="true"></b>${centre}<b aria-hidden="true"></b></div>`
}

function drum(name) {
  return `<div class="chrono-drum" data-wheel="${name}">
    ${step(name, 1)}<div class="chrono-aperture">${reel(name)}</div>${step(name, -1)}
  </div>`
}

export function chronometer() {
  const panel = document.createElement('dialog')
  panel.id = 'chronometer'
  panel.setAttribute('aria-labelledby', 'chrono-title')
  panel.innerHTML = `
    <h2 id="chrono-title" tabindex="-1" autofocus>Date &amp; time</h2>
    <form novalidate>
      <div class="chrono-calendar">
        <div class="chrono-controls">
          <div data-wheel="month">
            ${step('month', -1)}
            <div class="chrono-aperture" role="spinbutton" tabindex="0" aria-label="Month"
              aria-valuemin="1" aria-valuemax="12">${reel('month')}</div>
            ${step('month', 1)}
          </div>
          <div data-wheel="year">${step('year', -1)}${field('year')}${step('year', 1)}</div>
        </div>
        <div class="chrono-week" aria-hidden="true">${week.map((d) => `<span>${d}</span>`).join('')}</div>
        <div class="chrono-days" role="group" aria-label="Day"></div>
      </div>
      <div class="chrono-face" role="group" aria-label="24-hour time in UTC">
        <i class="chrono-index"></i>
        <strong>UTC</strong>
        <div class="chrono-clock">${drum('hour')}<i></i>${drum('minute')}</div>
        <small>24 hour</small>
      </div>
      <div class="chrono-actions">
        <output></output>
        <button type="button" data-action="cancel">Cancel</button>
        <button type="submit" data-action="apply">Apply</button>
      </div>
    </form>`
  document.body.append(panel)
  const form = panel.querySelector('form')
  const month = panel.querySelector('[aria-label="Month"]')
  const index = panel.querySelector('.chrono-index')
  const output = panel.querySelector('output')
  const grid = panel.querySelector('.chrono-days')
  const days = Array.from({ length: 42 }, () => {
    const button = document.createElement('button')
    button.type = 'button'
    grid.append(button)
    return button
  })
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let date, selectedDay, apply, cancel

  function drawCalendar() {
    const year = date.getUTCFullYear(),
      m = date.getUTCMonth()
    const cursor = new Date(Date.UTC(year, m, 1))
    const start = 1 - weekday(cursor)
    cursor.setUTCDate(start)
    for (const [i, button] of days.entries()) {
      const current = start + i === date.getUTCDate()
      if (current) selectedDay = button
      if (cursor.getUTCMonth() === m) button.dataset.day = start + i
      else delete button.dataset.day
      button.textContent = cursor.getUTCDate()
      button.setAttribute('aria-label', stamp(cursor))
      button.setAttribute('aria-pressed', current)
      button.tabIndex = current ? 0 : -1
      button.disabled = !inRange(cursor)
      cursor.setUTCDate(cursor.getUTCDate() + 1)
    }
  }

  function turn(name, value, direction) {
    const tape = panel.querySelector(`[data-wheel="${name}"] .chrono-reel`)
    const size = name === 'month' ? 12 : limits[name][1] + 1
    const print = (n) => (name === 'month' ? months[n] : digits(n))
    tape.firstElementChild.textContent = print((value + 1) % size)
    tape.lastElementChild.textContent = print((value + size - 1) % size)
    if (name === 'month') {
      month.setAttribute('aria-valuenow', value + 1)
      month.setAttribute('aria-valuetext', months[value])
      tape.children[1].textContent = months[value]
    }
    for (const animation of tape.getAnimations()) animation.cancel()
    if (direction && !reduced.matches)
      tape.animate([{ transform: `rotateX(${direction * 40}deg)` }, { transform: 'rotateX(0)' }], {
        duration: 215,
        easing: 'cubic-bezier(.16,.76,.32,1.08)',
      })
  }

  function draw(previous, editing) {
    const y = date.getUTCFullYear(),
      m = date.getUTCMonth()
    const hour = date.getUTCHours(),
      minute = date.getUTCMinutes()
    const changed = previous?.getUTCFullYear() !== y || previous?.getUTCMonth() !== m
    if (changed || previous?.getUTCDate() !== date.getUTCDate()) drawCalendar()
    const direction = editing || !previous ? 0 : Math.sign(date - previous)
    if (changed) turn('month', m, previous?.getUTCMonth() !== m ? direction : 0)
    if (hour !== previous?.getUTCHours()) turn('hour', hour, direction)
    if (minute !== previous?.getUTCMinutes()) turn('minute', minute, direction)
    for (const [name, value] of Object.entries({ year: y, hour, minute })) {
      const input = form.elements[name]
      if (input !== editing && !input.hasAttribute('aria-invalid')) input.value = digits(value)
      input.setAttribute('aria-valuenow', value)
    }
    index.style.rotate = (hour * 60 + minute) / 4 + 'deg'
    // At full speed the clock can naturally tick past the last editable
    // year. Show the real reading, but require a valid year before Apply.
    if (!inRange(date)) form.elements.year.setAttribute('aria-invalid', 'true')
    const bad = panel.querySelector('[aria-invalid]')
    output.classList.toggle('invalid', !!bad)
    output.textContent = bad
      ? `Use ${limits[bad.name].map(digits).join(' to ')} for the ${bad.name}.`
      : `${stamp(date)}  ·  ${digits(hour)}:${digits(minute)} UTC`
  }

  // Clamp a short month before setting the day, so 31 January plus one
  // month lands in February, and changing a leap year never skips to March.
  function move(name, amount, editing) {
    const next = new Date(date)
    if (name === 'year' || name === 'month') {
      next.setUTCMonth(date.getUTCMonth() + amount * (name === 'year' ? 12 : 1), 1)
      const end = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0))
      next.setUTCDate(Math.min(date.getUTCDate(), end.getUTCDate()))
    } else if (name === 'day') next.setUTCDate(date.getUTCDate() + amount)
    else next.setUTCMinutes(date.getUTCMinutes() + amount * (name === 'hour' ? 60 : 1))
    if (!inRange(next)) return
    if (!inRange(date)) form.elements.year.removeAttribute('aria-invalid')
    const previous = date
    date = next
    form.elements[name]?.removeAttribute('aria-invalid')
    draw(previous, editing)
  }

  form.oninput = ({ target }) => {
    const name = target.name
    const [min, max] = limits[name]
    const value = Number(target.value)
    if (/^\d+$/.test(target.value) && value >= min && value <= max) {
      move(name, value - Number(target.getAttribute('aria-valuenow')), target)
    } else {
      target.setAttribute('aria-invalid', 'true')
      draw(date, target)
    }
  }
  form.addEventListener('focusin', ({ target }) => {
    if (target.matches('input')) target.select()
  })
  form.addEventListener('focusout', ({ target }) => {
    if (target.matches('input:not([aria-invalid])')) target.value = digits(Number(target.value))
  })
  function finish(save, afterEscape = false) {
    if (!panel.open) return
    const done = save ? apply : cancel
    apply = cancel = null
    panel.close()
    if (save) done(date.getTime())
    else done?.(afterEscape)
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    const bad = panel.querySelector('[aria-invalid]')
    if (bad) bad.focus()
    else finish(true)
  }
  panel.oncancel = (e) => {
    e.preventDefault()
    finish(false)
  }
  panel.onpointerdown = (e) => {
    e.stopPropagation()
    if (e.target.matches('input')) {
      e.preventDefault()
      e.target.focus()
      e.target.select()
    }
  }
  panel.onclick = (e) => {
    e.stopPropagation()
    const button = e.target.closest('button')
    if (!button) return
    const { step, delta, action } = button.dataset
    if (step) move(step, Number(delta))
    if (button.parentNode === grid) {
      move('day', days.indexOf(button) - days.indexOf(selectedDay))
      selectedDay.focus()
    }
    if (action === 'cancel') finish(false)
  }
  // Keep momentum from a trackpad swipe from skipping dozens of notches.
  let lastWheel, lastTick, distance
  panel.onwheel = (e) => {
    e.stopPropagation()
    const wheel = e.target.closest('[data-wheel]')
    if (wheel && e.deltaY && !e.ctrlKey) {
      e.preventDefault()
      if (wheel !== lastWheel || Math.sign(distance) !== Math.sign(e.deltaY)) distance = 0
      distance += e.deltaY * (e.deltaMode ? 30 : 1)
      if (wheel !== lastWheel || e.timeStamp - lastTick >= 140 || Math.abs(distance) >= 85) {
        move(wheel.dataset.wheel, -Math.sign(e.deltaY))
        lastTick = e.timeStamp
        lastWheel = wheel
        distance = 0
      }
    }
  }
  panel.onkeydown = (e) => {
    e.stopPropagation()
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return
    if (e.key === 'Escape') {
      e.preventDefault()
      return finish(false, true)
    }
    const wheel = e.target.closest('[data-wheel]')?.dataset.wheel
    if (wheel) {
      const delta = { ArrowUp: 1, ArrowDown: -1, ArrowRight: 1, ArrowLeft: -1 }[e.key]
      if (!delta || (wheel !== 'month' && ['ArrowLeft', 'ArrowRight'].includes(e.key))) return
      e.preventDefault()
      move(wheel, delta)
    } else if (e.target.dataset.day) {
      const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
      if (delta) move('day', delta)
      else if (e.key === 'PageUp' || e.key === 'PageDown')
        move(e.shiftKey ? 'year' : 'month', e.key === 'PageUp' ? -1 : 1)
      else return
      e.preventDefault()
      selectedDay.focus()
    }
  }
  return {
    open(utcMs, onApply, onCancel) {
      if (panel.open) return
      date = new Date(utcMs)
      date.setUTCSeconds(0, 0)
      apply = onApply
      cancel = onCancel
      lastWheel = null
      for (const input of panel.querySelectorAll('[aria-invalid]'))
        input.removeAttribute('aria-invalid')
      draw()
      panel.showModal()
    },
    get active() {
      return panel.open
    },
    close() {
      finish(false)
    },
  }
}
