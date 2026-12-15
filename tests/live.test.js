import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULTS, STEP, energy, gripForce, positions } from '../physics.js'
import { Simulation } from '../simulation.js'

function near(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance, actual + ' ≠ ' + expected)
}

function live(params = DEFAULTS) {
  const sim = new Simulation()
  sim.params = params
  sim.setLive(true)
  return sim
}

function checkRods(sim) {
  const [a, b] = positions(sim.current[0], sim.params)
  near(Math.hypot(a.x, a.y), sim.params.l1)
  near(Math.hypot(a.x - b.x, a.y - b.y), sim.params.l2)
}

test('Live parte al minimo e recupera le impostazioni del confronto in Preparazione', () => {
  const sim = new Simulation()
  sim.params = { ...DEFAULTS, m1: 1.25 }
  sim.compare = true
  sim.delta = 0.3
  sim.reset([0.6, -0.5])
  const initial = structuredClone(sim.current)
  sim.setLive(true)
  assert.equal(sim.compare, false)
  assert.equal(sim.running, false)
  assert.equal(sim.params.m1, 1.25)
  sim.running = true
  sim.advance(10)
  assert.deepEqual(sim.current, [[0, 0, 0, 0]])
  sim.grab(1, { x: 1, y: 1 })
  sim.advance(0.1)
  sim.params = DEFAULTS
  sim.reset()
  assert.equal(sim.grip, null)
  assert.equal(sim.time, 0)
  assert.deepEqual(sim.current[0], [0, 0, 0, 0])
  sim.setLive(false)
  assert.equal(sim.params.m1, 1.25)
  assert.equal(sim.compare, true)
  assert.equal(sim.delta, 0.3)
  assert.equal(sim.running, false)
  assert.deepEqual(sim.current, initial)
})

// Gesto di 0,35 s seguito da 0,25 s di presa ferma.
// Il bersaglio viene campionato al centro di ogni intervallo di 1/240 s.
function pull(index, sign = 1, hz = 60) {
  const sim = live()
  const target = n => ({ x: sign * 0.5 * Math.min((n + 0.5) / 84, 1), y: index + 1 })
  sim.grab(index, target(0))
  sim.advanceTo(0)
  for (let n = 1; n <= 144; n++) {
    const ms = n * STEP * 1000
    if (n % (240 / hz) === 0) sim.advanceTo(ms)
    if (n <= 84) {
      sim.advanceTo(ms)
      sim.moveTarget(target(n))
    }
    checkRods(sim)
  }
  near(sim.time, 0.6)
  return sim
}

for (const index of [0, 1]) {
  test('presa di m' + (index + 1) + ', risposta reciproca, simmetria e rilascio continuo', () => {
    const sim = pull(index)
    const mirror = pull(index, -1)
    const expected = index ? [0.269, 0.470] : [0.417, 0.205]
    positions(sim.current[0], sim.params).forEach((p, i) => near(p.x, expected[i], 0.001))
    sim.current[0].forEach((x, i) => near(x, -mirror.current[0][i]))
    for (const hz of [30, 120]) {
      const other = pull(index, 1, hz)
      assert.deepEqual(other.current, sim.current)
      assert.deepEqual(other.trails, sim.trails)
    }
    const before = structuredClone([sim.current, sim.time, sim.trails])
    sim.finishGesture()
    assert.equal(sim.grip, null)
    assert.equal(sim.running, true)
    assert.deepEqual([sim.current, sim.time, sim.trails], before)
    const e = energy(sim.current[0], sim.params)
    const scale = 3 * sim.params.g
    for (let i = 0; i < 2400; i++) {
      sim.advance(STEP)
      checkRods(sim)
      assert.ok(Math.abs(energy(sim.current[0], sim.params) - e) / scale < 1e-5)
    }
  })
}

test('gesti tra due fotogrammi, tempo rallentato e sgancio ripetuto', () => {
  const sim = live()
  sim.speed = 0.25
  sim.grab(1, { x: 0.4, y: 2 })
  sim.advanceTo(20)
  sim.advanceTo(21)
  sim.finishGesture()
  assert.ok(sim.current[0][3] > 0)
  const before = structuredClone(sim.current)
  sim.finishGesture()
  assert.deepEqual(sim.current, before)
  sim.advanceTo(20)
  sim.advanceTo(1021)
  near(sim.time, STEP + 0.25)
})

test('limite di forza e direzione per bersagli irraggiungibili', () => {
  const force = gripForce([0, 0, 0, 0], DEFAULTS, { index: 1, target: { x: 30, y: 42 } })
  near(force.x, 36)
  near(force.y, 48)
  const damping = gripForce([0, 0, 1, 0], DEFAULTS, { index: 0, target: { x: 0, y: 1 } })
  near(damping.x, -24)
  near(damping.y, 0)
})

test('gesti rapidi ai 32 estremi dei parametri', () => {
  for (const m1 of [0.5, 2]) for (const m2 of [0.5, 2]) {
    for (const l1 of [0.75, 1.5]) for (const l2 of [0.75, 1.5]) {
      for (const g of [1, 12]) {
        const sim = live({ m1, m2, l1, l2, g })
        for (const index of [0, 1]) {
          sim.grab(index, { x: 1, y: 1 })
          for (let n = 0; n < 240; n++) {
            sim.moveTarget({ x: 20 * Math.sin(n / 6), y: 7 * Math.cos(n / 8) })
            const force = gripForce(sim.current[0], sim.params, sim.grip)
            assert.ok(Math.hypot(force.x, force.y) <= 60 + 1e-12)
            sim.advance(STEP)
            assert.ok(sim.current[0].every(Number.isFinite))
            checkRods(sim)
          }
          sim.finishGesture()
          assert.equal(sim.grip, null)
        }
      }
    }
  }
})
