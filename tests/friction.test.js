import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULTS, DEG, START, STEP, adhesion, energy, positions, step } from '../physics.js'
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
  // Percentuali calcolate a parte con Dormand-Prince del quinto ordine.
  for (const [pivot, joint, at2, at10] of [
    [0, 0, 100, 100], [25, 25, 29.08, 8.31], [50, 0, 11.86, 0.10],
    [0, 50, 28.72, 22.56], [50, 50, 4.25, 0.03], [75, 0, 10.26, 0.03],
    [90, 0, 64.05, 1.24], [99, 0, 97.45, 86.09], [0, 90, 65.68, 31.94],
    [0, 99, 96.51, 83.86], [99, 99, 97.92, 89.19]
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
    const k1 = 4 * (p.m1 + p.m2) * p.l1 ** 2 * p.pivotFriction ** 2 / (100 * (100 - p.pivotFriction))
    const k2 = 4 * p.m2 * p.l2 ** 2 * p.jointFriction ** 2 / (100 * (100 - p.jointFriction))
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

test('potenza del perno superiore dal 75% al 99%, anche con attrito secco', () => {
  const state = [0.3, -0.5, 1, 1]
  for (const [pivot, k] of [[75, 18], [90, 64.8], [99, 784.08]]) {
    for (const pivotDryFriction of [0, 50]) {
      const p = experiment(pivot, 0, { pivotDryFriction }).params
      const h = 1e-7
      const change = energy(step(state, p, h), p) - energy(step(state, p, -h), p)
      const dry = pivotDryFriction ? 0.8 * 1.4715 : 0
      near(change / (2 * h), -k - dry, 1e-5)
    }
  }
})

test('al 99% il perno scivola e M2 oscilla, al 100% M1 resta fissa', () => {
  for (const [pivot, drift, peak] of [[98, null, 48.02], [99, 41.46, 53.77], [100, 0, 60]]) {
    const sim = experiment(pivot, 0)
    sim.reset([0, 60 * DEG])
    sim.running = true
    sim.advance(20)
    let max = 0
    for (let i = 0; i < 10 / STEP; i++) {
      sim.advance(STEP)
      max = Math.max(max, Math.abs(sim.current[0][1]) / DEG)
    }
    near(max, peak, 0.01)
    if (drift !== null) {
      sim.reset(START)
      sim.running = true
      sim.advance(30)
      near((START[0] - sim.current[0][0]) / DEG, drift, 0.01)
    }
  }
})

test('la cerniera scorre fino al 99% e conserva la piega solo al 100%', () => {
  for (const [joint, bend] of [[90, 7.63], [98, 43.06], [99, 51.07], [100, 60]]) {
    const sim = experiment(0, joint)
    sim.reset([0, 60 * DEG])
    sim.running = true
    sim.advance(10)
    const [a, b, u, v] = sim.current[0]
    near((b - a) / DEG, bend, 0.01)
    if (joint === 100) {
      near(b - a, 60 * DEG)
      assert.equal(u, v)
    } else {
      assert.notEqual(u, v)
    }
  }
})

test('al 99% l’energia non aumenta a ogni sottopasso anche con inerzie estreme', () => {
  for (const joint of [0, 99, 100]) for (const dry of [0, 50]) {
    const p = experiment(99, joint, {
      m1: 0.5, m2: 2, l1: 0.75, l2: 1.5, pivotDryFriction: dry, jointDryFriction: dry
    }).params
    const start = [0, 60 * DEG, 0, 0]
    let state = start
    let previous = energy(state, p)
    for (let i = 0; i < 2 / (STEP / 2); i++) {
      state = step(state, p, STEP / 2, null, start)
      const current = energy(state, p)
      assert.ok(current <= previous + 1e-10)
      previous = current
    }
    assert.ok(previous < energy(start, p))
  }
})

test('al 99% una partenza veloce mantiene lo scarto angolare sotto 0,05° dopo un secondo', () => {
  function afterOneSecond(p, h) {
    let state = [1, 0, 5, 0]
    for (let i = 0; i < 1 / h; i++) state = step(state, p, h)
    return state
  }
  const h = STEP / 2
  const extreme = { m1: 0.5, m2: 2, l1: 0.75, l2: 1.5, g: 12 }
  for (const p of [
    experiment(99, 0, { m1: 0.5, m2: 0.5, l1: 1.5, l2: 0.75, g: 1 }).params,
    experiment(0, 99, extreme).params, experiment(99, 99, extreme).params
  ]) {
    const actual = afterOneSecond(p, h)
    const reference = afterOneSecond(p, h / 16)
    for (const i of [0, 1]) near(actual[i] / DEG, reference[i] / DEG, 0.05)
  }
})

test('con le aste piegate il primo sottopasso risolve la frenata della cerniera al 99%', () => {
  const p = experiment(0, 99, {
    m1: 0.5, m2: 2, l1: 1.5, l2: 0.75, g: 1, pivotDryFriction: 99, jointDryFriction: 99
  }).params
  const start = [0, 135 * DEG, 10, -5]
  const h = STEP / 2
  const actual = step(start, p, h)
  let reference = start
  for (let i = 0; i < 16; i++) reference = step(reference, p, h / 16)
  for (const i of [0, 1]) near(actual[i] / DEG, reference[i] / DEG, 0.001)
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

test('attrito secco a 50%, soglia inclusa nei due versi e reazioni accoppiate', () => {
  const p = experiment(100, 50, { jointDryFriction: 50 }).params
  for (const sign of [-1, 1]) {
    for (const b of [sign * DEG, sign * Math.asin(0.4905 / p.g)]) {
      assert.deepEqual(adhesion([0, b, 0, 0], p), [null, b])
    }
    assert.deepEqual(adhesion([0, sign * 3 * DEG, 0, 0], p), [null, null])
    const grip = { index: 1, target: { x: sign * 0.4905 / 200, y: 2 } }
    assert.deepEqual(adhesion([0, 0, 0, 0], p, grip), [null, 0])
    grip.target.x *= 1.00001
    assert.deepEqual(adhesion([0, 0, 0, 0], p, grip), [null, null])
  }
  const both = { ...p, pivotFriction: 50, pivotDryFriction: 50 }
  assert.deepEqual(adhesion([DEG, DEG, 0, 0], both), [DEG, 0])
  // La cerniera cede. Con la seconda asta libera di accelerare basta
  // una reazione nulla al perno superiore se le aste sono ortogonali
  // e la cerniera è priva di attrito.
  assert.deepEqual(adhesion([0, Math.PI / 2, 0, 0], both), [0, null])
  assert.deepEqual(adhesion([0, Math.PI / 2, 0, 0], { ...both, jointFriction: 0, jointDryFriction: 0 }), [0, null])
  assert.deepEqual(adhesion([0, DEG, 1, 1], { ...p, pivotFriction: 0 }), [null, DEG])
})

test('il secco tiene a 90° dal 92%, ma anche al 99% frena senza bloccare', () => {
  for (const pivot of [true, false]) {
    const horizontal = [pivot ? Math.PI / 2 : 0, Math.PI / 2, 0, 0]
    const moving = [0, 0, pivot ? 5 : 0, 5]
    for (const percent of [91, 92, 98, 99]) {
      const p = { ...DEFAULTS, pivotDryFriction: pivot ? percent : 100, jointDryFriction: pivot ? 100 : percent }
      const held = adhesion(horizontal, p)[pivot ? 0 : 1] !== null
      assert.equal(held, percent >= 92)
      // Verticale, inerzia 5 o 1 kg·m². La gravità non dà coppia all'istante iniziale.
      const d = 0.08 * percent ** 2 / (100 * (100 - percent)) * p.g * (pivot ? 3 : 1)
      const h = 1e-7
      const change = step(moving, p, h)[3] - step(moving, p, -h)[3]
      near(change / (2 * h), -d / (pivot ? 5 : 1), 1e-7)
    }
  }
})

test('blocco equivalente con entrambi i tipi di attrito e compatibilità con i parametri viscosi', () => {
  for (const pivot of [0, 100]) for (const joint of [0, 100]) {
    const p = experiment(pivot, joint).params
    const state = [...START, 0, 0]
    const dry = experiment(0, 0, { pivotDryFriction: pivot, jointDryFriction: joint }).params
    assert.deepEqual(step(state, dry), step(state, p))
  }
  const { pivotDryFriction, jointDryFriction, ...old } = experiment(30, 80).params
  assert.equal(pivotDryFriction, 0)
  assert.equal(jointDryFriction, 0)
  const state = [...START, 1, -2]
  assert.deepEqual(step(state, old), step(state, { ...old, pivotDryFriction, jointDryFriction }))
})

test('potenza dei quattro cursori indipendenti, anche con il solo attrito secco', () => {
  const state = [0.3, -0.5, 1.5, -2]
  const [, , u, v] = state
  for (const pivot of [0, 27]) for (const joint of [0, 48]) {
    for (const pivotDry of [0, 61]) for (const jointDry of [0, 89]) {
      const p = experiment(pivot, joint, {
        pivotDryFriction: pivotDry, jointDryFriction: jointDry
      }).params
      const h = 1e-6
      const change = energy(step(state, p, h), p) - energy(step(state, p, -h), p)
      const viscous = 8 * (pivot / 100) ** 2 / (1 - pivot / 100) * u ** 2 +
        4 * (joint / 100) ** 2 / (1 - joint / 100) * (v - u) ** 2
      const scale = percent => percent ** 2 / (100 * (100 - percent))
      const dry = 0.08 * p.g * (3 * scale(pivotDry) * Math.abs(u) + scale(jointDry) * Math.abs(v - u))
      near(change / (2 * h), -viscous - dry, 1e-7)
    }
  }
})

test('la soglia di distacco dipende soltanto dal cursore secco del giunto', () => {
  const sim = experiment(0, 0, { pivotDryFriction: 100, jointDryFriction: 50 })
  sim.reset([0, DEG])
  sim.running = true
  for (const viscous of [0, 99, 22]) {
    sim.setFriction('jointFriction', viscous)
    sim.advance(0.1)
    assert.ok(sim.atRest)
    assert.deepEqual(sim.current[0], [0, DEG, 0, 0])
  }
  sim.setFriction('jointDryFriction', 25)
  sim.advance(STEP)
  assert.ok(sim.current[0][3] < 0)
  assert.equal(sim.params.jointFriction, 22)
})

test('due cursori al massimo sullo stesso perno mantengono un unico blocco', () => {
  const sim = experiment(20, 35)
  sim.setLive(true)
  sim.grab(0, { x: 0.3, y: 1 })
  sim.advance(0.1)
  sim.setFriction('pivotDryFriction', 100)
  assert.equal(sim.grip, null)
  assert.ok(!sim.canGrab(0) && sim.canGrab(1))
  const [a] = sim.current[0]
  sim.setFriction('pivotFriction', 100)
  sim.setFriction('pivotDryFriction', 42)
  sim.advance(0.1)
  assert.equal(sim.current[0][0], a)
  sim.setFriction('jointDryFriction', 100)
  assert.ok(sim.locked && !sim.running)
  sim.setFriction('jointFriction', 100)
  sim.setFriction('jointFriction', 35)
  assert.ok(sim.locked && !sim.running)
  sim.setFriction('pivotFriction', 20)
  assert.ok(sim.running && sim.canGrab(0))
  assert.equal(sim.params.pivotDryFriction, 42)
  const bend = sim.current[0][1] - a
  sim.advance(0.1)
  near(sim.current[0][1] - sim.current[0][0], bend)
})

test('Confronta separa le aderenze a 2,86° e 2,87° e conserva la pausa', () => {
  const sim = experiment(100, 50, { jointDryFriction: 50 })
  sim.compare = true
  sim.reset([0, 2.86 * DEG])
  const [a, b] = structuredClone(sim.current)
  assert.ok(Math.sin(a[1]) < 0.05 && Math.sin(b[1]) > 0.05)
  assert.ok(!sim.atRest)
  sim.running = true
  sim.advance(0.2)
  assert.deepEqual(sim.current[0], a)
  assert.ok(sim.current[1][1] < b[1])
  sim.advance(5)
  assert.ok(sim.atRest)
  assert.notEqual(sim.stickAngles[0][1], sim.stickAngles[1][1])
  sim.running = false
  const before = structuredClone([sim.current, sim.trails, sim.time])
  sim.setFriction('jointDryFriction', 0)
  sim.advance(1)
  assert.deepEqual([sim.current, sim.trails, sim.time], before)
  sim.running = true
  sim.advance(STEP)
  assert.ok(sim.current.every(s => s[3] < 0))
  sim.reset()
  sim.advance(1)
  assert.deepEqual(sim.current, [a, b])
})

test('un errore su B lascia A e B allo stesso passo, incluse aderenze e scie', () => {
  const sim = experiment(100, 0, { jointDryFriction: 50 })
  sim.compare = true
  sim.reset([0, 3 * DEG])
  sim.running = true
  sim.advance(3.5 * STEP)
  // A sta per aderire al quarto passo, che produrrebbe anche un campione di scia.
  sim.current[0] = [0, 0, 0, 1e-5]
  const before = structuredClone(sim)
  const second = sim.lockAngles[1]
  sim.lockAngles[1] = {
    get 0() { throw new Error('Errore di prova su B') }
  }
  assert.throws(() => sim.advance(STEP), /Errore di prova su B/)
  sim.lockAngles[1] = second
  assert.deepEqual(structuredClone(sim), before)
  sim.advance(STEP)
  assert.equal(sim.steps, 4)
  assert.notEqual(sim.stickAngles[0][1], null)
  assert.ok(sim.trails.every(trail => trail.length === 1))
})

test('in Live la cerniera aderisce dopo il rilascio di M2 in rotazione', () => {
  // Con g = 1 il riferimento è 9 N per il braccio. Al 37% la soglia
  // della cerniera è circa 0,196 N per il braccio e M2 scorre al rilascio.
  for (const hz of [30, 60, 120]) for (const [l1, l2, angle] of [[0.75, 1.5, 90], [1.5, 0.75, 65]]) {
    const sim = experiment(0, 99, { m1: 0.5, m2: 2, l1, l2, g: 1, pivotDryFriction: 37, jointDryFriction: 37 })
    sim.setLive(true)
    const r = l1 + l2
    sim.grab(1, { x: 0, y: r })
    // In mezzo secondo il bersaglio percorre una corda a velocità costante.
    for (let i = 1; i <= hz / 2; i++) {
      const t = 2 * i / hz
      sim.moveTarget({ x: r * t * Math.sin(angle * DEG), y: r * (1 - t + t * Math.cos(angle * DEG)) })
      sim.advance(1 / hz)
    }
    sim.release()
    assert.equal(sim.stickAngles[0][1], null)
    assert.notEqual(sim.current[0][2], sim.current[0][3])
    sim.advance(1)
    const [a, b, u, v] = sim.current[0]
    assert.ok(u > 0)
    assert.equal(u, v)
    const bend = sim.stickAngles[0][1]
    assert.notEqual(bend, null)
    near(b - a, bend)
    sim.advance(1)
    if (angle === 90) {
      assert.equal(sim.stickAngles[0][1], null)
      assert.ok(sim.current[0][3] > sim.current[0][2])
    } else {
      assert.equal(sim.stickAngles[0][1], bend)
    }
    assert.equal(sim.time, 2.5)
  }
})

test('arresto senza vibrazioni, quiete per altri 60 s e ripartenza a 0%', () => {
  const sim = experiment(100, 50, { jointDryFriction: 50 })
  sim.reset([0, 20 * DEG])
  sim.running = true
  let reversals = 0, sign = -1
  for (let i = 0; i < 3 / STEP; i++) {
    sim.advance(STEP)
    const v = sim.current[0][3]
    if (v && Math.sign(v) !== sign) {
      sign *= -1
      reversals++
    }
  }
  assert.equal(reversals, 1)
  assert.ok(sim.atRest && sim.running && !sim.locked)
  const stopped = structuredClone(sim.current)
  assert.ok(Math.abs(sim.params.g * Math.sin(stopped[0][1])) <= 0.4905)
  sim.advance(60)
  assert.deepEqual(sim.current, stopped)
  assert.equal(sim.time, 63)
  assert.equal(sim.trails[0].length, 300)
  sim.setFriction('jointDryFriction', 0)
  sim.advance(STEP)
  assert.ok(sim.current[0][3] > 0)
})

test('due arresti simultanei nel sottopasso conservano la posa raggiunta', () => {
  const p = experiment(50, 50, { pivotDryFriction: 50, jointDryFriction: 50 }).params
  // Alla verticale D₁ = 3D₂. In coordinate assolute le coppie sono
  // (−4D₂, D₂) e la matrice d’inerzia ha righe (2, 1) e (1, 1).
  // Con queste velocità i due arresti distano meno di 10⁻¹² s.
  const t = 5e-8
  const d2 = 0.8 * 0.05 * p.g
  const state = [0, 0, 5 * d2 * t, -6 * d2 * t]
  const mid = step(state, p, t / 2)
  assert.ok(mid[2] > 0 && mid[3] < 0)
  const end = step(state, p, STEP / 2)
  assert.deepEqual(end.slice(2), [0, 0])
  near(end[0], state[2] * t / 2, 1e-20)
  near(end[1], state[3] * t / 2, 1e-20)
  assert.deepEqual(step(end, p, STEP / 2), end)
})

test('distacco per accoppiamento e arresto convergono dimezzando il sottopasso', () => {
  function event(p, state, h, reached) {
    for (let i = 0; i < 3 / h; i++) {
      const next = step(state, p, h)
      if (reached(next)) {
        let low = 0, high = h
        while (high - low > 1e-11) {
          const mid = (low + high) / 2
          if (reached(step(state, p, mid))) high = mid
          else low = mid
        }
        return { time: i * h + high, next }
      }
      state = next
    }
    assert.fail('Evento atteso entro 3 s')
  }
  for (const h of [STEP / 2, STEP / 4]) {
    const fall = experiment(50, 0, { pivotDryFriction: 50 }).params
    // Finché il perno tiene, v² = 2g cos b e la reazione è 3g sin b cos b.
    assert.deepEqual(adhesion([0, Math.PI / 2, 0, 0], fall), [0, null])
    const release = event(fall, [0, Math.PI / 2, 0, 0], h, s => s[2] !== 0)
    near(release.time, 0.101052462365, 1e-10)
    assert.ok(release.next[0] > 0)
    const fixed = experiment(100, 50, { jointDryFriction: 50 }).params
    // Riferimento indipendente per b″ = −g sin b − 2b′ + 0,04g fino all’arresto.
    const stop = event(fixed, [0, 10 * DEG, 0, 0], h, s => s[3] === 0)
    near(stop.time, 1.060497874853, 1e-10)
    near(stop.next[1], -0.006516540739, 1e-11)
  }
})

test('potenza viscosa e secca, anche in rotazione solidale e con presa Live', () => {
  const p = experiment(50, 50, { pivotDryFriction: 50, jointDryFriction: 50 }).params
  for (const [state, grip] of [
    [[0.3, -0.5, 1.5, -2], null], [[-0.04, 0, 0.1, 0.1], null],
    [[0, 0, 1, -1.5], { index: 1, target: { x: 0.02, y: 2 } }]
  ]) {
    const [, , u, v] = state
    const h = 1e-6
    const change = energy(step(state, p, h, grip), p) - energy(step(state, p, -h, grip), p)
    const loss = 4 * u ** 2 + 2 * (v - u) ** 2 + 0.8 * (1.4715 * Math.abs(u) + 0.4905 * Math.abs(v - u))
    const workRate = grip ? (200 * 0.02 - 24 * (u + v)) * (u + v) : 0
    near(change / (2 * h), workRate - loss, 1e-7)
  }
  const hinge = { ...p, pivotFriction: 0, pivotDryFriction: 0 }
  let s = [0, DEG, 0.1, 0.1]
  for (let i = 0; i < 240; i++) {
    s = step(s, hinge, STEP / 2)
    near(s[1] - s[0], DEG)
    assert.equal(s[2], s[3])
  }
  assert.ok(s[0] > 0)
})

test('Live conserva la presa sotto soglia e distingue 0,40 N da 0,60 N', () => {
  for (const sign of [-1, 1]) {
    const sim = experiment(100, 50, { jointDryFriction: 50 })
    sim.setLive(true)
    sim.grab(1, { x: sign * 0.002, y: 2 })
    sim.advance(1)
    assert.ok(sim.atRest && sim.grip)
    assert.deepEqual(sim.current[0], [0, 0, 0, 0])
    sim.moveTarget({ x: sign * 0.003, y: 2 })
    sim.advance(STEP)
    assert.ok(!sim.atRest && sim.grip)
    assert.ok(sim.current[0][3] * sign > 0)
    sim.setFriction('jointFriction', 100)
    assert.equal(sim.grip, null)
    sim.setFriction('jointDryFriction', 0)
    sim.setFriction('jointFriction', 99)
    assert.ok(sim.running)
    sim.setLive(false)
    assert.equal(sim.params.jointDryFriction, 50)
    assert.equal(sim.params.jointFriction, 50)
  }
})

test('a gravità debole il riferimento minimo vale anche al 50% e dipende dal braccio', () => {
  const p = { ...DEFAULTS, l1: 0.75, l2: 1.5, g: 1.62 }
  for (const pivot of [true, false]) {
    const params = { ...p, pivotDryFriction: pivot ? 50 : 100, jointDryFriction: pivot ? 100 : 50 }
    const arm = pivot ? p.l1 + p.l2 : p.l2
    const gravity = p.g * (pivot ? 2 * p.l1 + p.l2 : p.l2)
    const threshold = Math.asin(0.05 * 9 * arm / gravity)
    for (const b of [threshold, threshold + 1e-6]) {
      const held = adhesion([pivot ? b : 0, b, 0, 0], params)[pivot ? 0 : 1] !== null
      assert.equal(held, b === threshold)
    }
  }
})

function livePull(pivot, mass, g, percent) {
  const sim = experiment(0, 0, { m1: mass, m2: mass, g,
    pivotDryFriction: pivot ? percent : 100, jointDryFriction: pivot ? 100 : percent })
  sim.setLive(true)
  sim.grab(1, { x: 1, y: 2 })
  return sim
}

test('in Live al 99% la mano non stacca il giunto con gravità debole o masse leggere', () => {
  for (const [mass, g] of [[1, 1.62], [0.5, 9.81]]) for (const pivot of [true, false]) {
    const sim = livePull(pivot, mass, g, 99)
    sim.advance(1)
    assert.ok(sim.atRest && sim.grip && !sim.locked)
    assert.deepEqual(sim.current[0], [0, 0, 0, 0])
    sim.setFriction(pivot ? 'pivotDryFriction' : 'jointDryFriction', 98)
    sim.advance(STEP)
    assert.ok(sim.current[0][3] > 0)
  }
})

test('in Live dal 98% al 99% il giunto in moto si ferma anche se la mano continua a tirare', () => {
  for (const [mass, g] of [[1, 1.62], [0.5, 9.81]]) for (const pivot of [true, false]) {
    const sim = livePull(pivot, mass, g, 98)
    sim.advance(2 * STEP)
    const [, b, , speed] = sim.current[0]
    assert.ok(speed > 0)
    sim.setFriction(pivot ? 'pivotDryFriction' : 'jointDryFriction', 99)
    assert.equal(sim.current[0][3], speed)
    // Anche se la gravità aiuta la mano, la decelerazione è almeno
    // (D − G − 60 N × braccio) / I. Le due aste da 1 m sono allineate.
    const arm = pivot ? 2 : 1
    const inertia = mass * (pivot ? 5 : 1)
    const gravity = mass * g * (pivot ? 3 : 1)
    const braking = (0.8 * 9.801 * 9 - 60) * arm - gravity
    sim.advance(speed * inertia / braking + STEP)
    assert.ok(sim.atRest && sim.grip && !sim.locked)
    const stopped = sim.current[0]
    assert.ok(stopped[1] > b)
    sim.advance(1)
    assert.deepEqual(sim.current[0], stopped)
  }
})

test('quiete o lento scorrimento e tenuta in Live agli estremi dei parametri', () => {
  for (const m1 of [0.5, 2]) for (const m2 of [0.5, 2]) {
    for (const l1 of [0.75, 1.5]) for (const l2 of [0.75, 1.5]) {
      for (const g of [1, 12]) {
        const sim = experiment(50, 50, { m1, m2, l1, l2, g, pivotDryFriction: 50, jointDryFriction: 50 })
        sim.running = true
        let prev = energy(sim.current[0], sim.params)
        for (let i = 0; i < 45 / STEP && !sim.atRest; i++) {
          sim.advance(STEP)
          const e = energy(sim.current[0], sim.params)
          assert.ok(e <= prev + 1e-10)
          prev = e
        }
        // A g = 1, S₂ = 0,45 L₂ basta per la posa iniziale di −10°.
        // I casi in cui anche il perno tiene restano fermi fin dall'inizio.
        const torque = (m1 + m2) * l1 * Math.sin(START[0]) + m2 * l2 * Math.sin(START[1])
        if (g === 1 && Math.abs(torque) > 0.45 * (l1 + l2)) {
          assert.deepEqual(sim.stickAngles[0], [null, null])
          const [, , u, v] = sim.current[0]
          assert.ok(u < 0 && u > -0.005)
          assert.ok(v > 0 && v < 0.002)
          sim.advance(1)
          const [, , nextU, nextV] = sim.current[0]
          assert.ok(u < nextU && nextU < 0)
          assert.ok(v - u > nextV - nextU && nextV - nextU > 0)
        } else {
          assert.ok(sim.atRest)
          if (g === 1) assert.deepEqual(sim.current[0], [...START, 0, 0])
        }
        sim.setLive(true)
        sim.setFriction('jointFriction', 99)
        sim.setFriction('pivotFriction', 99)
        sim.setFriction('pivotDryFriction', 99)
        sim.setFriction('jointDryFriction', 99)
        sim.grab(1, { x: 1, y: l1 + l2 })
        sim.advance(0.1)
        // Su entrambi i giunti la soglia è almeno 9,801 × 9 N per il braccio.
        assert.ok(sim.atRest && sim.grip)
        assert.deepEqual(sim.current[0], [0, 0, 0, 0])
      }
    }
  }
})

function checkFrictionSettings(combined) {
  const settings = [0, 1, 50, 99, 100]
  for (const pivot of settings) for (const joint of settings) {
    for (const m1 of [0.5, 2]) for (const m2 of [0.5, 2]) {
      for (const l1 of [0.75, 1.5]) for (const l2 of [0.75, 1.5]) {
        for (const g of [1, 12]) {
          let reference
          for (const hz of [30, 60, 120]) {
            const sim = experiment(pivot, joint, {
              m1, m2, l1, l2, g, pivotDryFriction: combined ? pivot : 0, jointDryFriction: combined ? joint : 0
            })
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
}

test('25 combinazioni di attrito, estremi dei parametri e frequenze di disegno',
  () => checkFrictionSettings(false))
test('25 combinazioni con attrito secco, estremi dei parametri e frequenze di disegno',
  () => checkFrictionSettings(true))
