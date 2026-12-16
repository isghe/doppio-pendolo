import { DEG, STEP, START, DEFAULTS, adhesion, integrate, jointLocked, lockJoint, pivotLocked, positions } from './physics.js'

const SAMPLE_STEPS = 4
export const MAX_POINTS = 300

export class Simulation {
  constructor({ maxElapsedMs = Infinity } = {}) {
    this.maxElapsedMs = maxElapsedMs
    this.live = false
    this.params = DEFAULTS
    this.speed = 1
    this.compare = false
    this.delta = 0.01
    this.reset(START)
  }

  setLive(live) {
    if (this.live === live) return
    this.live = live
    if (live) {
      const { params, initial, compare, delta } = this
      this.preparation = { params, initial, compare, delta }
      this.compare = false
    } else {
      Object.assign(this, this.preparation)
      this.preparation = null
    }
    this.reset()
  }

  get pivotLocked() {
    return pivotLocked(this.params)
  }

  get jointLocked() {
    return jointLocked(this.params)
  }

  get locked() {
    return this.pivotLocked && this.jointLocked
  }

  get atRest() {
    return !this.locked && this.stickAngles.every(([pivot, bend]) =>
      (pivot !== null || this.pivotLocked) && (bend !== null || this.jointLocked))
  }

  updateAdhesion() {
    this.stickAngles = this.current.map((state, i) =>
      adhesion(state, this.params, this.grip, this.stickAngles[i]))
  }

  setFriction(key, value) {
    if (this.params[key] === value) return
    const wasPivotLocked = this.pivotLocked
    const wasJointLocked = this.jointLocked
    const wasLocked = wasPivotLocked && wasJointLocked
    this.params = { ...this.params, [key]: value }
    if ((!wasPivotLocked && this.pivotLocked) || (!wasJointLocked && this.jointLocked)) {
      this.current = this.current.map(state => lockJoint(state, this.params))
      this.lockAngles = this.current.map(state => state.slice(0, 2))
      if (this.grip && !this.canGrab(this.grip.index)) this.grip = null
    }
    this.updateAdhesion()
    if (this.locked && !wasLocked) {
      this.resumeAfterUnlock = this.running
      this.running = false
      this.lastUpdate = null
    } else if (wasLocked && !this.locked) {
      this.running = this.resumeAfterUnlock
      this.resumeAfterUnlock = false
    }
  }

  canGrab(index) {
    if (!this.live || this.locked) return false
    return index === 1 || (index === 0 && !this.pivotLocked)
  }

  grab(index, target) {
    if (!this.canGrab(index)) return
    this.grip = { index, target, start: this.steps }
    this.updateAdhesion()
    this.running = true
  }

  moveTarget(target) {
    if (!this.grip) return
    this.grip.target = target
    this.updateAdhesion()
  }

  release() {
    this.grip = null
    this.updateAdhesion()
  }

  states([a, b]) {
    const states = [[a, b, 0, 0]]
    if (this.compare) states.push([a, b + this.delta * DEG, 0, 0])
    return states
  }

  reset(angles = this.initial) {
    this.grip = null
    this.lastUpdate = null
    this.initial = this.live ? [0, 0] : angles.slice(0, 2)
    this.current = this.states(this.initial)
    this.lockAngles = this.current.map(state => state.slice(0, 2))
    this.stickAngles = this.current.map(state => adhesion(state, this.params))
    this.resumeAfterUnlock = false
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

  // Eventi e fotogrammi condividono la stessa linea temporale, in millisecondi.
  // Prima di cambiare bersaglio si integra fino al tempo dell'evento.
  advanceTo(timestamp) {
    if (!this.running) return
    if (this.lastUpdate !== null) {
      if (timestamp <= this.lastUpdate) return
      const elapsedMs = Math.min(timestamp - this.lastUpdate, this.maxElapsedMs)
      this.advance(elapsedMs / 1000)
    }
    this.lastUpdate = timestamp
  }

  finishGesture() {
    // Anche un gesto più breve di un passo deve produrre una risposta.
    if (this.grip && this.steps === this.grip.start && this.running) {
      this.advance((1 - this.remainder) * STEP / this.speed)
    }
    this.release()
  }

  advance(seconds) {
    if (!this.running || this.locked) return
    this.remainder += seconds * this.speed / STEP
    const count = Math.floor(this.remainder + 1e-9)
    this.remainder -= count
    for (let i = 0; i < count; i++) {
      this.steps++
      if (this.grip?.velocity) {
        const { target, velocity } = this.grip
        target.x += velocity.x * STEP
        target.y += velocity.y * STEP
      }
      // Due sottopassi per limitare la deriva energetica anche con masse molto diverse.
      this.current = this.current.map((state, index) => {
        const angles = this.lockAngles[index]
        const mid = integrate(state, this.params, STEP / 2, this.grip, angles, this.stickAngles[index])
        const end = integrate(mid.state, this.params, STEP / 2, this.grip, angles, mid.angles)
        this.stickAngles[index] = end.angles
        return end.state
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
