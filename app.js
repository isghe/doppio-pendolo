import { DEG, START, DEFAULTS, project } from './physics.js'
import { Simulation } from './simulation.js'
import { View } from './canvas.js'

const $ = selector => document.querySelector(selector)
const canvas = $('canvas')
const view = new View(canvas)
// Dopo una sospensione si recupera al massimo un quarto di secondo di moto.
const sim = new Simulation({ maxElapsedMs: 250 })
const decimal = new Intl.NumberFormat('it-IT', { useGrouping: false, maximumSignificantDigits: 17 })
const MIN_DELTA_DEG = 1e-9
const angles = [...document.querySelectorAll('.angle')]
const angleValues = angles.map(button => button.querySelector('span'))
const hint = $('.hint')
const time = $('#time')
const distance = $('#distance')
const guide = $('dialog')
const fields = [...document.querySelectorAll('form input')]
const sliders = document.querySelectorAll('.friction input[type="range"]')
const status = $('#status')
const warning = $('#simulation-error')
let selected = -1
let resumeOnCancel = false
let gesture = null
let preview = null
let frame = null
// Una pausa può arrivare prima del primo passo fisico, con il tempo ancora a zero.
let started = false
const heldKeys = new Set()

function number(value, digits = 2) {
  return String(Number(value.toFixed(digits))).replace('.', ',')
}

function draw() {
  view.draw(sim, selected, preview, $('#trail').checked)
  const motion = sim.atRest ? 'In quiete' : 'In moto'
  const label = sim.locked ? 'Perni bloccati' : sim.running ? motion :
    started ? 'In pausa' : sim.live ? 'In attesa' : 'Pronto'
  if (status.textContent !== label) status.textContent = label
  hint.hidden = sim.running || (started && selected < 0) ||
    (!sim.live && view.lowest > view.height - 65)
  time.textContent = sim.time.toFixed(2).replace('.', ',') + ' s'
  if (sim.compare) {
    const d = preview ? sim.params.l2 * 2 * Math.abs(Math.sin(sim.delta * DEG / 2)) : sim.distance
    if (d > 0 && d < 0.000005) distance.textContent = '<0,01 mm'
    else distance.textContent = d < 0.01 ? number(d * 1000) + ' mm' : number(d, 3) + ' m'
  }
  angleValues.forEach((span, i) => {
    const a = (preview ?? sim.current[0])[i]
    const degrees = Math.atan2(Math.sin(a), Math.cos(a)) / DEG
    span.textContent = number(degrees, sim.running ? 1 : 2) + '°'
  })
  if (sim.running) {
    const description = sim.grip ? 'Presa sulla massa ' + (sim.grip.index + 1) : 'Pendolo ' + motion.toLowerCase()
    const text = description + '. Metti in pausa per leggere gli angoli.'
    if (canvas.getAttribute('aria-label') !== text) canvas.setAttribute('aria-label', text)
  } else {
    const readings = angleValues.map((span, i) => 'Massa ' + (i + 1) + ' a ' + span.textContent)
    if (sim.compare) readings.push('Distanza tra le masse terminali ' + distance.textContent)
    if (sim.pivotLocked) readings.push('Perno superiore bloccato')
    if (sim.jointLocked) readings.push('Cerniera centrale bloccata')
    if (!sim.live) readings.push('Usa le frecce sui controlli degli angoli per ruotare le aste')
    else if (!sim.locked) readings.push('Tieni premute le frecce sul controllo della massa mobile per tirarla')
    canvas.setAttribute('aria-label', readings.join('. ') + '.')
  }
}

// Le regolazioni e il ripristino sostituiscono gli array della simulazione.
// Conserviamo i riferimenti precedenti se il calcolo dell'aderenza fallisce.
function calculate(action, { settings = false } = {}) {
  const previous = settings ? { ...sim } : null
  try {
    action()
    return true
  } catch (cause) {
    console.error('Errore di calcolo del pendolo', cause)
    if (previous) Object.assign(sim, previous)
    sim.running = false
    sim.resumeAfterUnlock = false
    sim.grip = null
    clearSelection()
    warning.hidden = false
    refresh()
    return false
  }
}

function advanceTo(timestamp) {
  return calculate(() => sim.advanceTo(timestamp))
}

function tick(timestamp) {
  frame = null
  if (!sim.running || document.hidden) return
  if (!advanceTo(timestamp)) return
  draw()
  frame = requestAnimationFrame(tick)
}

function hintText() {
  if (sim.live) {
    if (sim.locked) return 'Riduci l’attrito di un perno per sbloccarlo'
    if (!sim.canGrab(0)) return 'Trascina la massa arancione e lasciala andare'
    return 'Trascina una massa e lasciala andare'
  }
  if (selected >= 0) return 'Indica la destinazione di ' + (selected ? 'm₂' : 'm₁') + ' o premi Esc'
  return 'Trascina le masse per cambiare la posizione iniziale'
}

function refresh() {
  const running = sim.running
  if (running) {
    started = true
    warning.hidden = true
  }
  const waiting = sim.live && !started
  $('#experiment').classList.toggle('live', sim.live)
  $('#experiment').classList.toggle('running', running)
  $('#prepare').setAttribute('aria-pressed', !sim.live)
  $('#live').setAttribute('aria-pressed', sim.live)
  $('#play').hidden = waiting
  $('#play').disabled = sim.locked
  $('#pivot-lock').hidden = !sim.pivotLocked
  $('#joint-lock').hidden = !sim.jointLocked
  $('#play span').textContent = running ? 'Pausa' : started ? 'Riprendi' : 'Avvia'
  $('#hint').textContent = hintText()
  angles.forEach((button, i) => {
    button.disabled = sim.live && !sim.canGrab(i)
    button.setAttribute('aria-pressed', selected === i || sim.grip?.index === i)
    button.title = button.disabled ? 'Massa bloccata' :
      sim.live ? 'Tieni premute le frecce per tirare' : 'Seleziona e ruota con le frecce'
    button.setAttribute('aria-label', 'Massa ' + (i + 1) + '. ' + button.title)
  })
  $('#compare').hidden = sim.live
  $('.legend').hidden = !sim.compare
  $('#legendB').textContent = 'B · θ₂ ' + (sim.delta >= 0 ? '+' : '') + decimal.format(sim.delta) + '°'
  $('#compare').setAttribute('aria-pressed', sim.compare)
  $('#compare span').textContent = sim.compare ? 'Termina confronto' : 'Confronta'
  $('#difference').hidden = !sim.compare
  canvas.style.cursor = sim.grip ? 'grabbing' : running ? 'pointer' : selected < 0 ? 'default' : 'crosshair'
  if (!running || document.hidden) {
    cancelAnimationFrame(frame)
    frame = null
    sim.lastUpdate = null
  } else if (frame === null) {
    frame = requestAnimationFrame(tick)
  }
  draw()
}

function clearSelection() {
  const pointer = gesture?.id
  selected = -1
  preview = null
  gesture = null
  heldKeys.clear()
  if (pointer !== undefined && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer)
}

function endLive(timestamp) {
  if (!sim.live || (!gesture && !sim.grip)) return true
  if (!advanceTo(timestamp) || !calculate(() => sim.finishGesture())) return false
  clearSelection()
  refresh()
  return true
}

function cancel(timestamp) {
  if (sim.live) return endLive(timestamp)
  if (selected < 0) return
  sim.running = resumeOnCancel && !sim.locked
  clearSelection()
  refresh()
}

function select(index) {
  if (selected < 0) resumeOnCancel = sim.running
  sim.running = false
  selected = index
  refresh()
}

function reset(initial, changes = {}) {
  if (!calculate(() => {
    Object.assign(sim, changes)
    sim.reset(initial)
  }, { settings: true })) return false
  clearSelection()
  started = false
  warning.hidden = true
  refresh()
  return true
}

function updateFriction(field) {
  const text = field.value + '%'
  $('#' + field.id + '-value').value = text
  field.setAttribute('aria-valuetext', field.value === '100' ? '100%, giunto bloccato' : text)
}

function changeFriction(event) {
  const field = event.currentTarget
  if (!advanceTo(event.timeStamp) ||
      !calculate(() => sim.setFriction(field.id, field.valueAsNumber), { settings: true })) {
    field.value = sim.params[field.id]
    return
  }
  if (sim.live && ((gesture && !sim.canGrab(gesture.hit)) || (heldKeys.size && !sim.grip))) {
    clearSelection()
  }
  updateFriction(field)
  refresh()
}

function showParams() {
  for (const field of fields) {
    const value = field.id === 'delta' ? sim.delta : sim.params[field.id]
    field.value = decimal.format(value)
    error(field, '')
  }
  for (const slider of sliders) {
    slider.value = sim.params[slider.id]
    updateFriction(slider)
  }
}

function setMode(live) {
  if (sim.live === live) return true
  if (!calculate(() => sim.setLive(live), { settings: true })) return false
  clearSelection()
  started = false
  warning.hidden = true
  showParams()
  refresh()
  return true
}

$('#live').onclick = () => setMode(true)
$('#prepare').onclick = () => setMode(false)

canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !event.isPrimary || gesture || heldKeys.size) return
  const point = view.pointer(event)
  const hit = view.hit(point)
  const running = sim.running
  if (running && (hit < 0 || (sim.live && !sim.canGrab(hit)))) {
    gesture = { id: event.pointerId, point, pauseOnly: true }
    canvas.setPointerCapture(event.pointerId)
    return
  }
  if (sim.live) {
    if (!sim.canGrab(hit)) return
    const center = view.points[hit]
    gesture = { id: event.pointerId, point, hit, dx: point.x - center.x, dy: point.y - center.y }
    canvas.setPointerCapture(event.pointerId)
    return
  }
  const destination = selected >= 0
  if (!destination && hit < 0) return
  if (!destination) select(hit)
  canvas.setPointerCapture(event.pointerId)
  gesture = { id: event.pointerId, point, destination, running }
})

function pull(point, timestamp) {
  const target = view.world({ x: point.x - gesture.dx, y: point.y - gesture.dy })
  if (!advanceTo(timestamp)) return
  if (sim.grip) {
    calculate(() => sim.moveTarget(target))
  } else {
    if (!calculate(() => sim.grab(gesture.hit, target)) || !advanceTo(timestamp)) return
    refresh()
  }
}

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
    const hit = view.hit(p)
    const movable = sim.live ? sim.canGrab(hit) : hit >= 0
    canvas.style.cursor = selected >= 0 ? 'crosshair' : movable ? 'grab' : sim.running ? 'pointer' : 'default'
    return
  }
  if (gesture.id !== event.pointerId) return
  if (preview || sim.grip || Math.hypot(p.x - gesture.point.x, p.y - gesture.point.y) >= 4) {
    if (gesture.pauseOnly) return clearSelection()
    if (sim.live) return pull(p, event.timeStamp)
    canvas.style.cursor = 'grabbing'
    move(p)
  }
})

canvas.addEventListener('pointerup', event => {
  if (gesture?.id !== event.pointerId) return
  const p = view.pointer(event)
  const dragged = preview || sim.grip || Math.hypot(p.x - gesture.point.x, p.y - gesture.point.y) >= 4
  if (!dragged && (sim.running || gesture.running)) {
    clearSelection()
    sim.running = false
    refresh()
    return
  }
  if (gesture.pauseOnly) return clearSelection()
  if (sim.live) {
    if (dragged) pull(p, event.timeStamp)
    endLive(event.timeStamp)
    return
  }
  if (dragged || gesture.destination) {
    move(p)
    reset(preview)
  } else {
    gesture = null
  }
})

for (const type of ['pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, event => {
    if (gesture?.id !== event.pointerId) return
    if (gesture.pauseOnly) clearSelection()
    else cancel(event.timeStamp)
  })
}

function steer(index, event) {
  if (gesture || !sim.canGrab(index)) return
  if (!advanceTo(event.timeStamp)) return
  if (event.type === 'keydown') heldKeys.add(event.key)
  else heldKeys.delete(event.key)
  if (!heldKeys.size) return endLive(event.timeStamp)
  const x = Number(heldKeys.has('ArrowRight')) - Number(heldKeys.has('ArrowLeft'))
  const y = Number(heldKeys.has('ArrowDown')) - Number(heldKeys.has('ArrowUp'))
  if (!sim.grip) {
    const p = view.world(view.points[index])
    if (!calculate(() => sim.grab(index, { x: p.x + 0.05 * x, y: p.y + 0.05 * y }))) return
    if (!advanceTo(event.timeStamp)) return
    refresh()
  }
  sim.grip.velocity = { x: 1.5 * x, y: 1.5 * y }
}

angles.forEach((button, i) => {
  button.onclick = () => {
    if (sim.live) button.focus()
    else if (selected === i) cancel()
    else select(i)
  }
  button.onkeydown = event => {
    const direction = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key]
    if (!direction) return
    event.preventDefault()
    if (sim.live) {
      if (!event.repeat) steer(i, event)
      return
    }
    const next = sim.current[0].slice(0, 2)
    next[i] += direction * DEG * (event.shiftKey ? 10 : 1)
    reset(next)
  }
  button.onkeyup = event => {
    if (sim.live && heldKeys.has(event.key)) steer(i, event)
  }
  button.onblur = event => {
    if (heldKeys.size) endLive(event.timeStamp)
  }
})

$('#play').onclick = event => {
  if (!endLive(event.timeStamp)) return
  clearSelection()
  sim.running = !sim.running
  refresh()
}
$('#reset').onclick = () => reset()
$('#trail').onchange = draw
for (const button of document.querySelectorAll('[data-speed]')) {
  button.onclick = event => {
    if (!advanceTo(event.timeStamp)) return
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
  if (example && !setMode(false)) return
  const initial = example ? [10 * DEG, 10 * DEG] : START
  if (reset(initial, { params: DEFAULTS, delta: 0.01, compare: example })) showParams()
}

for (const slider of sliders) slider.oninput = changeFriction
for (const field of fields) field.oninput = () => error(field, '')
$('form').onsubmit = event => {
  event.preventDefault()
  const params = { ...sim.params }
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
    } else if (field.id === 'delta') {
      // Controlla il testo anche quando la conversione di uno scarto minuscolo restituisce zero.
      if (Math.abs(value) < MIN_DELTA_DEG && /[1-9]/.test(raw)) {
        error(field, 'Usa 0° o uno scarto di almeno ' + decimal.format(MIN_DELTA_DEG) + '° in valore assoluto.')
        invalid ??= field
      } else {
        delta = value || 0
      }
    } else params[field.id] = value
  }
  if (invalid) return invalid.focus()
  reset(undefined, { params, delta })
}

$('#defaults').onclick = () => defaults(false)
$('#compare').onclick = () => {
  if (!reset(undefined, { compare: !sim.compare })) return
  $('#delta').value = decimal.format(sim.delta)
  error($('#delta'), '')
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
  if (selected >= 0 || gesture || sim.grip) cancel(event.timeStamp)
  else if ($('.large')) expand()
})
$('#help').onclick = () => guide.showModal()
$('#close').onclick = () => guide.close()
$('#example').onclick = () => {
  guide.close()
  defaults(true)
}
window.addEventListener('blur', event => endLive(event.timeStamp))
document.addEventListener('visibilitychange', event => {
  if (document.hidden) endLive(event.timeStamp)
  refresh()
})
function resize() {
  view.resize()
  draw()
}
new ResizeObserver(resize).observe(canvas)
refresh()
