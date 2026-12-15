import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULTS, START, STEP, energy, positions, step } from '../physics.js'
import { Simulation } from '../simulation.js'

function near(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance, actual + ' ≠ ' + expected)
}

function experiment(pivotFriction, jointFriction, params = {}) {
  const sim = new Simulation()
  sim.params = { ...DEFAULTS, ...params, pivotFriction, jointFriction }
  sim.reset()
  return sim
}

test('i parametri precedenti equivalgono esattamente a due giunti liberi', () => {
  const old = { m1: 1, m2: 1, l1: 1, l2: 1, g: 9.81 }
  let a = [...START, 0, 0]
  let b = a.slice()
  for (let i = 0; i < 2400; i++) {
    a = step(a, old)
    b = step(b, DEFAULTS)
  }
  assert.deepEqual(a, b)
})

test('energia residua a 2 e 10 secondi per la taratura di riferimento', () => {
  for (const [pivot, joint, at2, at10] of [
    [0, 0, 100, 100], [25, 25, 38.92, 10.75], [50, 0, 26.41, 1.41],
    [0, 50, 29.19, 23.82], [50, 50, 11.84, 0.94], [99, 99, 1.74, 0]
  ]) {
    const sim = experiment(pivot, joint)
    const min = energy([0, 0, 0, 0], sim.params)
    const residual = () => energy(sim.current[0], sim.params) - min
    const initial = residual()
    sim.running = true
    sim.advance(2)
    assert.notEqual(sim.current[0][0], START[0])
    assert.notEqual(sim.current[0][1] - sim.current[0][0], START[1] - START[0])
    near(100 * residual() / initial, at2, 0.05)
    sim.advance(8)
    near(100 * residual() / initial, at10, 0.05)
  }
})

test('la potenza dissipata dipende dalle velocità relative, anche dopo la presa Live', () => {
  // Derivata di E al centro dell'intervallo tramite due passi in direzioni opposte.
  function checkPower(state, p) {
    const h = 1e-6
    const change = energy(step(state, p, h), p) - energy(step(state, p, -h), p)
    const [, , u, v] = state
    const k1 = 4 * (p.m1 + p.m2) * p.l1 ** 2 * (p.pivotFriction / 100) ** 2
    const k2 = 4 * p.m2 * p.l2 ** 2 * (p.jointFriction / 100) ** 2
    near(change / (2 * h), -k1 * u ** 2 - k2 * (v - u) ** 2, 1e-7)
  }
  checkPower([1, 0.5, 2, 2], experiment(0, 90).params)
  const sim = experiment(32, 71, { l1: 0.8, m2: 1.7 })
  sim.setLive(true)
  sim.grab(1, { x: 0.8, y: 1.3 })
  sim.advance(0.35)
  sim.finishGesture()
  let previous = energy(sim.current[0], sim.params)
  for (let i = 0; i < 2400; i++) {
    if (i % 120 === 0) checkPower(sim.current[0], sim.params)
    sim.advance(STEP)
    const current = energy(sim.current[0], sim.params)
    assert.ok(current <= previous + 1e-10)
    previous = current
  }
})

test('perno superiore bloccato, pendolo semplice e presa limitata a m₂', () => {
  const sim = experiment(100, 0, { m1: 2, l2: 1.45 })
  const [, b] = sim.initial
  const h = 1e-6
  const next = step(sim.current[0], sim.params, h)
  near(next[3] / h, -sim.params.g * Math.sin(b) / sim.params.l2, 1e-9)
  sim.setLive(true)
  sim.grab(0, { x: 1, y: 0 })
  assert.equal(sim.grip, null)
  assert.equal(sim.running, false)
  sim.grab(1, { x: 1, y: 1 })
  sim.advance(0.3)
  assert.notEqual(sim.current[0][1], 0)
  assert.equal(sim.current[0][0], 0)
})

test('cerniera bloccata, accelerazione di un corpo rigido piegato', () => {
  const sim = experiment(0, 100, { m1: 0.7, m2: 2, l1: 1.2, l2: 0.8 })
  const { m1, m2, g } = sim.params
  const [a, b] = positions(sim.current[0], sim.params)
  const inertia = m1 * (a.x ** 2 + a.y ** 2) + m2 * (b.x ** 2 + b.y ** 2)
  const alpha = -g * (m1 * a.x + m2 * b.x) / inertia
  const h = 1e-6
  const result = step(sim.current[0], sim.params, h)
  near(result[2] / h, alpha, 1e-9)
  near(result[3] / h, alpha, 1e-9)
})

test('vincoli per 60 secondi in confronto e Live rallentato, inclusi i due blocchi', () => {
  for (const [pivot, joint] of [[100, 0], [0, 100], [100, 100]]) {
    const sim = experiment(pivot, joint, { m1: 0.6, m2: 1.7, l1: 1.4, l2: 0.8 })
    sim.compare = true
    sim.delta = 15
    sim.reset()
    for (const live of [false, true]) {
      sim.setLive(live)
      const initial = structuredClone(sim.current)
      sim.speed = 0.25
      if (live) sim.grab(1, { x: 1, y: 1 })
      else sim.running = true
      for (let i = 0; i < 3600; i++) {
        if (i === 30 && live) sim.finishGesture()
        sim.advance(1 / 15)
        sim.current.forEach(([a, b, u, v], j) => {
          const [a0, b0] = initial[j]
          if (pivot === 100) {
            near(a, a0)
            near(u, 0)
          }
          if (joint === 100) {
            near(b - a, b0 - a0)
            near(v, u)
          }
        })
      }
      if (sim.locked) {
        assert.equal(sim.time, 0)
        assert.deepEqual(sim.current, initial)
        assert.ok(sim.trails.every(t => !t.length))
        assert.equal(sim.grip, null)
      } else {
        near(sim.time, 60)
        assert.notDeepEqual(sim.current, initial)
      }
    }
  }
})

test('25 combinazioni di attrito, estremi dei parametri e frequenze di disegno', () => {
  const settings = [0, 1, 50, 99, 100]
  for (const pivot of settings) for (const joint of settings) {
    for (const m1 of [0.5, 2]) for (const m2 of [0.5, 2]) {
      for (const l1 of [0.75, 1.5]) for (const l2 of [0.75, 1.5]) {
        for (const g of [1, 12]) {
          let reference
          for (const hz of [30, 60, 120]) {
            const sim = experiment(pivot, joint, { m1, m2, l1, l2, g })
            sim.running = true
            for (let i = 0; i < hz; i++) sim.advance(1 / hz)
            const state = sim.current[0]
            assert.ok(state.every(Number.isFinite))
            const [a, b] = positions(state, sim.params)
            near(Math.hypot(a.x, a.y), l1)
            near(Math.hypot(a.x - b.x, a.y - b.y), l2)
            if (reference) assert.deepEqual(state, reference)
            reference = state
          }
        }
      }
    }
  }
})
