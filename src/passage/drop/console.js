import { feeStatus, paymentNote } from './return.js'
import { ports } from '../route.js'
import { timeLeft } from './plot.js'
import { print } from '../readings.js'
import { units } from '../hoist-desk.js'
import { riskSeconds, latestDrop, earned, age, feeFor, remaining } from './release.js'
import { infringement } from './station.js'

export function craneBrief(ui, h, detail, keys) {
  const { desk, $, button } = ui
  const { run: r, pose, stage, attached, moving, bay } = h
  const item = h.item || h.pickup
  const choice = item && r.job.manifest.indexOf(item.id) + 1
  const last = latestDrop(r)
  const staged = stage === 'staged'
  const result = last?.drop.failure
  const count = remaining(r).length
  const paid = r.delivery.paidAt != null
  if (paid) paymentNote($('#drop-account'), r)
  const goal = h.goal
  const blocked = !attached && !!goal.error
  const through = h.throughNotice
  const outlook = ui.board.update(r)
  ui.track(h, goal)
  ui.place(h, null, null, goal)
  const task = r.job.route ? r.job.site.name + ' · ' + count + ' to drop' : count + ' aboard'
  print($('.cargo-title small'), 'S04 · ' + task + (item ? ' · ' + earned(r) + ' ℳ' : ''))
  print($('.cargo-title strong'), item ? 'Case ' + choice + ' · ' + units(item.mass) : r.job.title)
  print($('.cargo-title span'), item ? item.id + ' · ' + feeFor(r.job, item.id) + ' ℳ' : feeStatus(r))
  print(
    $('.weight span'),
    blocked
      ? '│ Current trim'
      : item && (h.atHatch || !attached)
        ? '│ Now  ◆ After release'
        : '│ Now  ◆ Projected',
  )
  button('suggest').hidden = true
  button('close').disabled = h.leaving || h.pending
  print(button('close').firstChild, attached ? 'Return & exit' : 'Leave')
  button('bridge').hidden = attached || moving
  button('rotate').hidden = stage !== 'raised' && !staged
  button('rotate').disabled = !!h.turning || h.pending
  print(button('rotate').firstChild, staged ? '↑ Raise' : '↻ Turn')
  const operate = button('operate')
  operate.hidden = moving || !count
  operate.disabled = h.pending || h.turning > 0 || !item || !!goal.error
  operate.classList.toggle('release', staged)
  print(operate.firstChild, staged ? 'Release' : attached ? (h.atHatch ? 'Stage' : 'Lower') : 'Lift')
  let title, hint
  if (paid) {
    title = 'H · Return to helm'
    hint = ports[r.to].name + ' plotted · V cruise · C steer'
  } else if (h.leaving) {
    title = pose.label || 'Securing S04'
    hint = 'Returning the case and closing the doors.'
  } else if (through) {
    title = through
    hint = 'Only parachute cases go to ' + r.job.site.name + '.'
  } else if (blocked && !moving) {
    title = goal.error
    hint =
      count > 1
        ? 'Lift another case or press Esc to leave S04'
        : 'Press Esc to leave S04 and check the crate'
  } else if (last?.location === 'falling') {
    title =
      'Case ' + last.id.split('-').at(-1) + ' · ' + timeLeft(riskSeconds - age(r, last)) + ' s to clear'
    hint = result ? 'Lost · ' + infringement(result) : 'Opening canopy · Both limits still count'
  } else if (moving) {
    title = pose.label || 'Waiting for clearance'
    hint =
      stage === 'staging'
        ? 'The safety catch stays locked until you press E again.'
        : 'S04 · ' + r.station.status
  } else if (staged) {
    title = goal.error || 'Press E to release case ' + choice
    hint = goal.error
      ? outlook.fix.error
        ? 'H to stow and steer back · R to raise'
        : 'Wait for station or R to raise the case.'
      : 'Est. rise +' + (outlook.lift?.rise ?? 0).toFixed(1) + ' m · R to raise'
  } else if (attached) {
    title = h.atHatch
      ? goal.error || 'E · Lower through S04'
      : 'Carry to S04' + (keys ? ' · ' + keys : '')
    hint = h.atHatch
      ? 'Release requires a separate press.'
      : bay && !goal.error
        ? 'E to stow in ' + bay + ' instead.'
        : 'WASD to move · R to turn lengthwise'
  } else {
    title = item ? 'E · Lift case ' + choice + ' from ' + bay : 'WASD · Move to a marked case'
    hint = outlook.fix.error
      ? 'H to reposition · Fees already earned are safe'
      : (h.door < 1 ? 'S04 opening · ' : 'S04 open · ') + outlook.fix.status
    if (last && (age(r, last) < riskSeconds + 7 || !count)) {
      hint =
        last.id +
        ' · ' +
        (result ? '0 ℳ · ' + infringement(result) : 'Delivered · +' + feeFor(r.job, last.id) + ' ℳ') +
        ' · ' +
        earned(r) +
        ' ℳ total'
    }
  }
  print($('[role=status] strong'), title)
  print($('[role=status] span'), paid || blocked ? hint : detail || hint)
  desk.classList.toggle('obstructed', !!detail || ((staged || !attached) && !!goal.error))
  return goal
}
