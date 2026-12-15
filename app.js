import { DEG, START, DEFAULTS, project } from './physics.js'
import { Simulation } from './simulation.js'
import { View } from './canvas.js'

const $ = selector => document.querySelector(selector)
const canvas = $('canvas')
const view = new View(canvas)
const sim = new Simulation()
const angles = [...document.querySelectorAll('.angle')]
const angleValues = angles.map(button => button.querySelector('span'))
const hint = $('.hint')
const time = $('#time')
const distance = $('#distance')
const guide = $('dialog')
const fields = [...document.querySelectorAll('form input')]
let selected = -1
let resumeOnCancel = false
let gesture = null
let preview = null
let lastFrame = null
let frame = null

function number(value, digits = 2) {
  return String(Number(value.toFixed(digits))).replace('.', ',')
}

function draw() {
  view.draw(sim, selected, preview, $('#trail').checked)
  hint.hidden = sim.running || (sim.time > 0 && selected < 0) ||
    view.lowest > view.height - 65
  time.textContent = sim.time.toFixed(2).replace('.', ',') + ' s'
  if (sim.compare) {
    const d = preview ? sim.params.l2 * 2 * Math.abs(Math.sin(sim.delta * DEG / 2)) : sim.distance
    distance.textContent = d < 0.01 ? number(d * 1000) + ' mm' : number(d, 3) + ' m'
  }
  angleValues.forEach((span, i) => {
    const a = (preview ?? sim.current[0])[i]
    const degrees = Math.atan2(Math.sin(a), Math.cos(a)) / DEG
    span.textContent = number(degrees, sim.running ? 1 : 2) + '°'
  })
  if (!sim.running) {
    const readings = angleValues.map((span, i) => 'Massa ' + (i + 1) + ' a ' + span.textContent)
    if (sim.compare) readings.push('Distanza tra le masse terminali ' + distance.textContent)
    canvas.setAttribute('aria-label', readings.join('. ') + '. Usa le frecce sui controlli degli angoli per ruotare le aste.')
  } else if (lastFrame === null) {
    canvas.setAttribute('aria-label', 'Pendolo in moto. Metti in pausa per leggere gli angoli.')
  }
}

function tick(timestamp) {
  frame = null
  if (!sim.running || document.hidden) return
  if (lastFrame !== null) sim.advance((timestamp - lastFrame) / 1000)
  lastFrame = timestamp
  draw()
  frame = requestAnimationFrame(tick)
}

function refresh() {
  const running = sim.running
  $('#experiment').classList.toggle('running', running)
  $('#status').textContent = running ? 'In moto' : sim.time ? 'In pausa' : 'Pronto'
  $('#play span').textContent = running ? 'Pausa' : sim.time ? 'Riprendi' : 'Avvia'
  $('#hint').textContent = selected >= 0
    ? 'Indica la destinazione di ' + (selected ? 'm₂' : 'm₁') + ' o premi Esc'
    : 'Trascina le masse per cambiare la posizione iniziale'
  angles.forEach((button, i) => button.setAttribute('aria-pressed', selected === i))
  $('.legend').hidden = !sim.compare
  $('#legendB').textContent = 'B · θ₂ ' + (sim.delta >= 0 ? '+' : '') + number(sim.delta, 6) + '°'
  $('#compare').setAttribute('aria-pressed', sim.compare)
  $('#compare span').textContent = sim.compare ? 'Termina confronto' : 'Confronta'
  $('#difference').hidden = !sim.compare
  canvas.style.cursor = selected < 0 ? 'default' : 'crosshair'
  if (!running || document.hidden) {
    cancelAnimationFrame(frame)
    frame = null
    lastFrame = null
  } else if (frame === null) {
    frame = requestAnimationFrame(tick)
  }
  draw()
}

function clearSelection() {
  selected = -1
  preview = null
  gesture = null
}

function cancel() {
  if (selected < 0) return
  sim.running = resumeOnCancel
  clearSelection()
  refresh()
}

function select(index) {
  if (selected < 0) resumeOnCancel = sim.running
  sim.running = false
  selected = index
  refresh()
}

function reset(initial) {
  clearSelection()
  sim.reset(initial)
  refresh()
}

canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !event.isPrimary || gesture) return
  const point = view.pointer(event)
  const hit = view.hit(point)
  const destination = selected >= 0
  if (!destination && hit < 0) return
  if (!destination) select(hit)
  canvas.setPointerCapture(event.pointerId)
  gesture = { id: event.pointerId, point, destination }
})

function move(point) {
  const center = selected === 0 ? view.origin : view.points[0]
  // Gli eventi del puntatore possono arrotondare le coordinate al pixel intero.
  if (Math.hypot(point.x - center.x, point.y - center.y) < 1.5) point = center
  preview = project(preview ?? sim.current[0], selected, center, point)
  draw()
}

canvas.addEventListener('pointermove', event => {
  const p = view.pointer(event)
  if (!gesture) {
    canvas.style.cursor = selected >= 0 ? 'crosshair' : view.hit(p) >= 0 ? 'grab' : 'default'
    return
  }
  if (gesture.id !== event.pointerId) return
  if (preview || Math.hypot(p.x - gesture.point.x, p.y - gesture.point.y) >= 4) {
    canvas.style.cursor = 'grabbing'
    move(p)
  }
})

canvas.addEventListener('pointerup', event => {
  if (gesture?.id !== event.pointerId) return
  const p = view.pointer(event)
  if (preview || gesture.destination || Math.hypot(p.x - gesture.point.x, p.y - gesture.point.y) >= 4) {
    move(p)
    reset(preview)
  } else {
    gesture = null
  }
})

for (const type of ['pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, event => {
    if (gesture?.id === event.pointerId) cancel()
  })
}

angles.forEach((button, i) => {
  button.onclick = () => selected === i ? cancel() : select(i)
  button.onkeydown = event => {
    const direction = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key]
    if (!direction) return
    event.preventDefault()
    const next = sim.current[0].slice(0, 2)
    next[i] += direction * DEG * (event.shiftKey ? 10 : 1)
    reset(next)
  }
})

$('#play').onclick = () => {
  clearSelection()
  sim.running = !sim.running
  refresh()
}
$('#reset').onclick = () => reset()
$('#trail').onchange = draw
for (const button of document.querySelectorAll('[data-speed]')) {
  button.onclick = () => {
    $('.speeds [aria-pressed=true]').setAttribute('aria-pressed', false)
    button.setAttribute('aria-pressed', true)
    sim.speed = Number(button.dataset.speed)
  }
}

function error(field, message) {
  field.setAttribute('aria-invalid', Boolean(message))
  $('#' + field.id + '-error').textContent = message
}

function defaults(example) {
  sim.params = DEFAULTS
  sim.delta = 0.01
  sim.compare = example
  for (const field of fields) {
    field.value = field.defaultValue
    error(field, '')
  }
  reset(example ? [10 * DEG, 10 * DEG] : START)
}

for (const field of fields) field.oninput = () => error(field, '')
$('form').onsubmit = event => {
  event.preventDefault()
  const params = {}
  let delta = sim.delta
  let invalid
  for (const field of fields) {
    if (field.id === 'delta' && !sim.compare) continue
    const raw = field.value.trim().replace(',', '.')
    const value = Number(raw)
    const min = Number(field.dataset.min)
    const max = Number(field.dataset.max)
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(raw) || !Number.isFinite(value) || value < min || value > max) {
      error(field, 'Da ' + number(min) + ' a ' + number(max))
      invalid ??= field
    } else if (field.id === 'delta') delta = value
    else params[field.id] = value
  }
  if (invalid) return invalid.focus()
  sim.params = params
  sim.delta = delta
  reset()
}

$('#defaults').onclick = () => defaults(false)
$('#compare').onclick = () => {
  sim.compare = !sim.compare
  $('#delta').value = number(sim.delta, 6)
  error($('#delta'), '')
  reset()
}
$('#theme').onclick = () => {
  const dark = document.documentElement.classList.toggle('dark')
  $('#theme').setAttribute('aria-pressed', dark)
  resize()
}
function expand() {
  const large = $('#experiment').classList.toggle('large')
  $('#expand').setAttribute('aria-pressed', large)
  $('#expand').title = large ? 'Riduci simulazione' : 'Espandi simulazione'
  $('aside').inert = large
  $('header').inert = large
}
$('#expand').onclick = expand
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || guide.open) return
  if (selected >= 0) cancel()
  else if ($('.large')) expand()
})
$('#help').onclick = () => guide.showModal()
$('#close').onclick = () => guide.close()
$('#example').onclick = () => {
  guide.close()
  defaults(true)
}
document.addEventListener('visibilitychange', refresh)
function resize() {
  view.resize()
  draw()
}
new ResizeObserver(resize).observe(canvas)
refresh()
