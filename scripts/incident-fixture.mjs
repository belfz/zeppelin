// All locations on the shipping Alpine chart. The first three are also
// used in the camera review and the portable save-file playtest.
export const hazards = {
  ground: { s: -825, t: -545, altitude: 477, heading: 122, airspeed: 28, descend: true },
  water: { s: -4200, t: 7700, altitude: 465, heading: 114, airspeed: 34, descend: true },
  ridge: { s: 151000, t: 1825, altitude: 2050, heading: 212, airspeed: 30 },
  drift: { s: 151000, t: 1750, altitude: 2000, heading: 122, airspeed: 0 },
}

export function hazard({ r, h, rate = 1 }) {
  const { s, t, altitude, heading, airspeed } = h
  Object.assign(r.ship, {
    s,
    t,
    altitude,
    heading,
    airspeed,
    setHeading: heading,
    setAltitude: altitude,
    order: airspeed,
    rpm: airspeed / 34,
    turn: 0,
    climb: 0,
    pitch: 0,
    roll: 0,
    holdHeading: true,
    holdAltitude: true,
  })
  r.helm = airspeed !== 0
  r.weather = airspeed ? 'calm' : 'crosswind'
  r.setCompression(rate === 20)
}
