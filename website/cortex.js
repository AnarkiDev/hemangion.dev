// The paths are a sampling mask. Only neurons and actual edges are rendered.
// Lateral view, with the cerebellum and stem below the cortex.
const silhouette = `M78 329
C55 293 76 251 98 234 Q90 195 144 174 Q151 136 208 126
Q228 88 289 83 C315 48 350 57 372 52 Q418 16 482 39
Q550 14 591 42 Q643 32 684 67 Q748 63 782 116
Q842 123 859 179 C917 210 896 238 922 274
Q962 320 936 364 Q953 434 897 457 Q848 491 782 455
Q740 450 691 464 Q613 485 575 507 Q505 547 447 527
Q375 556 323 519 Q275 513 280 444 Q241 412 196 431
Q138 450 114 405 Q69 397 78 329 Z
M642 501 Q683 474 748 478 C778 456 835 482 848 510
Q884 543 844 578 C820 626 750 613 720 588
Q671 607 636 572 Q614 541 642 501 Z
M511 529 Q549 530 626 490 C576 538 623 590 644 651
Q646 674 611 667 C576 610 547 616 533 578 Q506 568 511 529 Z`

const folds = `M281 450 C290 390 381 395 436 337 S550 351 618 276 Q647 250 702 264
M407 363 C361 342 302 376 256 327 Q235 307 182 335
M359 353 C378 339 349 304 309 291 Q279 278 298 238
M96 247 Q153 206 178 252 C205 287 245 243 257 209 S368 193 376 260 Q383 284 422 298
M189 411 Q145 389 158 356 Q159 337 126 316
M210 125 C197 181 264 155 284 139 S335 144 351 104
M477 34 Q429 83 451 133 C490 181 423 176 435 244
M375 142 Q410 144 397 92
M591 43 Q542 69 554 110 C579 187 490 170 516 223 Q538 267 498 289
M661 88 Q597 127 632 171 C645 213 556 201 571 252
M781 117 Q758 168 707 150 C668 132 661 199 706 208 Q768 216 766 276
M880 276 Q856 217 785 206
M933 355 Q896 314 842 337 C813 348 808 295 839 280
M846 466 C851 380 769 421 753 358 Q743 315 698 331
M709 457 C705 397 668 415 639 369 Q621 339 659 307
M319 475 C343 409 423 453 480 393 Q521 359 573 370
M438 532 C400 464 497 477 522 437 Q560 390 620 422
M663 548 Q744 569 769 513 Q780 489 822 504`

function mask() {
  const canvas = document.createElement('canvas')
  canvas.width = 1000
  canvas.height = 700
  const c = canvas.getContext('2d', { willReadFrequently: true })
  c.fill(new Path2D(silhouette))
  c.globalCompositeOperation = 'destination-out'
  c.lineCap = 'round'
  c.lineWidth = 21
  c.stroke(new Path2D(folds))
  const pixels = c.getImageData(0, 0, canvas.width, canvas.height).data
  return (x, y) =>
    x >= 0 &&
    x < 1000 &&
    y >= 0 &&
    y < 700 &&
    pixels[4 * (Math.floor(y) * canvas.width + Math.floor(x)) + 3] > 128
}

export function cortex() {
  // Seeded placement keeps the exact same network on resize and reset.
  let seed = 1697
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const inside = mask()
  const nodes = [],
    edges = [],
    cells = new Map(),
    links = new Set()
  const cell = (x, y) => Math.floor(x / 32) + 128 * Math.floor(y / 32)
  function nearby(x, y, radius) {
    const key = cell(x, y)
    const result = []
    for (let j = -radius; j <= radius; j++)
      for (let i = -radius; i <= radius; i++) {
        const bucket = cells.get(key + j * 128 + i)
        if (bucket) result.push(...bucket)
      }
    return result
  }
  function add(x, y, r, layer) {
    const index = nodes.length
    const n = { id: String(index), index, position: { x, y }, width: 1, height: 1, r, layer }
    nodes.push(n)
    const key = cell(x, y)
    if (!cells.has(key)) cells.set(key, [])
    cells.get(key).push(n)
    return n
  }
  function link(a, b, tone, bend = 0) {
    const key = Math.min(a.index, b.index) * 4096 + Math.max(a.index, b.index)
    if (a === b || links.has(key)) return
    links.add(key)
    edges.push({ id: String(edges.length), source: a.id, target: b.id, a, b, tone, bend })
  }
  const distance = (n, x, y) => (n.position.x - x) ** 2 + (n.position.y - y) ** 2
  // Local links form the fine capillary mesh. Joining each new point to an
  // older point also guarantees a single connected graph across the folds.
  function join(n, neighbours, count) {
    const { x, y } = n.position
    neighbours.sort((a, b) => distance(a, x, y) - distance(b, x, y))
    for (const other of neighbours.slice(0, count)) {
      const d = distance(other, x, y)
      const outside = n.layer < 0
      const bridge = d > 1500 || !inside((x + other.position.x) / 2, (y + other.position.y) / 2)
      const tone = outside ? 4 : bridge ? 0 : n.layer && other.layer ? 3 : rand() < 0.48 ? 2 : 1
      link(n, other, tone, outside || bridge ? rand() * 0.62 - 0.31 : 0)
    }
  }
  for (let tries = 0; nodes.length < 3920 && tries < 100000; tries++) {
    const x = 70 + rand() * 880,
      y = 20 + rand() * 660
    if (!inside(x, y)) continue
    const close = nearby(x, y, 1)
    if (close.some((n) => distance(n, x, y) < 32)) continue
    const rim = !inside(x - 6, y) || !inside(x + 6, y) || !inside(x, y - 6) || !inside(x, y + 6)
    const hub = rand() < 0.016
    const r = hub ? 3.1 + rand() * 2.4 : rim ? 1.65 + rand() * 1.38 : 0.56 + rand() * 1.32
    const older = close.length ? close : nodes.slice()
    const n = add(x, y, r, hub ? 2 : Number(rim))
    join(n, older, 3)
  }
  // Arcuate fascicles cross several local neighbourhoods at once.
  const hubs = nodes.filter((n) => n.layer === 2)
  for (const a of hubs) {
    const { x, y } = a.position
    const near = nearby(x, y, 3)
    for (let i = 0; i < 11; i++) link(a, near[Math.floor(rand() * near.length)], 1, rand() * 0.54 - 0.27)
    for (let i = 0; i < 3; i++) {
      const b = hubs[Math.floor(rand() * hubs.length)]
      if (distance(b, x, y) < 180000) link(a, b, 0, (b.position.x > x ? 1 : -1) * (0.18 + rand() * 0.38))
    }
  }
  // Thin peripheral axons extend past the cortex into the wide viewport.
  // Limit rejection sampling even if a browser cannot supply the mask pixels.
  if (!hubs.length) throw Error('Could not sample the brain silhouette')
  for (let tries = 0; nodes.length < 4096 && tries < 10000; tries++) {
    const side = rand() < 0.5 ? 1 : -1
    const angle = rand() * 2.32 - 1.16
    const x = 500 + side * (560 + rand() * 530) * Math.cos(angle)
    const y = 335 + (330 + rand() * 115) * Math.sin(angle)
    if (inside(x, y) || y < 25 || y > 660 || (x > 260 && x < 760 && y > 390)) continue
    const close = nearby(x, y, 5)
    if (close.some((n) => distance(n, x, y) < 440)) continue
    const older = close.length ? close : nodes.slice()
    const n = add(x, y, rand() < 0.2 ? 3.8 : 1.15 + rand() * 1.55, -1)
    n.rest = n.position
    join(n, older, 2)
    if (rand() < 0.4) {
      const target = hubs[Math.floor(rand() * hubs.length)]
      link(n, target, 0, rand() * 0.45 - 0.225)
    }
  }
  if (nodes.length !== 4096) throw Error('Incomplete network')
  return { nodes, edges, hubs }
}
