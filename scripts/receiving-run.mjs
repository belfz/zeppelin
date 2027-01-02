import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { advance } from './dispatch-fixture.mjs'
import { restore } from './drop-fixture.mjs'

// Real short finals, including the field payments and passenger times.
// The winch and handoff run normally without replaying the long crossings.
export function shortFinal(key = 'post') {
  const approach =
    {
      express: 'express/saves/express/line',
      drums: 'express/saves/express/last-line',
    }[key] ?? 'passage/receiving/' + key
  return restore(readFileSync('docs/' + approach + '.json', 'utf8'))
}

export function secured(key) {
  const r = shortFinal(key)
  assert.equal(r.order('line'), '')
  advance(r, 21)
  assert.equal(r.phase, 'secured')
  r.helm = false
  return r
}
