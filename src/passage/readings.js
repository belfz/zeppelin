import { wrap } from './route.js'

export const degrees = (value) =>
  value == null
    ? '—'
    : wrap(Math.round(value * 10) / 10)
        .toFixed(1)
        .padStart(5, '0') + '°'
export const kmh = (value) => Math.round(value * 3.6)
export const distance = (value) =>
  Math.abs(value) < 1000 ? Math.round(value) + ' m' : (value / 1000).toFixed(1) + ' km'
export const clockTime = (ms) => new Date(ms).toISOString().slice(11, 19)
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
export function side(value) {
  return Math.abs(value) < 1 ? 'On track' : distance(Math.abs(value)) + (value > 0 ? ' right' : ' left')
}
export function print(node, value) {
  if (node.textContent !== String(value)) node.textContent = value
}
