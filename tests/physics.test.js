import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULTS, DEG, START, STEP, energy, positions, project, step } from '../physics.js'
import { Simulation } from '../simulation.js'

function near(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance, actual + ' ≠ ' + expected)
}

test('equilibrio e convenzione degli angoli', () => {
  const rest = [0, 0, 0, 0]
  assert.deepEqual(step(rest, DEFAULTS), rest)
  const [a, b] = positions([90 * DEG, 90 * DEG], DEFAULTS)
  near(a.x, 1)
  near(a.y, 0)
  near(b.x, 2)
  near(b.y, 0)
})

test('aste rigide e simmetria con masse e lunghezze differenti', () => {
  const p = { l1: 0.8, l2: 1.4, m1: 0.75, m2: 1.6, g: 5 }
  let state = [1, -2, 0.5, 1.3]
  let mirror = state.map(x => -x)
  for (let i = 0; i < 240; i++) {
    state = step(state, p)
    mirror = step(mirror, p)
    state.forEach((value, j) => near(value, -mirror[j]))
    const [a, b] = positions(state, p)
    near(Math.hypot(a.x, a.y), p.l1)
    near(Math.hypot(b.x - a.x, b.y - a.y), p.l2)
  }
})

test('posizionamento indipendente, proiezione fuori portata e centro di rotazione', () => {
  const origin = { x: 5, y: 1 }
  const first = project(START, 0, origin, { x: -30, y: 1 })
  near(first[0], -90 * DEG)
  near(first[1], START[1])
  const second = project(first, 1, origin, { x: 5, y: 4 })
  near(second[1], 0)
  near(second[0], first[0])
  assert.deepEqual(project(second, 1, origin, origin), second)
  assert.deepEqual(START, [120 * DEG, -10 * DEG])
})

function drift(p, h) {
  let state = [...START, 0, 0]
  const e0 = energy(state, p)
  const scale = p.g * ((p.m1 + p.m2) * p.l1 + p.m2 * p.l2)
  let max = 0
  for (let i = 0; i < Math.round(10 / h); i++) {
    state = step(state, p, h)
    max = Math.max(max, Math.abs(energy(state, p) - e0) / scale)
  }
  return max
}

test('energia entro la soglia per 10 secondi e convergenza al dimezzamento del passo', () => {
  const base = drift(DEFAULTS, STEP)
  assert.ok(base < 1e-5)
  assert.ok(drift(DEFAULTS, STEP / 2) < base)
})

test('energia alle 32 combinazioni degli estremi dei parametri', () => {
  const masses = [0.5, 2]
  const lengths = [0.75, 1.5]
  for (const m1 of masses) for (const m2 of masses) {
    for (const l1 of lengths) for (const l2 of lengths) {
      for (const g of [1, 12]) {
        const p = { m1, m2, l1, l2, g }
        assert.ok(drift(p, STEP / 2) < 1e-5, JSON.stringify(p))
      }
    }
  }
})

function experiment(delta = 0.01, angles = START) {
  const sim = new Simulation()
  sim.compare = true
  sim.delta = delta
  sim.reset(angles)
  sim.running = true
  return sim
}

test('stesso stato a 30, 60 e 120 Hz e alle tre velocità', () => {
  const reference = experiment()
  reference.advance(9)
  for (const hz of [30, 60, 120]) {
    for (const speed of [0.25, 0.5, 1]) {
      const sim = experiment()
      sim.speed = speed
      for (let i = 0; i < 9 * hz / speed; i++) sim.advance(1 / hz)
      assert.equal(sim.time, 9)
      assert.deepEqual(sim.current, reference.current)
      assert.deepEqual(sim.trails, reference.trails)
    }
  }
})

test('esperimento di riferimento ripetibile, anche a velocità ridotta', () => {
  const sim = experiment()
  for (const speed of [1, 0.5]) {
    sim.reset()
    assert.equal(sim.running, false)
    sim.running = true
    sim.speed = speed
    near(sim.distance, 0.00017453, 1e-8)
    sim.advance(8 / speed)
    near(sim.distance, 0.61, 0.02)
    sim.advance(1 / speed)
    near(sim.distance, 1.90, 0.02)
  }
})

test('scarto nullo e piccole oscillazioni', () => {
  const same = experiment(0)
  for (let i = 0; i < 2400; i++) {
    same.advance(STEP)
    assert.equal(same.distance, 0)
  }
  const small = experiment(0.01, [10 * DEG, 10 * DEG])
  small.advance(9)
  assert.ok(small.distance < 0.001)
})

test('il limite per aggiornamento scarta il ritardo senza accumularlo nei passi successivi', () => {
  const sim = new Simulation({ maxElapsedMs: 250 })
  sim.running = true
  sim.advanceTo(0)
  sim.advanceTo(600000)
  near(sim.time, 0.25)
  sim.advanceTo(599999)
  sim.advanceTo(600050)
  near(sim.time, 0.30)
  sim.speed = 0.5
  sim.advanceTo(1200000)
  near(sim.time, 0.425)
  sim.advance(2)
  near(sim.time, 1.425)
})

test('campionamento a 60 Hz, pausa, ripresa, cinque minuti di moto e ripristino', () => {
  const sim = experiment(0.01, [1, -1])
  sim.advance(1)
  assert.equal(sim.trails[0].length, 60)
  sim.running = false
  const snapshot = structuredClone(sim)
  sim.advance(200)
  assert.deepEqual(structuredClone(sim), snapshot)
  sim.running = true
  sim.advance(299)
  assert.equal(sim.time, 300)
  for (const trail of sim.trails) {
    assert.equal(trail.length, 300)
    assert.ok(trail.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)))
  }
  sim.reset()
  assert.equal(sim.time, 0)
  assert.deepEqual(sim.current[0], [1, -1, 0, 0])
  assert.deepEqual(sim.trails, [[], []])
})
