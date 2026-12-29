import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { after, before, describe, test } from 'node:test'
import { chromium, firefox } from 'playwright'

// Il sito è servito da una sottocartella su una porta libera, solo in locale.
const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml' }
const server = createServer(async (req, res) => {
  const file = req.url === '/demo/' ? 'index.html' : req.url.match(/^\/demo\/([a-z]+\.[a-z]+)$/)?.[1]
  const type = file && types[file.split('.')[1]]
  const data = type && await readFile(new URL('../' + file, import.meta.url)).catch(() => null)
  if (!data) return res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' }).end(data)
})

before(async () => {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
})
after(() => server.close())

// Individua la massa arancione ferma dai pixel, senza dipendere dalla scala del disegno.
async function secondMass(page) {
  return page.locator('canvas').evaluate(canvas => {
    const ctx = canvas.getContext('2d')
    const { width, height } = canvas
    const pixels = ctx.getImageData(0, 0, width, height).data
    const rgb = parseInt(getComputedStyle(canvas).getPropertyValue('--orange').trim().slice(1), 16)
    let x = 0, y = 0, count = 0
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] !== 255) continue
      if ((pixels[i] << 16 | pixels[i + 1] << 8 | pixels[i + 2]) !== rgb) continue
      x += (i / 4) % width
      y += Math.floor(i / 4 / width)
      count++
    }
    if (!count) throw new Error('Massa arancione assente')
    const box = canvas.getBoundingClientRect()
    return [box.left + x / count * box.width / width, box.top + y / count * box.height / height]
  })
}

async function waitForMotion(page) {
  const time = await page.textContent('#time')
  await page.waitForFunction(t => document.querySelector('#time').textContent !== t, time)
}

for (const engine of [chromium, firefox]) {
  const channel = engine === chromium ? process.env.PLAYWRIGHT_CHROMIUM_CHANNEL : undefined
  const name = channel || engine.name()
  describe(name, () => {
    let browser
    before(async () => {
      try {
        browser = await engine.launch({ channel })
      } catch (error) {
        const hint = channel
          ? 'Controlla PLAYWRIGHT_CHROMIUM_CHANNEL e l’installazione del browser selezionato.'
          : 'Se mancano i browser, esegui `npx playwright install chromium firefox`.'
        throw new Error('Impossibile avviare ' + name + '. ' + hint, { cause: error })
      }
    })
    after(async () => { await browser?.close() })

    async function openPage(t, width = 1366) {
      const page = await browser.newPage({ viewport: { width, height: 768 }, hasTouch: true })
      const errors = []
      page.on('pageerror', err => errors.push(err.message))
      page.on('response', r => { if (!r.ok()) errors.push(r.url()) })
      t.after(async () => {
        await page.close()
        assert.deepEqual(errors, [])
      })
      page.setDefaultTimeout(5000)
      await page.goto('http://127.0.0.1:' + server.address().port + '/demo/')
      await page.waitForFunction(() => document.querySelector('#angle1').textContent === '120°')
      return page
    }

    test('i pannelli entrano nella finestra da 1366×768 a 1920×1080 nei tre modi', async t => {
      const page = await openPage(t)
      const sizes = [[1366, 768], [1366, 800], [1366, 801], [1440, 900], [1920, 1080]]
      for (const mode of ['#prepare', '#compare', '#live']) {
        await page.click(mode)
        for (const [width, height] of sizes) {
          await page.setViewportSize({ width, height })
          const used = await page.evaluate(() => document.documentElement.scrollHeight)
          assert.ok(used <= height, mode + ' a ' + width + '×' + height + ' richiede ' + used + ' px')
        }
      }
    })

    test('Istruzioni e codice punta al README in una nuova scheda anche a 320 px', async t => {
      const page = await openPage(t, 320)
      const link = page.locator('header').getByRole('link', { name: /Istruzioni e codice/ })
      assert.match(await link.innerText(), /Istruzioni\s+e\s+codice/)
      assert.equal(await link.getAttribute('href'), 'https://github.com/isghe/doppio-pendolo#readme')
      assert.equal(await link.getAttribute('target'), '_blank')
      assert.match(await link.getAttribute('rel'), /\bnoopener\b/)
      assert.equal(await page.locator('dialog').count(), 0)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await link.click({ trial: true })
    })

    test('i cursori nella vista espansa riportano ai parametri', async t => {
      const page = await openPage(t)
      const expand = page.getByRole('button', { name: 'Espandi simulazione' })
      await expand.click()
      const settings = page.getByRole('button', { name: 'Mostra impostazioni' })
      assert.ok(await settings.locator('.settings use').isVisible())
      assert.ok(await settings.locator('.expand').isHidden())
      await settings.click()
      assert.ok(await expand.locator('.expand').isVisible())
      assert.ok(await expand.locator('.settings').isHidden())
      assert.ok(await page.getByRole('heading', { name: 'Parametri' }).isVisible())
    })

    test('il pulsante porta in vista i parametri solo se necessario, Esc conserva la posizione', async t => {
      const page = await openPage(t)
      const heading = page.getByRole('heading', { name: 'Parametri' })
      const sizes = [
        [844, 390], [320, 568], [360, 640], [568, 320], [390, 844], [414, 736],
        [768, 1024], [900, 700], [901, 700], [932, 430], [1366, 768]
      ]
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height })
        await page.evaluate(() => scrollTo(0, 0))
        await page.tap('#expand')
        await page.keyboard.press('Escape')
        assert.equal(await page.evaluate(() => scrollY), 0)
        const before = await heading.boundingBox()
        await page.tap('#expand')
        await page.getByRole('button', { name: 'Mostra impostazioni' }).tap()
        const box = await heading.boundingBox()
        assert.ok(box.y >= 0 && box.y + box.height <= height, `${width}×${height}: titolo a ${box.y} px`)
        if (before.y + before.height <= height) assert.equal(await page.evaluate(() => scrollY), 0)
      }
    })

    test('il confronto a 10° del README si prepara con le frecce', async t => {
      const page = await openPage(t)
      await page.click('#defaults')
      const first = page.locator('.m1 .angle')
      const second = page.locator('.m2 .angle')
      for (let i = 0; i < 11; i++) await first.press('Shift+ArrowLeft')
      for (let i = 0; i < 2; i++) await second.press('Shift+ArrowRight')
      await page.click('#compare')
      assert.equal(await page.textContent('#angle1'), '10°')
      assert.equal(await page.textContent('#angle2'), '10°')
      assert.equal(await page.inputValue('#delta'), '0,01')
    })

    test('un errore alla prima presa Live permette di riprovare senza Riprendi', async t => {
      const page = await openPage(t)
      await page.click('#live')
      await page.evaluate(async () => {
        const { Simulation } = await import('./simulation.js')
        const update = Simulation.prototype.updateAdhesion
        Simulation.prototype.updateAdhesion = function () {
          Simulation.prototype.updateAdhesion = update
          throw new Error('Errore di prova alla prima presa')
        }
      })
      const mass = page.locator('.m2 .angle')
      await mass.press('ArrowRight')
      assert.equal(await page.textContent('#status'), 'In attesa')
      assert.ok(await page.isHidden('#play'))
      assert.equal(await page.getByRole('alert').innerText(), 'Errore di calcolo. Riprova o premi Ripristina.')
      await mass.press('ArrowRight')
      await waitForMotion(page)
      assert.ok(await page.isHidden('#simulation-error'))
    })

    test('un errore durante la presa Live mette in pausa, avvisa e consente di riprendere', async t => {
      const page = await openPage(t)
      await page.click('#live')
      await page.focus('.m2 .angle')
      await page.keyboard.down('ArrowLeft')
      await waitForMotion(page)
      await page.evaluate(async () => {
        const { Simulation } = await import('./simulation.js')
        const advance = Simulation.prototype.advance
        Simulation.prototype.advance = function () {
          Simulation.prototype.advance = advance
          throw new Error('Errore di prova durante il passo')
        }
      })
      await page.getByRole('alert').waitFor()
      assert.equal(await page.textContent('#status'), 'In pausa')
      assert.equal(await page.textContent('#play span'), 'Riprendi')
      assert.equal(await page.getAttribute('.m2 .angle', 'aria-pressed'), 'false')
      const stopped = await page.textContent('#time')
      await page.keyboard.up('ArrowLeft')
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      assert.equal(await page.textContent('#time'), stopped)
      await page.click('#play')
      await waitForMotion(page)
      assert.ok(await page.isHidden('#simulation-error'))
    })

    test('un errore di aderenza annulla solo la regolazione fallita e permette il ripristino', async t => {
      const page = await openPage(t)
      await page.click('#compare')
      await page.fill('#m1', '1,5')
      await page.click('#play')
      await waitForMotion(page)
      await page.evaluate(async () => {
        const { Simulation } = await import('./simulation.js')
        const update = Simulation.prototype.updateAdhesion
        Simulation.prototype.updateAdhesion = function () {
          Simulation.prototype.updateAdhesion = update
          throw new Error('Errore di prova durante la regolazione')
        }
      })
      await page.locator('#pivotDryFriction').press('End')
      assert.ok(await page.getByRole('alert').isVisible())
      assert.equal(await page.textContent('#status'), 'In pausa')
      assert.equal(await page.inputValue('#pivotDryFriction'), '0')
      assert.ok(await page.isHidden('#pivot-lock'))
      assert.equal(await page.inputValue('#m1'), '1,5')
      await page.click('#reset')
      assert.equal(await page.textContent('#status'), 'Pronto')
      assert.ok(await page.isHidden('#simulation-error'))
      assert.equal(await page.textContent('#time'), '0,00 s')
    })

    test('scarti piccoli, ritorno da Live e riapplicazione dei parametri', async t => {
      const page = await openPage(t, 320)
      await page.click('#compare')
      for (const delta of ['0,0000001', '-0,000000123456789']) {
        await page.fill('#delta', delta)
        await page.click('#apply')
        await page.click('#compare')
        await page.click('#compare')
        assert.equal(await page.inputValue('#delta'), delta)
        await page.click('#apply')
        assert.equal(await page.textContent('#distance'), '<0,01 mm')
        await page.click('#live')
        await page.fill('#m1', '1,4')
        await page.click('#apply')
        await page.locator('#pivotFriction').press('End')
        await page.click('#prepare')
        assert.equal(await page.inputValue('#m1'), '1')
        assert.equal(await page.inputValue('#pivotFriction'), '0')
        assert.equal(await page.inputValue('#delta'), delta)
        await page.click('#apply')
        assert.equal(await page.getAttribute('#delta', 'aria-invalid'), 'false')
        assert.ok((await page.textContent('#legendB')).includes(delta + '°'))
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      }
      await page.fill('#delta', '0')
      await page.click('#apply')
      assert.equal(await page.textContent('#distance'), '0 mm')
    })

    test('lo scarto ammette zero e ±10⁻⁹° e rifiuta valori non nulli sotto soglia', async t => {
      const page = await openPage(t)
      await page.click('#compare')
      for (const delta of ['-0,00', '0,000000001', '-0.000000001']) {
        await page.fill('#delta', delta)
        await page.click('#apply')
        assert.equal(await page.getAttribute('#delta', 'aria-invalid'), 'false')
        assert.equal(await page.textContent('#distance'), delta === '-0,00' ? '0 mm' : '<0,01 mm')
      }
      const legend = await page.textContent('#legendB')
      for (const delta of ['0,0000000009', '-0.000000000000001', '0,' + '0'.repeat(330) + '1']) {
        await page.fill('#delta', delta)
        await page.click('#apply')
        assert.equal(await page.getAttribute('#delta', 'aria-invalid'), 'true')
        assert.match(await page.textContent('#delta-error'), /0,000000001°/)
        assert.equal(await page.textContent('#legendB'), legend)
      }
    })

    test('pausa al clic e al tocco, ripresa e salto temporale', async t => {
      const page = await openPage(t)
      // Pilota due fotogrammi senza attendere la durata reale della sospensione.
      const elapsed = await page.evaluate(() => {
        const original = window.requestAnimationFrame
        let tick
        try {
          window.requestAnimationFrame = callback => { tick = callback; return 0 }
          document.querySelector('#play').click()
          tick(0)
          tick(600000)
          return document.querySelector('#time').textContent
        } finally {
          window.requestAnimationFrame = original
        }
      })
      assert.equal(elapsed, '0,25 s')
      const canvas = page.locator('canvas')
      await canvas.click()
      assert.equal(await page.textContent('#status'), 'In pausa')
      assert.equal(await page.textContent('#play span'), 'Riprendi')
      await page.click('#play')
      await waitForMotion(page)
      await canvas.tap()
      assert.equal(await page.textContent('#status'), 'In pausa')
      const stopped = await page.textContent('#time')
      await canvas.tap()
      assert.equal(await page.textContent('#time'), stopped)
      await page.click('#reset')
      assert.equal(await page.textContent('#status'), 'Pronto')
    })

    test('Preparazione distingue trascinamento, annullamento e due tocchi', async t => {
      const page = await openPage(t)
      const [x, y] = await secondMass(page)
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x + 75, y - 45, { steps: 4 })
      assert.notEqual(await page.textContent('#angle2'), '-10°')
      await page.keyboard.press('Escape')
      await page.mouse.up()
      assert.equal(await page.textContent('#angle2'), '-10°')
      await page.touchscreen.tap(x, y)
      assert.equal(await page.getAttribute('.m2 .angle', 'aria-pressed'), 'true')
      await page.touchscreen.tap(x + 75, y - 45)
      const angle = await page.textContent('#angle2')
      assert.notEqual(angle, '-10°')
      assert.equal(await page.textContent('#angle1'), '120°')
      await page.click('#play')
      await waitForMotion(page)
      await page.click('#reset')
      assert.equal(await page.textContent('#angle2'), angle)
    })

    test('Live distingue il tocco dalla presa e sgancia le frecce alla perdita del focus', async t => {
      const page = await openPage(t)
      await page.click('#live')
      await page.waitForFunction(() => {
        const canvas = document.querySelector('canvas')
        return canvas.height === Math.round(canvas.clientHeight * devicePixelRatio)
      })
      const [x, y] = await secondMass(page)
      await page.touchscreen.tap(x, y)
      assert.equal(await page.textContent('#status'), 'In attesa')
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x + 70, y - 40, { steps: 4 })
      await waitForMotion(page)
      assert.equal(await page.getAttribute('.m2 .angle', 'aria-pressed'), 'true')
      await page.mouse.up()
      assert.equal(await page.getAttribute('.m2 .angle', 'aria-pressed'), 'false')
      await waitForMotion(page)
      await page.locator('canvas').click()
      assert.equal(await page.textContent('#status'), 'In pausa')
      await page.focus('.m1 .angle')
      await page.keyboard.down('ArrowLeft')
      await page.keyboard.down('ArrowUp')
      await page.keyboard.up('ArrowUp')
      assert.equal(await page.getAttribute('.m1 .angle', 'aria-pressed'), 'true')
      await page.focus('#m1')
      await page.keyboard.up('ArrowLeft')
      assert.equal(await page.getAttribute('.m1 .angle', 'aria-pressed'), 'false')
      await waitForMotion(page)
    })

    async function setSlider(page, id, value) {
      await page.locator('#' + id).evaluate((field, value) => {
        field.value = value
        field.dispatchEvent(new Event('input'))
      }, value)
      assert.equal(await page.textContent('#' + id + '-value'), value + '%')
    }

    async function prepareThreshold(page) {
      await page.locator('#pivotFriction').press('End')
      await setSlider(page, 'jointFriction', 50)
      await setSlider(page, 'jointDryFriction', 50)
      await page.locator('.m2 .angle').press('Shift+ArrowRight')
      await page.locator('.m2 .angle').press('ArrowRight')
      assert.equal(await page.textContent('#angle2'), '1°')
    }

    // Legge entrambi gli angoli nello stesso fotogramma, in decimi di grado.
    function readAngles() {
      return ['#angle1', '#angle2'].map(id => {
        const text = document.querySelector(id).textContent
        return Math.round(10 * Number(text.replace('°', '').replace(',', '.')))
      })
    }

    async function checkLastStep(t, key, dry = false) {
      const active = key + (dry ? 'DryFriction' : 'Friction')
      const other = key + (dry ? 'Friction' : 'DryFriction')
      const page = await openPage(t)
      await page.click('#compare')
      const lock = '#' + key + '-lock'
      await setSlider(page, active, 98)
      await page.click('#play')
      await waitForMotion(page)
      const slider = page.locator('#' + active)
      for (const running of [true, false]) {
        if (!running) await page.click('#play')
        const time = await page.textContent('#time')
        await slider.press('ArrowRight')
        assert.equal(await slider.inputValue(), '99')
        assert.ok(await page.isHidden(lock))
        await slider.press('ArrowRight')
        assert.ok(await page.isVisible(lock))
        if (key === 'pivot') {
          const angle = await page.textContent('#angle1')
          if (running) await waitForMotion(page)
          assert.equal(await page.textContent('#angle1'), angle)
        } else {
          const [a, b] = await page.evaluate(readAngles)
          if (running) {
            await page.waitForFunction(initial => {
              const text = document.querySelector('#angle1').textContent
              return Math.abs(10 * parseFloat(text.replace(',', '.')) - initial) > 10
            }, a)
          }
          const [c, d] = await page.evaluate(readAngles)
          // Il passaggio fra +180° e −180° non cambia la piega.
          const delta = (d - c) - (b - a)
          assert.ok(Math.abs(delta - 3600 * Math.round(delta / 3600)) <= 2)
        }
        await slider.press('ArrowLeft')
        assert.ok(await page.isHidden(lock))
        await slider.press('ArrowRight')
        await setSlider(page, other, 100)
        await slider.press('ArrowLeft')
        assert.equal(await slider.inputValue(), '99')
        assert.ok(await page.isVisible(lock))
        await setSlider(page, other, 0)
        assert.ok(await page.isHidden(lock))
        assert.equal(await page.textContent('#status'), running ? 'In moto' : 'In pausa')
        if (!running) assert.equal(await page.textContent('#time'), time)
        await slider.press('ArrowLeft')
      }
      await page.click('#reset')
      assert.equal(await page.textContent('#angle1'), '120°')
      assert.equal(await slider.inputValue(), '98')
    }

    test('il perno si blocca solo all’ultimo scatto, in moto e in pausa', t => checkLastStep(t, 'pivot'))
    test('la cerniera si blocca solo all’ultimo scatto, in moto e in pausa', t => checkLastStep(t, 'joint'))

    test('ultimo scatto del secco sul perno in moto e in pausa', t => checkLastStep(t, 'pivot', true))
    test('ultimo scatto del secco sulla cerniera in moto e in pausa', t => checkLastStep(t, 'joint', true))

    test('due cursori per perno, blocchi indipendenti e ritorno da Live', async t => {
      const page = await openPage(t, 320)
      const controls = page.locator('.friction')
      assert.equal(await controls.getByRole('checkbox').count(), 0)
      const values = () => controls.getByRole('slider').evaluateAll(fields => fields.map(f => f.valueAsNumber))
      assert.deepEqual(await values(), [0, 0, 0, 0])
      for (const name of ['Perno superiore', 'Cerniera centrale']) {
        const group = controls.getByRole('group', { name })
        await group.getByRole('slider', { name: 'Attrito viscoso' }).press('ArrowRight')
        await group.getByRole('slider', { name: 'Attrito secco' }).press('End')
      }
      assert.deepEqual(await values(), [1, 100, 1, 100])
      assert.ok(await page.isVisible('#pivot-lock') && await page.isVisible('#joint-lock'))
      assert.equal(await page.textContent('#status'), 'Perni bloccati')
      await page.locator('#pivotFriction').press('End')
      await page.locator('#pivotDryFriction').press('Home')
      assert.ok(await page.isDisabled('#play'))
      await setSlider(page, 'pivotFriction', 20)
      await setSlider(page, 'jointDryFriction', 40)
      assert.deepEqual(await values(), [20, 0, 1, 40])
      await page.click('#live')
      await setSlider(page, 'pivotDryFriction', 100)
      assert.ok(await page.isDisabled('.m1 .angle'))
      await page.click('#prepare')
      assert.deepEqual(await values(), [20, 0, 1, 40])
      await page.click('#defaults')
      assert.deepEqual(await values(), [0, 0, 0, 0])
    })

    test('soglia di distacco a 320 px, A resta a 1° mentre B parte da 3°', async t => {
      const page = await openPage(t, 320)
      await prepareThreshold(page)
      await page.click('#compare')
      await page.fill('#delta', '+2')
      await page.click('#apply')
      const distance = await page.textContent('#distance')
      await page.click('#play')
      assert.equal(await page.textContent('#status'), 'In moto')
      await page.waitForFunction(d => document.querySelector('#distance').textContent !== d, distance)
      assert.equal(await page.textContent('#angle2'), '1°')
      await page.waitForFunction(() => document.querySelector('#status').textContent === 'In quiete')
      await waitForMotion(page)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.click('#reset')
      assert.equal(await page.inputValue('#jointDryFriction'), '50')
      await page.locator('#jointDryFriction').press('Home')
      await page.click('#play')
      await page.waitForFunction(() => document.querySelector('#angle2').textContent !== '1°')
    })

    test('il cursore secco agisce subito, rispetta la pausa e conserva i parametri in attesa', async t => {
      const page = await openPage(t)
      await prepareThreshold(page)
      await page.fill('#m1', '1,5')
      await page.click('#play')
      assert.equal(await page.textContent('#status'), 'In quiete')
      await waitForMotion(page)
      await page.locator('#jointDryFriction').press('Home')
      assert.equal(await page.textContent('#status'), 'In moto')
      await page.waitForFunction(() => document.querySelector('#angle2').textContent !== '1°')
      await setSlider(page, 'jointDryFriction', 50)
      assert.notEqual(await page.textContent('#time'), '0,00 s')
      assert.equal(await page.inputValue('#m1'), '1,5')
      await page.click('#play')
      const time = await page.textContent('#time')
      const angle = await page.textContent('#angle2')
      await page.locator('#jointDryFriction').press('Home')
      await setSlider(page, 'jointDryFriction', 50)
      assert.equal(await page.textContent('#status'), 'In pausa')
      assert.equal(await page.textContent('#time'), time)
      assert.equal(await page.textContent('#angle2'), angle)
      await page.click('#live')
      assert.equal(await page.inputValue('#m1'), '1')
      await page.locator('#jointDryFriction').press('Home')
      await page.locator('#jointFriction').press('End')
      await page.click('#prepare')
      assert.equal(await page.inputValue('#jointDryFriction'), '50')
      assert.equal(await page.inputValue('#jointFriction'), '50')
      await page.click('#defaults')
      assert.equal(await page.inputValue('#jointDryFriction'), '0')
      assert.equal(await page.inputValue('#pivotFriction'), '0')
      assert.equal(await page.inputValue('#jointFriction'), '0')
    })

    test('Live mantiene la presa in quiete e riparte col mouse e con le frecce', async t => {
      const page = await openPage(t)
      await prepareThreshold(page)
      await page.click('#live')
      await page.fill('#m2', '2')
      await page.fill('#g', '12')
      await page.click('#apply')
      await page.locator('#jointDryFriction').press('End')
      await page.locator('#jointDryFriction').press('ArrowLeft')
      assert.equal(await page.textContent('#jointDryFriction-value'), '99%')
      await page.waitForFunction(() => {
        const canvas = document.querySelector('canvas')
        return canvas.height === Math.round(canvas.clientHeight * devicePixelRatio)
      })
      const [x, y] = await secondMass(page)
      await page.mouse.move(x, y)
      await page.mouse.down()
      // Con M2 di 2 kg e g = 12, al 99% neppure 60 N bastano.
      await page.mouse.move(x + 1, y - 6)
      await waitForMotion(page)
      assert.equal(await page.textContent('#status'), 'In quiete')
      assert.equal(await page.textContent('#angle2'), '0°')
      assert.equal(await page.getAttribute('.m2 .angle', 'aria-pressed'), 'true')
      await page.mouse.move(x + 100, y - 6)
      await waitForMotion(page)
      assert.equal(await page.textContent('#angle2'), '0°')
      await setSlider(page, 'jointDryFriction', 75)
      await page.waitForFunction(() => document.querySelector('#angle2').textContent !== '0°')
      assert.equal(await page.textContent('#angle1'), '0°')
      await page.mouse.up()
      await page.click('#reset')
      await page.focus('.m2 .angle')
      await page.keyboard.down('ArrowDown')
      await waitForMotion(page)
      assert.equal(await page.textContent('#status'), 'In quiete')
      await page.keyboard.down('ArrowLeft')
      await page.waitForFunction(() => document.querySelector('#angle2').textContent.startsWith('-'))
      await page.keyboard.up('ArrowLeft')
      await page.keyboard.up('ArrowDown')
      assert.equal(await page.getAttribute('.m2 .angle', 'aria-pressed'), 'false')
    })

    test('attrito immediato, doppio blocco, sblocco e ripristino', async t => {
      const page = await openPage(t)
      await page.click('#play')
      await waitForMotion(page)
      await page.fill('#m1', '1,5')
      await page.locator('#pivotFriction').press('End')
      await waitForMotion(page)
      const fixed = await page.textContent('#angle1')
      await waitForMotion(page)
      assert.equal(await page.textContent('#angle1'), fixed)
      await page.locator('#jointFriction').press('End')
      assert.equal(await page.textContent('#status'), 'Perni bloccati')
      assert.ok(await page.isDisabled('#play'))
      await page.click('#theme')
      assert.equal(await page.getAttribute('#theme', 'aria-pressed'), 'true')
      await page.locator('#jointFriction').press('Home')
      assert.equal(await page.textContent('#status'), 'In moto')
      await waitForMotion(page)
      await page.click('#reset')
      assert.equal(await page.inputValue('#pivotFriction'), '100')
      await page.click('#live')
      assert.equal(await page.inputValue('#m1'), '1')
      assert.ok(await page.isDisabled('.m1 .angle'))
      assert.ok(await page.isEnabled('.m2 .angle'))
    })
  })
}
