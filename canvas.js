import { positions } from './physics.js'
import { MAX_POINTS } from './simulation.js'

const turn = Math.PI * 2

export class View {
  constructor(canvas) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.resize()
  }

  resize() {
    this.width = this.canvas.clientWidth
    this.height = this.canvas.clientHeight
    const ratio = window.devicePixelRatio || 1
    this.canvas.width = Math.round(this.width * ratio)
    this.canvas.height = Math.round(this.height * ratio)
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    const style = getComputedStyle(this.canvas)
    const palette = ['blue', 'orange', 'guide', 'rod', 'surface', 'ink', 'accent',
      'marker', 'locked-pivot', 'mass-shadow']
    this.color = Object.fromEntries(palette.map(name => [name, style.getPropertyValue('--' + name).trim()]))
  }

  pointer(event) {
    const rect = this.canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  hit(point) {
    const distances = this.points.map(p => Math.hypot(p.x - point.x, p.y - point.y))
    const nearest = Math.min(...distances)
    return nearest <= Math.max(this.radius + 6, 24) ? distances.indexOf(nearest) : -1
  }

  screen(point) {
    return { x: this.origin.x + point.x * this.scale, y: this.origin.y + point.y * this.scale }
  }

  world(point) {
    return { x: (point.x - this.origin.x) / this.scale, y: (point.y - this.origin.y) / this.scale }
  }

  draw(sim, selected, preview, showTrail) {
    const { ctx, width, height, color } = this
    const compact = width < 550
    const short = height < 360
    const margin = short ? (sim.live ? 28 : 18) : compact ? 26 : 40
    const top = sim.compare ? (short ? 83 : compact ? 86 : 105) : 0
    const reach = Math.min(width, height - top) / 2 - margin
    this.scale = Math.max(12, reach) / (sim.params.l1 + sim.params.l2)
    this.origin = { x: width / 2, y: (height + top) / 2 }
    this.radius = Math.max(8, Math.min(20, this.scale * 0.18))
    const states = preview ? sim.states(preview) : sim.current
    const bodies = states.map(state => positions(state, sim.params).map(p => this.screen(p)))
    this.points = bodies[0]
    this.lowest = Math.max(...bodies.flat().map(p => p.y)) + this.radius
    const [first, second] = this.points
    const pivot = this.origin
    ctx.clearRect(0, 0, width, height)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    const circle = (p, r, fill, stroke, weight = 1) => {
      ctx.beginPath()
      ctx.arc(p.x, p.y, r, 0, turn)
      if (fill) {
        ctx.fillStyle = fill
        ctx.fill()
      }
      if (stroke) {
        ctx.strokeStyle = stroke
        ctx.lineWidth = weight
        ctx.stroke()
      }
    }
    const line = (points, stroke, weight) => {
      ctx.beginPath()
      ctx.moveTo(points[0].x, points[0].y)
      for (const p of points.slice(1)) ctx.lineTo(p.x, p.y)
      ctx.strokeStyle = stroke
      ctx.lineWidth = weight
      ctx.stroke()
    }

    // Il lucchetto sostituisce il punto centrale, senza occupare spazio accanto alla massa.
    const lock = (p, radius) => {
      ctx.save()
      ctx.translate(p.x, p.y)
      const size = radius / 10
      ctx.scale(size, size)
      ctx.strokeStyle = ctx.fillStyle = color.marker
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(0, -2, 3.2, Math.PI, turn)
      ctx.stroke()
      ctx.fillRect(-5, -2, 10, 8)
      ctx.restore()
    }

    if (showTrail && !preview) {
      sim.trails.forEach((trail, index) => {
        for (let i = 0; i + 1 < trail.length; i += 10) {
          ctx.globalAlpha = 0.08 + 0.82 * (MAX_POINTS - trail.length + i) / MAX_POINTS
          line(trail.slice(i, i + 11).map(p => this.screen(p)), index ? color.blue : color.orange, 2.4)
        }
      })
      ctx.globalAlpha = 1
    }

    ctx.setLineDash([4, 6])
    if (!sim.live && !sim.running && (!sim.time || selected >= 0)) {
      for (const [i, center] of [pivot, first].entries()) {
        const radius = (i ? sim.params.l2 : sim.params.l1) * this.scale
        const hue = i ? color.orange : color.blue
        const active = selected === i
        ctx.globalAlpha = active ? 0.95 : 0.38
        circle(center, radius, null, hue, active ? 1.8 : 1.2)
      }
      ctx.globalAlpha = 1
    }
    if (!sim.running) line([pivot, { x: pivot.x, y: pivot.y + reach }], color.guide, 1.3)
    ctx.setLineDash([])

    const r = this.radius
    line([pivot, first, second], color.rod, Math.max(3, r * 0.31))
    if (sim.compare) {
      ctx.setLineDash([7, 6])
      line([pivot, ...bodies[1]], color.accent, 3)
      ctx.setLineDash([])
      for (const p of bodies[1]) circle(p, r * 0.8, color.surface, color.accent, 3)
    }
    if (sim.params.pivotFriction === 100) {
      const radius = Math.max(10, r * 0.76)
      circle(pivot, radius, color['locked-pivot'], color.surface, 2)
      lock(pivot, radius)
    } else {
      circle(pivot, r * 0.77, color.surface, color.guide, 1.4)
      circle(pivot, r * 0.48, color.rod)
      circle(pivot, r * 0.16, color.surface)
    }

    if (sim.grip) {
      const { index, target } = sim.grip
      const tip = this.screen(target)
      const hue = index ? color.orange : color.blue
      ctx.setLineDash([4, 5])
      line([this.points[index], tip], hue, 1.8)
      ctx.setLineDash([])
      circle(tip, 4, color.surface, hue, 2)
    }

    for (const [index, p] of this.points.entries()) {
      const hue = index ? color.orange : color.blue
      if (selected === index || sim.grip?.index === index) circle(p, r + 6, null, hue, 2)
      ctx.save()
      ctx.shadowColor = color['mass-shadow']
      ctx.shadowBlur = 7
      ctx.shadowOffsetY = 3
      circle(p, r + 2, color.surface)
      ctx.restore()
      circle(p, r, hue)
      if (index === 0 && sim.params.jointFriction === 100) lock(p, r)
      else circle(p, r * 0.26, color.marker)
    }

    if ((!sim.running && !sim.time) || selected >= 0) {
      for (const [index, p] of this.points.entries()) {
        const left = p.x < pivot.x
        const size = Math.max(14, r * 1.1)
        const other = this.points[1 - index]
        const side = left ? -1 : 1
        const x = p.x + side * (r + size * 1.25)
        const above = x < size || x > width - size ||
          (Math.abs(other.y - p.y) < r + size && (other.x - p.x) * side > 0)
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.font = 'italic 600 ' + size + 'px Georgia, serif'
        ctx.lineWidth = 5
        ctx.strokeStyle = color.surface
        ctx.fillStyle = color.ink
        const label = index ? 'm₂' : 'm₁'
        const tx = above ? p.x : x
        const ty = above ? p.y - r - size : p.y
        ctx.strokeText(label, tx, ty)
        ctx.fillText(label, tx, ty)
      }
    }
  }
}
