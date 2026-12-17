import { useEffect, useRef } from 'react'

// A deterministic pixel landscape drawn at its native sprite resolution.
function paint(canvas) {
  const c = canvas.getContext('2d'),
    W = 480,
    H = 100
  let seed = 230
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function box(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(h))
  }
  const sky = c.createLinearGradient(0, 0, 0, 80)
  ;['#292256', '#6344ac', '#af68ce', '#f493aa', '#ffa078'].forEach((col, i) =>
    sky.addColorStop(i / 4, col),
  )
  box(0, 0, W, H, sky)
  for (let i = 0; i < 200; i++) {
    const x = rand() * W,
      y = rand() * 50
    box(x, y, 1, 1, 'rgba(255,236,255,' + rand() + ')')
    if (i % 23 === 0) {
      box(x - 1, y, 3, 1, '#f1ceff')
      box(x, y - 1, 1, 3, '#f1ceff')
    }
  }
  for (let i = 0; i < 26; i++) {
    let x = rand() * 480,
      y = 29 + rand() * 29
    for (let k = 0; k < 9; k++) {
      box(
        x + rand() * 21,
        y + rand() * 4,
        rand() * 27,
        1 + rand() * 1.3,
        y > 41 ? '#ffb8ac77' : '#db98e866',
      )
    }
  }
  const glow = c.createRadialGradient(349, 42, 5, 349, 42, 60)
  glow.addColorStop(0, '#ffbc82bb')
  glow.addColorStop(1, '#ff966000')
  box(250, 0, 200, 100, glow)
  for (let i = -16; i <= 16; i++) {
    const w = Math.round(Math.sqrt(264 - i * i))
    if (![6, 10, 13].includes(i)) box(349 - w, 43 + i, 2 * w, 1, i < 0 ? '#fff2bc' : '#ffdf9b')
  }
  for (let i = 0; i < 4; i++) box(305 + rand() * 65, 37 + rand() * 18, rand() * 27, 1, '#ffdbacaa')
  function pine(x, y, h, col) {
    box(x, y - h, 1, h, col)
    for (let j = 2; j < h * 0.9; j++) {
      const w = Math.floor(j * 0.145 * (rand() * 0.6 + 0.7) + (j % 5) * 0.36)
      box(x - w, y - h + j, w * 2 + 1, 1, col)
    }
  }
  function ridge(points, col, light, trees = 0) {
    let noise = 0
    for (let j = 0; j < points.length - 1; j++) {
      const [a, b] = points[j],
        [d, e] = points[j + 1]
      for (let x = a; x < d; x++) {
        noise = noise * 0.73 + rand() * 2 - 1
        const y = Math.round(b + ((e - b) * (x - a)) / (d - a) + noise)
        box(x, y, 1, H - y, col)
        if (light && e < b)
          box(x, y, 1, Math.min((d - x) * 0.7, rand() * 3 + 3 + Math.sin(x / 3) * 3), light)
        if (trees && rand() < 0.35) pine(x, y + 2, Math.round((0.3 + rand() * 0.9) * trees), col)
      }
    }
  }
  ridge(
    [
      [0, 80],
      [220, 46],
      [247, 59],
      [270, 38],
      [291, 52],
      [311, 42],
      [338, 62],
      [352, 57],
      [359, 60],
      [389, 37],
      [405, 51],
      [429, 32],
      [460, 59],
      [480, 52],
    ],
    '#9656ac',
    '#de86bd',
  )
  ridge(
    [
      [0, 60],
      [220, 44],
      [249, 60],
      [282, 45],
      [315, 64],
      [323, 60],
      [343, 71],
      [361, 62],
      [375, 65],
      [413, 43],
      [442, 53],
      [480, 29],
    ],
    '#653c93',
    '#ac65af',
  )
  ridge(
    [
      [0, 40],
      [225, 49],
      [275, 70],
      [294, 64],
      [339, 82],
      [390, 69],
      [407, 57],
      [427, 63],
      [480, 48],
    ],
    '#452d78',
    null,
    6,
  )
  ridge(
    [
      [0, 60],
      [245, 54],
      [271, 71],
      [293, 76],
      [341, 97],
      [384, 78],
      [425, 74],
      [480, 40],
    ],
    '#2b2059',
    null,
    11,
  )
  ridge(
    [
      [0, 42],
      [224, 64],
      [275, 83],
      [305, 89],
      [325, 100],
      [480, 100],
    ],
    '#1e1940',
    null,
    18,
  )
  const ink = '#110f27'
  ridge(
    [
      [302, 110],
      [362, 96],
      [379, 83],
      [392, 78],
      [412, 80],
      [448, 74],
      [480, 64],
    ],
    ink,
    null,
    0,
  )
  for (let i = 0; i < 140; i++) {
    const x = rand() * 88 + 388
    box(x, 80 - (x - 388) * 0.12 + rand() * 10, rand() * 5, 1, rand() < 0.5 ? '#271946' : '#352151')
  }
  for (const [x, y, h] of [
    [439, 78, 29],
    [454, 77, 51],
    [472, 72, 64],
    [481, 75, 53],
    [429, 80, 19],
    [266, 91, 34],
    [283, 93, 22],
    [361, 101, 15],
  ])
    pine(x, y, h, ink)
  for (let x = 373; x < 444; x++) box(x, 83 - (x - 373) * 0.15 - rand() * 2, 1, 2 + rand() * 5, ink)
  // Hiker with a violet pack and a scarf in the wind.
  const sprite = [
    '      bbbbbb     ',
    '     bppppppb    ',
    '    bplpppvvb    ',
    '    blpvvvvvvb   ',
    '    bybbbbvvvb   ',
    '    byobbbvvvb   ',
    '    bobbbbvvb    ',
    '     brrrrrb  rr ',
    '     brrrroorr  r',
    '    bbvvvvbrr    ',
    '   blbvbbbbb r   ',
    '   bpbblpppb     ',
    '   bvbblvvvb     ',
    '   bvbblpppb     ',
    '   bobvvvvvb     ',
    '    bbbbbbb      ',
    '    bbv bbvb     ',
    '    bbb  bbb     ',
    '   bbbb  bbbb    ',
  ]
  const colors = {
    b: ink,
    p: '#8b56e4',
    l: '#d199ff',
    v: '#412675',
    r: '#ff846b',
    o: '#d55257',
    y: '#ffce95',
  }
  sprite.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (colors[ch]) box(393 + x, 61 + y, 1, 1, colors[ch])
    }),
  )
}
export default function Landscape() {
  const ref = useRef(null)
  useEffect(() => paint(ref.current), [])
  return <canvas aria-hidden="true" ref={ref} width={480} height={100} />
}
