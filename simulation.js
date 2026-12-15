import { DEG, STEP, START, DEFAULTS, positions, step } from './physics.js'

const SAMPLE_STEPS = 4
const MAX_POINTS = 300

export class Simulation {
  constructor() {
    this.params = DEFAULTS
    this.speed = 1
    this.compare = false
    this.delta = 0.01
    this.reset(START)
  }

  states([a, b]) {
    const states = [[a, b, 0, 0]]
    if (this.compare) states.push([a, b + this.delta * DEG, 0, 0])
    return states
  }

  reset(angles = this.initial) {
    this.initial = angles.slice(0, 2)
    this.current = this.states(this.initial)
    this.trails = this.current.map(() => [])
    this.steps = 0
    this.remainder = 0
    this.running = false
  }

  get time() {
    return this.steps * STEP
  }

  get distance() {
    if (!this.compare) return 0
    const [a, b] = this.current.map(state => positions(state, this.params)[1])
    return Math.hypot(a.x - b.x, a.y - b.y)
  }

  advance(seconds) {
    if (!this.running) return
    this.remainder += seconds * this.speed / STEP
    const count = Math.floor(this.remainder + 1e-9)
    this.remainder -= count
    for (let i = 0; i < count; i++) {
      this.steps++
      // Due sottopassi per limitare la deriva energetica anche con masse molto diverse.
      this.current = this.current.map(state => {
        const mid = step(state, this.params, STEP / 2)
        return step(mid, this.params, STEP / 2)
      })
      if (this.steps % SAMPLE_STEPS === 0) {
        this.current.forEach((state, index) => {
          const trail = this.trails[index]
          if (trail.length === MAX_POINTS) trail.shift()
          trail.push(positions(state, this.params)[1])
        })
      }
    }
  }
}
