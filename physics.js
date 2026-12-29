export const STEP = 1 / 240
export const DEG = Math.PI / 180
export const DEFAULTS = Object.freeze({
  m1: 1, m2: 1, l1: 1, l2: 1, g: 9.81, pivotFriction: 0, jointFriction: 0,
  pivotDryFriction: 0, jointDryFriction: 0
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

export function pivotLocked(params) {
  return params.pivotFriction === 100 || params.pivotDryFriction === 100
}

export function jointLocked(params) {
  return params.jointFriction === 100 || params.jointDryFriction === 100
}

// Il blocco istantaneo conserva la quantità di moto generalizzata del grado
// di libertà rimasto: la seconda asta oppure l'intero pendolo rigido.
export function lockJoint(state, params) {
  return projectVelocity(state, params, pivotLocked(params), jointLocked(params))
}

function projectVelocity([a, b, u, v], { m1, m2, l1, l2 }, pivot, joint) {
  if (pivot && joint) return [a, b, 0, 0]
  const i1 = (m1 + m2) * l1 ** 2
  const i2 = m2 * l2 ** 2
  const coupling = m2 * l1 * l2 * Math.cos(a - b)
  if (pivot) return [a, b, 0, v + coupling * u / i2]
  const momentum = (i1 + coupling) * u + (i2 + coupling) * v
  const omega = momentum / (i1 + i2 + 2 * coupling)
  return [a, b, omega, omega]
}

const GRIP_DAMPING = 24 // N·s/m

// La presa agisce sul centro della massa. Il limite è sul modulo, non sulle componenti.
export function gripForce(state, params, grip) {
  const [a, b, u, v] = state
  const { l1, l2 } = params
  const p = positions(state, params)[grip.index]
  const vx = l1 * u * Math.cos(a) + grip.index * l2 * v * Math.cos(b)
  const vy = -l1 * u * Math.sin(a) - grip.index * l2 * v * Math.sin(b)
  const fx = 200 * (grip.target.x - p.x) - GRIP_DAMPING * vx
  const fy = 200 * (grip.target.y - p.y) - GRIP_DAMPING * vy
  const scale = 60 / Math.max(60, Math.hypot(fx, fy))
  return { x: fx * scale, y: fy * scale }
}

// Equazioni di Lagrange prima degli attriti, divise per (m1 + m2) l1 e per m2 l2.
function loads(state, params, grip) {
  const [a, b, u, v] = state
  const { m1, m2, l1, l2, g } = params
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
  return { f, q, c, r, mass }
}

function viscousCoefficient(inertia, percent, locked) {
  // Al 100% agisce il vincolo esatto. La formula vale solo sul giunto mobile.
  if (locked) return 0
  const p = percent / 100
  return 4 * inertia * p ** 2 / (1 - p)
}

function viscosity(params) {
  const { m1, m2, l1, l2, pivotFriction = 0, jointFriction = 0 } = params
  const fixedPivot = pivotLocked(params)
  const fixedJoint = jointLocked(params)
  const k1 = viscousCoefficient((m1 + m2) * l1 ** 2, pivotFriction, fixedPivot)
  const k2 = viscousCoefficient(m2 * l2 ** 2, jointFriction, fixedJoint)
  return { fixedPivot, fixedJoint, k1, k2 }
}

function subdivisions(state, { m1, m2, l1, l2 }, { fixedPivot, k1, k2 }, h, grip) {
  if (!k1 && !k2) return 1
  const i2 = m2 * l2 ** 2
  const drag = grip ? GRIP_DAMPING / Math.min(m1, m2) : 0
  // Con il perno bloccato resta solo il pendolo semplice.
  let bound = k2 / i2
  if (!fixedPivot) {
    // La traccia di M⁻¹D è massima ad aste allineate. Se basta un
    // passo anche in questa posa, non occorre calcolare il coseno.
    const inertia = m1 * l1 ** 2
    const aligned = inertia + m2 * (l1 + l2) ** 2
    const worst = (k1 + k2 * aligned / i2) / inertia
    if (Math.abs(h) * (worst + drag) <= 1) return 1
    const i1 = (m1 + m2) * l1 ** 2
    const coupling = m2 * l1 * l2 * Math.cos(state[0] - state[1])
    const local = (i2 * k1 + (i1 + i2 + 2 * coupling) * k2) / (i1 * i2 - coupling ** 2)
    // Il margine empirico sulla traccia iniziale preserva la precisione
    // nelle partenze veloci senza superare il costo della posa peggiore.
    bound = Math.min(worst, 2.5 * local)
  }
  return Math.max(1, Math.ceil(Math.abs(h) * (bound + drag)))
}

// Risolviamo il sistema per le accelerazioni tangenziali l1 a'' e l2 b''.
function rate(state, params, grip, { fixedPivot, fixedJoint, k1, k2 }) {
  const [, , u, v] = state
  const { m2, l1, l2 } = params
  let { f, q, c, r, mass } = loads(state, params, grip)
  if (k1 || k2 || fixedPivot || fixedJoint) {
    if (fixedPivot) {
      // Solo la seconda asta può ruotare attorno alla prima massa.
      return [0, v, 0, (q - k2 * v / (m2 * l2)) / l2]
    }
    if (fixedJoint) {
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

const TORQUE_EPS = 1e-12 // N·m
const DYNAMIC_RATIO = 0.8
const MIN_DRY_FORCE = 9 // N, riferimento minimo anche con gravità debole

function dryLimit(moment, percent, locked) {
  if (locked) return Infinity
  const s = percent / 100
  return 0.10 * s ** 2 / (1 - s) * moment
}

function dryModel(params, { fixedPivot, fixedJoint, k1, k2 }) {
  const { m1, m2, l1, l2, g, pivotDryFriction = 0, jointDryFriction = 0 } = params
  if ((fixedPivot || !pivotDryFriction) && (fixedJoint || !jointDryFriction)) return null
  const i1 = (m1 + m2) * l1 ** 2
  const i2 = m2 * l2 ** 2
  const limits = [
    dryLimit(Math.max(g * ((m1 + m2) * l1 + m2 * l2), MIN_DRY_FORCE * (l1 + l2)), pivotDryFriction, fixedPivot),
    dryLimit(Math.max(g * m2 * l2, MIN_DRY_FORCE * l2), jointDryFriction, fixedJoint)
  ]
  return { params, limits, i1, i2, k1, k2 }
}

// Nelle coordinate dei giunti (a, b − a) ogni coppia agisce su una sola
// equazione. La matrice d'inerzia simmetrica ha righe [A, B] e [B, i2].
function jointSystem(state, model, grip) {
  const { params, i1, i2, k1, k2 } = model
  const { m2, l1, l2 } = params
  const { f, q, c, mass } = loads(state, params, grip)
  const [, , u, v] = state
  const coupling = m2 * l1 * l2 * c
  const A = i1 + i2 + 2 * coupling
  const B = i2 + coupling
  const t1 = mass * l1 * f + m2 * l2 * q - k1 * u
  const t2 = m2 * l2 * q - k2 * (v - u)
  return { A, B, i2, t1, t2 }
}

// Verso nullo per un vincolo, ±1 per lo scorrimento, null per un giunto libero.
function solve({ A, B, i2, t1, t2 }, limits, [d1, d2]) {
  if (d1) t1 -= d1 * DYNAMIC_RATIO * limits[0]
  if (d2) t2 -= d2 * DYNAMIC_RATIO * limits[1]
  let x = 0, y = 0
  if (d1 === 0) {
    if (d2 !== 0) y = t2 / i2
  } else if (d2 === 0) {
    x = t1 / A
  } else {
    const det = A * i2 - B * B
    x = (i2 * t1 - B * t2) / det
    y = (A * t2 - B * t1) / det
  }
  return {
    acceleration: [x, y],
    reaction: [d1 === 0 ? B * y - t1 : 0, d2 === 0 ? B * x - t2 : 0]
  }
}

function directions(limit, speed) {
  if (!limit) return [null]
  if (limit === Infinity) return [0]
  return speed === 0 ? [0, 1, -1] : [Math.sign(speed)]
}

function resolve(state, model, grip, previous) {
  const { limits } = model
  const [a, b, u, v] = state
  const speed = [u, v - u]
  const system = jointSystem(state, model, grip)
  const first = directions(limits[0], speed[0])
  const second = directions(limits[1], speed[1])
  let best = null
  for (const d1 of first) for (const d2 of second) {
    const dir = [d1, d2]
    const { acceleration, reaction } = solve(system, limits, dir)
    if (dir.some((d, i) => d === 0
      ? Math.abs(reaction[i]) > limits[i] + TORQUE_EPS
      : d !== null && speed[i] === 0 && d * acceleration[i] <= 0)) continue
    // A parità di numero di vincoli conserva le aderenze precedenti,
    // poi privilegia il perno superiore (ordine dei tentativi).
    const angles = dir.map((d, i) => d === 0 && limits[i] !== Infinity
      ? previous[i] ?? (i === 0 ? a : b - a) : null)
    if (d1 === 0 && d2 === 0) return { dir, angles }
    const held = angles.findIndex(angle => angle !== null)
    const score = held < 0 ? 0 : previous[held] === null ? 1 : 2
    if (!best || score > best.score) best = { dir, angles, score }
  }
  return best
}

export function adhesion(state, params, grip = null, previous = [null, null]) {
  const model = dryModel(params, viscosity(params))
  if (!model) return [null, null]
  const mode = resolve(state, model, grip, previous)
  if (!mode) throw new Error('Nessuna soluzione per le reazioni dei perni')
  return mode.angles
}

function offset(state, k, h) {
  return state.map((x, i) => x + h * k[i])
}

function rk4(state, h, derivative) {
  const k1 = derivative(state)
  const k2 = derivative(offset(state, k1, h / 2))
  const k3 = derivative(offset(state, k2, h / 2))
  const k4 = derivative(offset(state, k3, h))
  return state.map((x, i) => x + h * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6)
}

const TIME_EPS = 1e-12 // s
const SPEED_EPS = 1e-9 // rad/s, solo per il residuo di un arresto localizzato

// Prova un tratto a regime costante. Anche gli stadi interni possono
// segnalare un'inversione o un distacco prima della fine del tratto.
function trial(state, h, model, grip, initial, mode) {
  const { dir, angles } = mode
  const pivot = angles[0] ?? initial[0]
  const bend = angles[1] ?? (initial[1] - initial[0])
  let suspect = false
  function constrain(s) {
    if (dir[0] === 0) { s[0] = pivot; s[2] = 0 }
    if (dir[1] === 0) { s[1] = s[0] + bend; s[3] = s[2] }
  }
  function evaluate(s) {
    return solve(jointSystem(s, model, grip), model.limits, dir)
  }
  function exceeded(reaction) {
    return dir.some((d, i) => d === 0 && Math.abs(reaction[i]) > model.limits[i] + TORQUE_EPS)
  }
  const next = rk4(state, h, s => {
    if (s !== state) constrain(s)
    const [, , u, v] = s
    const { acceleration: [x, y], reaction } = evaluate(s)
    if ((dir[0] && dir[0] * u < 0) || (dir[1] && dir[1] * (v - u) < 0) || exceeded(reaction)) {
      suspect = true
    }
    return [u, v, x, x + y]
  })
  constrain(next)
  const [, , u, v] = next
  const stop1 = dir[0] && dir[0] * u <= 0
  const stop2 = dir[1] && dir[1] * (v - u) <= 0
  const release = angles.some(a => a !== null) && exceeded(evaluate(next).reaction)
  return { next, suspect, stop1, stop2, release }
}

function jointAtRoundoff([, , u, v]) {
  return Math.abs(v - u) <= Number.EPSILON * (Math.abs(u) + Math.abs(v))
}

function dryStep(state, h, model, grip, initial, previous, depth = 0) {
  const mode = resolve(state, model, grip, previous)
  if (mode) {
    const { dir, angles } = mode
    if (dir[0] === 0 && dir[1] === 0) return { state, angles }
    const { next, suspect, stop1, stop2, release } = trial(state, h, model, grip, initial, mode)
    if (!suspect && !stop1 && !stop2 && !release) return { state: next, angles }
    // Se v − u ha già cambiato segno e ai due estremi è al limite di
    // precisione, dimezzare ancora può riprodurre le stesse velocità.
    // La sola vicinanza a zero non basta per dichiarare un arresto.
    const jointStop = stop2 && !stop1 && !release && jointAtRoundoff(state) && jointAtRoundoff(next)
    if ((Math.abs(h) <= TIME_EPS || jointStop) &&
        (!stop1 || Math.abs(next[2]) <= SPEED_EPS) &&
        (!stop2 || Math.abs(next[3] - next[2]) <= SPEED_EPS)) {
      const end = stop1 || stop2
        ? projectVelocity(next, model.params, stop1 || dir[0] === 0, stop2 || dir[1] === 0)
        : next
      const after = resolve(end, model, grip, angles)
      if (after) return { state: end, angles: after.angles }
    }
  }
  // La prima metà si completa prima di rivalutare i vincoli nella seconda.
  // Così anche due eventi nello stesso sottopasso rispettano l'ordine temporale.
  if (depth >= 40 || ++model.splits > 256) {
    throw new Error('Mancata convergenza degli eventi di attrito secco')
  }
  const mid = dryStep(state, h / 2, model, grip, initial, previous, depth + 1)
  return dryStep(mid.state, h / 2, model, grip, initial, mid.angles, depth + 1)
}

// Gli angoli di aderenza restituiti (a, b − a) valgono solo per il pendolo
// integrato. I blocchi meccanici restano riferiti alla posa di blocco initial.
export function integrate(state, params, h = STEP, grip = null, initial = state, previous = [null, null]) {
  const viscous = viscosity(params)
  const { fixedPivot, fixedJoint } = viscous
  if (fixedPivot && fixedJoint) return { state: [initial[0], initial[1], 0, 0], angles: [null, null] }
  if (fixedPivot) state = [initial[0], state[1], 0, state[3]]
  const bend = initial[1] - initial[0]
  if (fixedJoint) state = [state[0], state[0] + bend, state[2], state[2]]
  const count = subdivisions(state, params, viscous, h, grip)
  const dt = h / count
  const model = dryModel(params, viscous)
  if (model) {
    // Ogni tratto eredita le aderenze e localizza i propri eventi.
    let result = { state, angles: previous }
    for (let i = 0; i < count; i++) {
      model.splits = 0
      result = dryStep(result.state, dt, model, grip, initial, result.angles)
    }
    return result
  }
  // Le derivate ridotte mantengono il vincolo anche negli stadi intermedi.
  const derivative = s => rate(s, params, grip, viscous)
  for (let i = 0; i < count; i++) {
    state = rk4(state, dt, derivative)
    if (fixedJoint) state[1] = state[0] + bend
  }
  return { state, angles: [null, null] }
}

export function step(state, params, h, grip, initial) {
  return integrate(state, params, h, grip, initial).state
}

export function energy([a, b, u, v], { m1, m2, l1, l2, g }) {
  const kinetic = (m1 + m2) * (l1 * u) ** 2 / 2 + m2 * (l2 * v) ** 2 / 2
    + m2 * l1 * l2 * u * v * Math.cos(a - b)
  return kinetic - g * ((m1 + m2) * l1 * Math.cos(a) + m2 * l2 * Math.cos(b))
}
