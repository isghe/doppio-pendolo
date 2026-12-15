export const STEP = 1 / 240
export const DEG = Math.PI / 180
export const DEFAULTS = Object.freeze({
  m1: 1, m2: 1, l1: 1, l2: 1, g: 9.81, pivotFriction: 0, jointFriction: 0
})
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

// Il blocco istantaneo conserva la quantità di moto generalizzata del grado
// di libertà rimasto: la seconda asta oppure l'intero pendolo rigido.
export function lockJoint([a, b, u, v], { m1, m2, l1, l2, pivotFriction, jointFriction }) {
  if (pivotFriction === 100 && jointFriction === 100) return [a, b, 0, 0]
  const i1 = (m1 + m2) * l1 ** 2
  const i2 = m2 * l2 ** 2
  const coupling = m2 * l1 * l2 * Math.cos(a - b)
  if (pivotFriction === 100) return [a, b, 0, v + coupling * u / i2]
  const momentum = (i1 + coupling) * u + (i2 + coupling) * v
  const omega = momentum / (i1 + i2 + 2 * coupling)
  return [a, b, omega, omega]
}

// La presa agisce sul centro della massa. Il limite è sul modulo, non sulle componenti.
export function gripForce(state, params, grip) {
  const [a, b, u, v] = state
  const { l1, l2 } = params
  const p = positions(state, params)[grip.index]
  const vx = l1 * u * Math.cos(a) + grip.index * l2 * v * Math.cos(b)
  const vy = -l1 * u * Math.sin(a) - grip.index * l2 * v * Math.sin(b)
  const fx = 200 * (grip.target.x - p.x) - 24 * vx
  const fy = 200 * (grip.target.y - p.y) - 24 * vy
  const scale = 60 / Math.max(60, Math.hypot(fx, fy))
  return { x: fx * scale, y: fy * scale }
}

// Equazioni di Lagrange divise per (m1 + m2) l1 e per m2 l2.
// Risolviamo il sistema per le accelerazioni tangenziali l1 a'' e l2 b''.
function rate(state, params, grip) {
  const [a, b, u, v] = state
  const { m1, m2, l1, l2, g, pivotFriction = 0, jointFriction = 0 } = params
  const mass = m1 + m2
  const r = m2 / mass
  const c = Math.cos(a - b)
  const s = Math.sin(a - b)
  let f = -g * Math.sin(a) - r * l2 * v * v * s
  let q = -g * Math.sin(b) + l1 * u * u * s
  if (grip) {
    const { x, y } = gripForce(state, params, grip)
    f += (x * Math.cos(a) - y * Math.sin(a)) / (m1 + m2)
    if (grip.index === 1) q += (x * Math.cos(b) - y * Math.sin(b)) / m2
  }
  if (pivotFriction || jointFriction) {
    const k1 = 4 * mass * l1 ** 2 * (pivotFriction / 100) ** 2
    const k2 = 4 * m2 * l2 ** 2 * (jointFriction / 100) ** 2
    if (pivotFriction === 100) {
      // Solo la seconda asta può ruotare attorno alla prima massa.
      return [0, v, 0, (q - k2 * v / (m2 * l2)) / l2]
    }
    if (jointFriction === 100) {
      // Le aste formano un corpo rigido, anche se non sono allineate.
      const inertia = mass * l1 ** 2 + m2 * l2 ** 2 + 2 * m2 * l1 * l2 * c
      const alpha = (mass * l1 * f + m2 * l2 * q - k1 * u) / inertia
      return [u, u, alpha, alpha]
    }
    // La cerniera centrale scambia coppie uguali e opposte tra le aste.
    const torque = k2 * (v - u)
    f += (torque - k1 * u) / (mass * l1)
    q -= torque / (m2 * l2)
  }
  const det = 1 - r * c * c
  return [u, v, (f - r * c * q) / (l1 * det), (q - c * f) / (l2 * det)]
}

function offset(state, k, h) {
  return state.map((x, i) => x + h * k[i])
}

export function step(state, params, h = STEP, grip = null, initial = state) {
  const pivotLocked = params.pivotFriction === 100
  const jointLocked = params.jointFriction === 100
  if (pivotLocked && jointLocked) return [initial[0], initial[1], 0, 0]
  // Le derivate ridotte mantengono il vincolo anche negli stadi intermedi.
  if (pivotLocked) state = [initial[0], state[1], 0, state[3]]
  const bend = initial[1] - initial[0]
  if (jointLocked) state = [state[0], state[0] + bend, state[2], state[2]]
  const k1 = rate(state, params, grip)
  const k2 = rate(offset(state, k1, h / 2), params, grip)
  const k3 = rate(offset(state, k2, h / 2), params, grip)
  const k4 = rate(offset(state, k3, h), params, grip)
  const next = state.map((x, i) => x + h * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6)
  if (jointLocked) next[1] = next[0] + bend
  return next
}

export function energy([a, b, u, v], { m1, m2, l1, l2, g }) {
  const kinetic = (m1 + m2) * (l1 * u) ** 2 / 2 + m2 * (l2 * v) ** 2 / 2
    + m2 * l1 * l2 * u * v * Math.cos(a - b)
  return kinetic - g * ((m1 + m2) * l1 * Math.cos(a) + m2 * l2 * Math.cos(b))
}
