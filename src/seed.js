// A voyage carries one random seed. Sample a channel by sequence number,
// so loading a save or visiting a menu cannot reroll the next event.
export function sample(seed, sequence, channel) {
  let v = seed ^ Math.imul(sequence, 0x9e3779b1) ^ Math.imul(channel, 0x6d2b79f5)
  v = Math.imul(v ^ (v >>> 16), 0x7feb352d)
  v = Math.imul(v ^ (v >>> 15), 0x846ca68b)
  return ((v ^ (v >>> 16)) >>> 0) / 0x100000000
}
