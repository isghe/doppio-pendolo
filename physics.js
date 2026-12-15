export const STEP = 1 / 240
export const DEG = Math.PI / 180
export const DEFAULTS = Object.freeze({ m1: 1, m2: 1, l1: 1, l2: 1, g: 9.81 })
export const START = Object.freeze([120 * DEG, -10 * DEG])

// Angoli assoluti dalla verticale discendente. Sullo schermo y cresce verso il basso.
export function positions([a, b], { l1, l2 }) {
  const x = l1 * Math.sin(a)
  const y = l1 * Math.cos(a)
  return [{ x, y }, { x: x + l2 * Math.sin(b), y: y + l2 * Math.cos(b) }]
}

export function project(angles, index, center, point) {
  const dx = point.x - center.x
  const dy = point.y - center.y
  const result = angles.slice(0, 2)
  if (Math.hypot(dx, dy) > 1e-8) result[index] = Math.atan2(dx, dy)
  return result
}

// Equazioni di Lagrange divise per (m1 + m2) l1 e per m2 l2.
// Risolviamo il sistema per le accelerazioni tangenziali l1 a'' e l2 b''.
function rate([a, b, u, v], { m1, m2, l1, l2, g }) {
  const r = m2 / (m1 + m2)
  const c = Math.cos(a - b)
  const s = Math.sin(a - b)
  const f = -g * Math.sin(a) - r * l2 * v * v * s
  const q = -g * Math.sin(b) + l1 * u * u * s
  const det = 1 - r * c * c
  return [u, v, (f - r * c * q) / (l1 * det), (q - c * f) / (l2 * det)]
}

function offset(state, k, h) {
  return state.map((x, i) => x + h * k[i])
}

export function step(state, params, h = STEP) {
  const k1 = rate(state, params)
  const k2 = rate(offset(state, k1, h / 2), params)
  const k3 = rate(offset(state, k2, h / 2), params)
  const k4 = rate(offset(state, k3, h), params)
  return state.map((x, i) => x + h * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6)
}

export function energy([a, b, u, v], { m1, m2, l1, l2, g }) {
  const kinetic = (m1 + m2) * (l1 * u) ** 2 / 2 + m2 * (l2 * v) ** 2 / 2
    + m2 * l1 * l2 * u * v * Math.cos(a - b)
  return kinetic - g * ((m1 + m2) * l1 * Math.cos(a) + m2 * l2 * Math.cos(b))
}
