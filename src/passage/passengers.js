import { aboardAt } from './itinerary.js'
import { passengerFare } from './timetable.js'

// A party's original departure is immutable even while later loads
// change at a mast. The log already owns that time, including on reload.
function embarked(job, group) {
  return group.from === job.at ? job.departed : job.calls.find((call) => call.at === group.from).departed
}

export function passengerGroups(job) {
  if (!job?.route) return []
  return aboardAt(job.route.passengers, job.at)
    .filter((group) => job.captured == null || group.to !== job.end)
    .map((group) => ({ ...group, departed: embarked(job, group) }))
}

export function passengerCount(job) {
  return passengerGroups(job).reduce((n, group) => n + group.count, 0)
}

export function ticketsAtMast(job) {
  if (!job?.route || job.captured == null) return []
  return job.route.passengers
    .filter((group) => group.to === job.end)
    .map((group) => {
      const { from, to, count, minutes: bookedMinutes } = group
      const departed = embarked(job, group)
      return {
        from,
        to,
        count,
        bookedMinutes,
        departed,
        ...passengerFare({ ...group, departed }, job.captured),
      }
    })
}

export const ticketTotal = (fares) => fares.reduce((n, fare) => n + fare.net, 0)
