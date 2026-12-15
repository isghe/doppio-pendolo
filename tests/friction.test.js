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

test('i cursori cambiano il moto dal passo successivo senza azzerare stato o scie', () => {
  const sim = experiment(0, 0)
  sim.running = true
  sim.advance(0.337)
  const before = structuredClone([sim.current, sim.trails, sim.time, sim.remainder])
  sim.setFriction('pivotFriction', 52)
  sim.setFriction('jointFriction', 87)
  assert.deepEqual([sim.current, sim.trails, sim.time, sim.remainder], before)
  assert.ok(sim.running)
  const expected = { ...DEFAULTS, pivotFriction: 52, jointFriction: 87 }
  const mid = step(before[0][0], expected, STEP / 2)
  sim.advance(STEP)
  assert.deepEqual(sim.current[0], step(mid, expected, STEP / 2))
})

test('il blocco in movimento conserva la posa e il momento angolare libero dei due pendoli', () => {
  for (const key of ['pivotFriction', 'jointFriction']) {
    const sim = experiment(0, 0, { l1: 1.4, l2: 0.9, m2: 1.7 })
    sim.compare = true
    sim.delta = 15
    sim.reset()
    sim.running = true
    sim.advance(0.7)
    const before = structuredClone(sim.current)
    const { m1, m2, l1, l2 } = sim.params
    sim.setFriction(key, 100)
    sim.current.forEach((state, i) => {
      const [a, b, u, v] = before[i]
      const coupling = m2 * l1 * l2 * Math.cos(a - b)
      const p1 = (m1 + m2) * l1 ** 2 * u + coupling * v
      const p2 = m2 * l2 ** 2 * v + coupling * u
      near(state[0], a)
      near(state[1], b)
      assert.ok(energy(state, sim.params) <= energy(before[i], sim.params))
      if (key === 'pivotFriction') {
        near(state[2], 0)
        near(m2 * l2 ** 2 * state[3], p2)
      } else {
        near(state[2], state[3])
        const inertia = (m1 + m2) * l1 ** 2 + m2 * l2 ** 2 + 2 * coupling
        near(inertia * state[2], p1 + p2)
      }
    })
    sim.advance(1)
    sim.current.forEach(([a, b], i) => {
      if (key === 'pivotFriction') near(a, before[i][0])
      else near(b - a, before[i][1] - before[i][0])
    })
    const locked = structuredClone(sim.current)
    sim.setFriction(key, 99)
    assert.deepEqual(sim.current, locked)
    sim.reset()
    assert.deepEqual(sim.current[0], [...START, 0, 0])
  }
})

test('il doppio blocco esclude il tempo fermo e rispetta la pausa e il ripristino', () => {
  const sim = experiment(0, 0)
  sim.running = true
  sim.advanceTo(0)
  sim.advanceTo(500)
  sim.setFriction('jointFriction', 100)
  sim.setFriction('pivotFriction', 100)
  assert.ok(!sim.running)
  assert.deepEqual(sim.current[0].slice(2), [0, 0])
  const frozen = structuredClone([sim.current, sim.trails])
  sim.advanceTo(4500)
  sim.setFriction('pivotFriction', 30)
  assert.ok(sim.running)
  assert.deepEqual([sim.current, sim.trails], frozen)
  sim.advanceTo(5000)
  sim.advanceTo(5100)
  near(sim.time, 0.6)
  sim.running = false
  sim.setFriction('pivotFriction', 100)
  sim.setFriction('jointFriction', 60)
  assert.ok(!sim.running)
  sim.running = true
  sim.setFriction('jointFriction', 100)
  sim.reset()
  sim.setFriction('jointFriction', 0)
  assert.ok(!sim.running)
})

test('Live conserva le prese consentite e le impostazioni di Preparazione', () => {
  const sim = experiment(15, 25)
  sim.setLive(true)
  sim.grab(0, { x: 0.5, y: 1 })
  sim.advance(0.3)
  sim.setFriction('jointFriction', 55)
  assert.equal(sim.grip.index, 0)
  sim.setFriction('pivotFriction', 100)
  assert.equal(sim.grip, null)
  sim.grab(1, { x: 0.5, y: 2 })
  sim.setFriction('jointFriction', 100)
  assert.equal(sim.grip, null)
  sim.setLive(false)
  assert.equal(sim.params.pivotFriction, 15)
  assert.equal(sim.params.jointFriction, 25)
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
