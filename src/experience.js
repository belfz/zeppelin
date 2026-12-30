// Choose once at startup. A small window, a pen, or a touchscreen paired with
// a laptop trackpad says very little about the right size download.
export function mobileDevice({ platform, agent, points, coarse, fine, hover, mobile }) {
  // Recent iPadOS advertises a desktop Safari user agent, even with a mouse.
  if (mobile || /Android|iPhone|iPad|iPod/i.test(agent)) return true
  if (platform === 'MacIntel' && points > 1) return true
  // Some browsers expose the pointer media queries but report zero touch
  // points. Prefer the smaller download when coarse input is all we see.
  return coarse && !fine && !hover
}

export function device() {
  const match = (query) => matchMedia(query).matches
  return mobileDevice({
    platform: navigator.platform,
    agent: navigator.userAgent,
    points: navigator.maxTouchPoints,
    coarse: match('(pointer: coarse)'),
    fine: match('(any-pointer: fine)'),
    hover: match('(any-hover: hover)'),
    mobile: navigator.userAgentData?.mobile,
  })
}

const key = 'aurelia.experience'
export function preference(store = () => sessionStorage) {
  return {
    read() {
      try {
        return store().getItem(key)
      } catch {
        return null
      }
    },
    write(choice) {
      try {
        store().setItem(key, choice)
      } catch {
        // Honour the explicit choice on this page even without storage.
      }
    },
  }
}

export function selectExperience({ requested, saved, mobile, released }) {
  if (requested === 'choose') return 'choose'
  if (requested === 'viewer') return 'viewer'
  if (requested === 'desktop') return mobile && saved !== 'desktop' ? 'confirm' : 'desktop'
  if (saved === 'viewer' || saved === 'desktop') return saved
  return released && mobile ? 'viewer' : 'desktop'
}
