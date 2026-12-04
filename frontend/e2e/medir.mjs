import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'

const front = resolve(import.meta.dirname, '..')
const base = process.env.PLUMARIS_E2E_URL || 'http://127.0.0.1:5173'
const senha = (await readFile(resolve(front, '../acessos-locais.txt'), 'utf8'))
  .match(/^Senha = (.+)$/m)[1]
  .trim()
const html = await readFile(resolve(front, 'dist/index.html'), 'utf8')
const initial = new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map((m) => m[1]))
let scriptBytes = 0
for (const name of initial) scriptBytes += gzipSync(await readFile(resolve(front, 'dist' + name))).length
const chrome = await chromium.launch({ channel: 'chrome', headless: true })
const report = {
  chrome: chrome.version(),
  initialJavascriptGzip: scriptBytes,
  initialModules: [...initial],
  images: [],
}
try {
  for (const [width, height] of [
    [360, 800],
    [768, 1024],
    [1440, 900],
  ]) {
    for (const mode of ['cartoes', 'grade']) {
      const ctx = await chrome.newContext({
        viewport: { width, height },
        deviceScaleFactor: 1,
        locale: 'pt-BR',
      })
      try {
        const session = await ctx.request.post(base + '/api/conta/entrar', {
          data: { username: 'casa@demo.plumaris.invalid', password: senha },
        })
        assert.ok(session.ok())
        const user = await session.json()
        await ctx.addInitScript(
          ({ user, mode }) => {
            sessionStorage.setItem('plumaris-visualizacao-' + user, mode)
          },
          { user: user.id, mode },
        )
        const page = await ctx.newPage(),
          cdp = await ctx.newCDPSession(page)
        await cdp.send('Network.enable')
        await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
        const imageIds = new Map(),
          transfer = new Map()
        cdp.on('Network.responseReceived', (ev) => {
          if (ev.type === 'Image') imageIds.set(ev.requestId, ev.response.url)
        })
        cdp.on('Network.loadingFinished', (ev) => {
          if (imageIds.has(ev.requestId)) transfer.set(imageIds.get(ev.requestId), ev.encodedDataLength)
        })
        await page.goto(base)
        await page.locator('.p-photo').first().waitFor()
        await page.waitForFunction(() => document.querySelector('.p-photo')?.naturalWidth > 0)
        await page.waitForLoadState('networkidle')
        const imgs = await page.evaluate(() =>
          performance
            .getEntriesByType('resource')
            .filter((r) => r.initiatorType === 'img')
            .map((r) => ({ url: new URL(r.name).pathname, bytes: r.encodedBodySize })),
        )
        assert.ok(imgs.length > 0)
        if (mode === 'grade')
          assert.ok(imgs.every((i) => i.url.endsWith('-420.webp') || i.url.startsWith('/api/fotos/')))
        report.images.push({
          width,
          height,
          mode,
          count: imgs.length,
          bodyBytes: imgs.reduce((sum, i) => sum + i.bytes, 0),
          transferBytes: [...transfer.values()].reduce((sum, n) => sum + n, 0),
          files: imgs,
        })
      } finally {
        await ctx.close()
      }
    }
  }
  console.log(JSON.stringify(report, null, 2))
} finally {
  await chrome.close()
}
