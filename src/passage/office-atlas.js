import { CanvasTexture, SRGBColorSpace } from 'three'

// One print with a back wall and a separate transparent foreground per room.
// The counters, green reading lamps, luggage and ceiling shades sit between
// the rear furniture and the glass, so their silhouettes move independently.
let print
export function offices() {
  if (print) return print
  const w = 512,
    h = 384
  const canvas = document.createElement('canvas')
  canvas.width = 3 * w
  canvas.height = 2 * h
  const c = canvas.getContext('2d')
  const box = (x, y, w, h, ink) => {
    c.fillStyle = ink
    c.fillRect(x, y, w, h)
  }
  const disc = (x, y, rx, ry, ink) => {
    c.beginPath()
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    c.fillStyle = ink
    c.fill()
  }
  const glow = (x, y, r, colour) => {
    const fade = c.createRadialGradient(x, y, 1, x, y, r)
    fade.addColorStop(0, colour)
    fade.addColorStop(1, '#ffb85000')
    box(x - r, y - r, 2 * r, 2 * r, fade)
  }
  function board(x, y, w, h, light = '#ae6d42', dark = '#4f281e', vertical = false) {
    const fade = c.createLinearGradient(x, y, x + (vertical ? w : 0), y + (vertical ? 0 : h))
    fade.addColorStop(0, light)
    fade.addColorStop(1, dark)
    box(x, y, w, h, fade)
  }
  // Oak mouldings with a dark return and a thin strip of reflected light.
  function frame(x, y, w, h, gap) {
    box(x - 1, y - 1, w + 2, h + 2, '#311f17')
    board(x, y, w, h)
    box(x, y, w, 1.8, '#dab175')
    board(x + gap, y + gap, w - 2 * gap, h - 2 * gap, '#3f261c', '#a77041')
    box(x + gap, y + h - gap, w - 2 * gap, 1.5, '#c48551')
  }
  const bindings = [
    '#553736',
    '#a37957',
    '#325555',
    '#876543',
    '#783e32',
    '#cfae74',
    '#355851',
    '#54393d',
  ]
  function books(x, y, n) {
    for (let b = 0; b < n; b++) {
      const tall = 23 + Math.sin(7 * x + y) * 4
      const ink = bindings[(b + Math.round(y)) % 8]
      board(x, y - tall, 7, tall, ink, '#251a14', true)
      for (const v of [3, 6, tall - 3]) box(x, y - tall + v, 6, 1, '#d99d57ba')
      x += 7
    }
  }
  function rack(x, y, n) {
    frame(x, y, 116, 41 * n + 20, 5)
    box(x + 9, y + 8, 98, 41 * n + 4, '#291c18')
    for (let j = 0; j < n; j++) {
      const v = y + 45 + j * 41
      board(x + 7, v, 102, 5, '#c0925e', '#6b4228')
      if (j % 3 === 0) books(x + 10, v, 13)
      else
        for (let i = 0; i < 3; i++) {
          const u = x + 10 + 32 * i
          board(u, v - 34, 30, 33, (i + j) % 3 ? '#a77145' : '#844d35', '#583521')
          box(u + 6, v - 29, 18, 8, '#372115')
          box(u + 7, v - 28, 16, 6, '#eed5a6')
          disc(u + 15, v - 11, 6, 3, '#30231c')
          disc(u + 15, v - 12, 5, 1.8, '#e1ac55')
        }
    }
  }
  function chart(x, y) {
    frame(x - 7, y - 7, 290, 172, 4)
    box(x, y, 276, 158, '#decca4')
    for (let j = 1; j < 10; j++) box(x + 27.6 * j, y, 1, 158, '#795d402b')
    for (let j = 1; j < 6; j++) box(x, y + 26.3 * j, 276, 1, '#795d402b')
    // A folded route chart pinned up behind the rank of pigeonholes.
    for (let j = 0; j < 20; j++) {
      const u = x + ((j * 91 + 15) % 256),
        v = y + ((j * 55 + 18) % 134)
      disc(u, v, 8 + (j % 8), 3 + (j % 3), '#7c886450')
    }
    const route = [
      [21, 104],
      [83, 73],
      [137, 84],
      [174, 54],
      [227, 63],
      [255, 22],
    ]
    c.beginPath()
    for (const [u, v] of route) c.lineTo(x + u, y + v)
    c.strokeStyle = '#923c23'
    c.lineWidth = 2
    c.stroke()
    for (const [u, v] of route) {
      disc(x + u, y + v, 4, 4, '#8e3724')
      box(x + u - 7, y + v + 9, 14, 2, '#5f492c')
    }
  }
  function casework(x, y, w, h, light) {
    board(x, y, w, h, light, '#663926')
    for (const v of [x + 5, x + w - 12]) {
      box(v, y, 7, h, '#50352b')
      for (const k of [y + 6, y + h - 6]) box(v - 1, k - 3, 9, 6, '#c3a064')
    }
    box(x, y + 1, w, 2, '#ffdb98')
    box(x + w / 2 - 9, y + 9, 18, 9, '#4e3424')
    box(x + w / 2 - 7, y + 10, 14, 2, '#d7ad5c')
  }
  function banker(x, y) {
    // Brass pedestal, rolled shade with a hot opal underside and pull chain.
    glow(x, y - 38, 62, '#ffc86963')
    disc(x, y, 20, 5, '#392b1d')
    disc(x, y - 2, 16, 4, '#e9b151')
    board(x - 3, y - 59, 6, 55, '#fff2b7', '#6a3616', true)
    disc(x, y - 12, 5, 8, '#d29337')
    for (const v of [-26, 25]) box(x + v, y - 57, 3, 14, '#dc9e37')
    box(x - 26, y - 52, 52, 3, '#f7cf80')
    disc(x, y - 54, 27, 17, '#154037')
    board(x - 27, y - 57, 54, 13, '#5eb171', '#195745')
    disc(x, y - 44, 27, 4, '#fff9c4')
    disc(x - 3, y - 64, 17, 2, '#87d8aa')
    box(x + 17, y - 43, 1, 28, '#ffd899')
    disc(x + 17, y - 15, 2, 3, '#c39347')
  }
  function telephone(x, y) {
    // Moulded case, dial and cradle in the neighbouring clerk's room.
    disc(x, y - 4, 38, 7, '#311f16')
    board(x - 32, y - 17, 64, 14, '#41362b', '#100f0e')
    disc(x, y - 21, 26, 23, '#201e1c')
    disc(x, y - 21, 18, 14, '#887158')
    disc(x, y - 21, 9, 7, '#382b22')
    for (let i = 0; i < 10; i++) {
      const a = 0.56 * i
      disc(x + 14 * Math.cos(a), y - 21 + 10 * Math.sin(a), 2.5, 2, '#241811')
    }
    for (const s of [-1, 1]) {
      disc(x + s * 27, y - 43, 12, 10, '#161919')
      disc(x + s * 28, y - 47, 7, 2, '#69614c')
    }
    board(x - 31, y - 53, 62, 9, '#514e42', '#161919')
    c.strokeStyle = '#171715'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(x - 31, y - 43)
    c.bezierCurveTo(x - 54, y - 39, x - 56, y - 1, x - 28, y - 7)
    c.stroke()
  }
  function desk(x, y, phone) {
    frame(x + 5, y + 9, 336, 150, 8)
    for (let i = 0; i < 3; i++) frame(x + 19 + 107 * i, y + 26, 94, 105, 6)
    box(x, y, 346, 15, '#341d16')
    board(x - 2, y, 350, 7, '#ce8952', '#562919')
    box(x + 4, y + 9, 338, 2, '#da9e5d')
    for (let i = 0; i < 10; i++)
      box(x + 116 + 4 * Math.sin(i), y - 1.6 * i, 57, 1.6, i % 2 ? '#e7d6a5' : '#917958')
    books(x + 243, y, 8)
    if (phone) telephone(x + 61, y)
    else {
      glow(x + 61, y, 55, '#ffc9606b')
      banker(x + 61, y)
    }
    box(x + 196, y - 22, 17, 22, '#1b3934')
    for (const a of [-0.24, 0.04, 0.18]) {
      c.save()
      c.translate(x + 204, y - 21)
      c.rotate(a)
      box(-1, -18, 2, 20, '#aa642f')
      c.restore()
    }
  }
  for (let room = 0; room < 3; room++) {
    for (let layer = 0; layer < 2; layer++) {
      c.save()
      c.translate(room * w, layer * h)
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      if (layer === 0) {
        board(0, 0, w, h, room === 2 ? '#877260' : '#c69759', room === 1 ? '#e8c999' : '#ffe6ad')
        for (let i = 0; i < 9; i++) {
          box(i * 64, 0, 2, h, '#42251b2c')
          frame(i * 64, 258, 64, 126, 6)
        }
        board(0, 251, w, 10)
        board(0, 0, w, 18, '#643e25', '#d29968')
        if (room === 0) {
          chart(179, 67)
          rack(22, 28, 8)
          board(164, 272, 310, 112)
          casework(343, 219, 105, 53, '#754739')
        } else if (room === 1) {
          for (let i = 0; i < 4; i++) rack(18 + i * 120, 36, 8)
        } else {
          for (const y of [125, 243, 361]) {
            for (let i = 0; i < 5; i++)
              casework(
                i * 103,
                y - 74 - (i % 2) * 13,
                95,
                74 + (i % 2) * 13,
                i % 2 ? '#a46b36' : '#d19759',
              )
            board(0, y, w, 13, '#64706a', '#222d2d')
          }
          for (const x of [6, 246, 492]) board(x, 0, 14, h, '#768785', '#263638', true)
        }
        glow(room === 1 ? 150 : 310, 78, 185, '#ffda828a')
        const shadow = c.createRadialGradient(256, 165, 57, 256, 165, 315)
        shadow.addColorStop(0, '#1d0d0500')
        shadow.addColorStop(1, '#1d0d05bb')
        box(0, 0, w, h, shadow)
      } else {
        const px = room === 1 ? 163 : 326,
          py = room === 2 ? 54 : 69
        box(px - 1, 0, 3, py, '#462d1e')
        glow(px, py, 67, '#ffcf6f9c')
        disc(px, py, 26, 10, '#482b21')
        disc(px, py + 5, 28, 5, '#ffe398')
        disc(px, py + 8, 16, 8, '#fff9ca')
        if (room === 2) {
          casework(41, 265, 215, 120, '#ac6b38')
          casework(65, 180, 158, 85, '#d6994c')
          casework(264, 296, 145, 92, '#78503b')
        } else desk(room === 0 ? 94 : 27, room === 0 ? 294 : 274, room === 1)
      }
      c.restore()
    }
  }
  print = new CanvasTexture(canvas)
  print.colorSpace = SRGBColorSpace
  print.name = 'Customs desks and parcel stores'
  print.anisotropy = 4
  return print
}
