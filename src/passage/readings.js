import { wrap } from './route.js'

export const degrees = (value) =>
  value == null
    ? '—'
    : wrap(Math.round(value * 10) / 10)
        .toFixed(1)
        .padStart(5, '0') + '°'
export const marks = (n) => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('en-GB') + ' ℳ'
export const kmh = (value) => Math.round(value * 3.6)
// Keep tenths on the telegraph, even at whole speeds. Round first so
// residual astern motion at the mast reads 0.0 instead of -0.0.
export const airKmh = (value) => (Math.round(value * 36) / 10).toFixed(1)
export const altitudeASL = (metres) => Math.round(metres) + ' m ASL'
// Resolve tenths near the field and roll straight from 99.9 to 100.
export const aglReading = (metres) => (metres < 99.95 ? metres.toFixed(1) : String(Math.round(metres)))
export const distance = (value) =>
  Math.abs(value) < 1000 ? Math.round(value) + ' m' : (value / 1000).toFixed(1) + ' km'
export const clockTime = (ms) => new Date(ms).toISOString().slice(11, 19)
// Don't announce 1× on final while the last part of the automatic
// slowdown still applies, even if a rounded dial would read exactly 1.
export function paceReading({ rate, compression }) {
  const rounded = Number(rate.toFixed(1))
  const value = rounded === 1 && rate > 1 ? '≈1' : rounded
  return value + '×' + (rounded < compression ? ' · max ' + compression + '×' : '')
}
export function duration(seconds) {
  if (!Number.isFinite(seconds)) return '—'
  const hours = Math.floor(seconds / 3600)
  return (
    (hours ? hours + 'h ' : '') +
    (Math.floor(seconds / 60) % 60) +
    'm ' +
    String(Math.floor(seconds % 60)).padStart(2, '0') +
    's'
  )
}
export function side(value, prefix = '') {
  if (Math.abs(value) < 1) return 'On track'
  return prefix + distance(Math.abs(value)) + (value > 0 ? ' right' : ' left')
}
export function print(node, value) {
  if (node.textContent !== String(value)) node.textContent = value
}
