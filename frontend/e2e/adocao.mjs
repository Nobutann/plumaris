import { chromium } from 'playwright'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
const root = resolve(import.meta.dirname, '../..')
const out = process.env.PLUMARIS_E2E_DIR || join(tmpdir(), 'plumaris-verificacao')
const url = process.env.PLUMARIS_E2E_URL || 'http://127.0.0.1:5174'
const password = (await readFile(join(root, 'acessos-locais.txt'), 'utf8'))
  .match(/^Senha = (.+)$/m)[1]
  .trim()
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({
  viewport: { width: 360, height: 800 },
  hasTouch: true,
  locale: 'pt-BR',
  permissions: ['clipboard-read', 'clipboard-write'],
})
const page = await context.newPage()
page.setDefaultTimeout(8500)
const output = []
const stamp = Date.now().toString(36),
  adopted = 'qa-' + stamp
const api = async (path, method = 'get', data) => context.request[method](url + '/api' + path, { data })
const values = async (path) => (await api(path)).json()
const button = (s) => page.getByRole('button', { name: s, exact: true })
const note = (s) => {
  output.push(s)
  console.log(s)
}
async function signup(role, user) {
  await page.goto(url)
  await button('Criar uma conta').click()
  await page
    .getByLabel(role === 'abrigo' ? 'Sou uma casa de adoção' : 'Quero adotar', { exact: true })
    .check()
  await page
    .getByLabel(role === 'abrigo' ? 'Nome da instituição' : 'Nome', { exact: true })
    .fill(role === 'abrigo' ? 'Abrigo de teste ' + stamp : 'Pessoa ' + stamp)
  await page.getByLabel('Usuário', { exact: true }).fill(user)
  await page.getByLabel('Senha', { exact: true }).fill(password)
  await button('Continuar').click()
}
async function logout() {
  await button('Sair').click()
  await button('Entrar').waitFor()
}
async function login(name) {
  await page.goto(url)
  await page
    .getByLabel('Usuário', { exact: true })
    .fill(name.includes('@') ? name : name + '@demo.plumaris.invalid')
  await page.getByLabel('Senha', { exact: true }).fill(password)
  await button('Entrar').click()
}
async function all() {
  const pets = []
  let path = '/descoberta'
  let rounds = 0
  while (path) {
    const { animals, next } = await values(path)
    assert.ok(Array.isArray(animals))
    pets.push(...animals)
    path = next ? '/descoberta?after=' + encodeURIComponent(next) : null
    assert.ok(++rounds < 20)
  }
  return pets
}
async function shot(name) {
  await page.screenshot({ path: join(out, name + '.png') })
}
const privacy = (data) => assert.doesNotMatch(JSON.stringify(data), /9XXXX|telefone|phone|meioContato/i)
try {
  await mkdir(out, { recursive: true })
  const coverClock = Date.now()
  await page.clock.install({ time: coverClock })
  await page.clock.pauseAt(coverClock + 1000)
  await page.goto(url)
  await button('Entrar').waitFor()
  const galleryCover = page.locator('figure.p-auth-photo')
  await galleryCover.getByRole('button', { name: 'Pausar' }).waitFor()
  assert.equal(await galleryCover.getByRole('button').count(), 2)
  const activeCover = galleryCover.locator('[data-current] img')
  await activeCover.evaluate((img) => img.decode())
  let releaseImage
  const delayedImage = new Promise((resolve) => { releaseImage = resolve })
  const covers = await values('/fotos/capa')
  const temaki = covers.find((cover) => cover.name === 'Temaki Duleba')
  await page.route('**/fotos/capa/' + temaki.id + '?*', async (route) => {
    await delayedImage
    await route.continue()
  })
  await page.clock.runFor(5999)
  assert.match(await activeCover.getAttribute('alt'), /^Yumí,/)
  assert.equal(await galleryCover.locator('[data-pending]').count(), 0)
  await page.clock.runFor(1)
  await galleryCover.locator('[data-pending] img').waitFor({ state: 'attached' })
  assert.match(await activeCover.getAttribute('alt'), /^Yumí,/)
  releaseImage()
  await galleryCover.getByText('Temaki Duleba', { exact: true }).waitFor()
  await page.unroute('**/fotos/capa/' + temaki.id + '?*')
  for (const name of ['Drax Berenguer', 'Enzo Branquinho']) {
    await page.clock.runFor(6000)
    await galleryCover.getByText(name, { exact: true }).waitFor()
    await activeCover.evaluate((img) => img.decode())
  }
  await button('Ampliar foto de Enzo Branquinho').click()
  await page.getByRole('dialog', { name: 'Foto de Enzo Branquinho' }).waitFor()
  await page.clock.resume()
  await page.keyboard.press('Escape')
  await galleryCover.getByRole('button', { name: 'Reproduzir' }).waitFor()
  const photoCredits = page.getByRole('link', { name: 'Créditos das fotos' })
  assert.equal(await photoCredits.getAttribute('href'), '/fotos/creditos.html')
  assert.ok((await context.request.get(url + '/fotos/creditos.html')).ok())
  await shot('login-360')
  const portal = page.locator('.p-app')
  const lightBackground = await portal.evaluate((el) => getComputedStyle(el).backgroundColor)
  await page.emulateMedia({ colorScheme: 'dark' })
  await button('Ativar modo claro').waitFor()
  const darkBackground = await portal.evaluate((el) => getComputedStyle(el).backgroundColor)
  assert.notEqual(darkBackground, lightBackground)
  await button('Ativar modo claro').click()
  await page.reload()
  await button('Ativar modo escuro').waitFor()
  assert.equal(await portal.evaluate((el) => getComputedStyle(el).backgroundColor), lightBackground)
  await button('Ativar modo escuro').click()
  await page.emulateMedia({ colorScheme: 'light' })
  await page.reload()
  await button('Ativar modo claro').waitFor()
  assert.equal(await portal.evaluate((el) => getComputedStyle(el).backgroundColor), darkBackground)
  const enter = await button('Entrar').boundingBox()
  assert.ok(enter.y + enter.height < 800)
  await page.setViewportSize({ width: 1440, height: 900 })
  await shot('login-1440')
  await page.setViewportSize({ width: 360, height: 800 })
  await signup('adotante', adopted)
  await page.getByLabel('Casa', { exact: true }).check()
  await page.getByLabel('Espécie', { exact: true }).selectOption('Cao')
  await page.getByLabel('Raça', { exact: true }).selectOption({ index: 1 })
  await page.getByLabel('Espécie', { exact: true }).selectOption('Gato')
  assert.equal(await page.getByLabel('Raça', { exact: true }).inputValue(), '')
  await page.getByLabel('Porte desejado').selectOption('Grande')
  await page.getByLabel('Apartamento', { exact: true }).check()
  assert.equal(await page.getByLabel('Porte desejado').inputValue(), '')
  await button('Voltar').click()
  assert.equal(await page.getByLabel('Usuário', { exact: true }).inputValue(), adopted)
  await button('Continuar').click()
  await button('Concluir cadastro').click()
  await page.locator('.p-feature h2').waitFor()
  const items = await all()
  assert.equal(new Set(items.map((x) => x.id)).size, items.length)
  assert.ok(items.every((x) => x.available && ['Pequeno', 'Medio'].includes(x.size)))
  assert.deepEqual(
    items.map((x) => x.size),
    items.map((x) => x.size).sort((a, b) => Number(a === 'Medio') - Number(b === 'Medio')),
  )
  assert.ok(items.some((x) => x.size === 'Medio'))
  privacy(items)
  note(
    'Apartamento: cadastro em duas etapas, ajustes de espécie/porte, volta preservada, todas as páginas pequenas antes das médias.',
  )
  const first = items[0]
  const cardPhoto = button('Ampliar foto de ' + first.name)
  await cardPhoto.focus()
  await page.keyboard.press('Enter')
  const viewer = page.locator('.p-lightbox[open]')
  await viewer.waitFor()
  await page.keyboard.press('Escape')
  await viewer.waitFor({ state: 'hidden' })
  assert.ok(await cardPhoto.evaluate((el) => el === document.activeElement))
  const responses = []
  page.on('response', async (r) => {
    if (r.url().includes('/api/') && r.headers()['content-type']?.includes('json')) {
      try {
        responses.push(await r.json())
      } catch {}
    }
  })
  await button('Gostei de ' + first.name).click()
  await page.getByRole('dialog').waitFor()
  await button('Voltar').click()
  assert.equal(await page.locator('.p-feature h2').innerText(), first.name)
  assert.equal((await api('/descoberta/' + first.id + '/contato')).status(), 403)
  assert.equal((await api('/animais/' + first.id)).status(), 403)
  assert.equal((await api('/centros')).status(), 403)
  privacy(responses)
  await button('Ver detalhes de ' + first.name).click()
  await page.keyboard.press('Escape')
  assert.equal(
    await page.evaluate(() => document.activeElement.textContent),
    'Ver detalhes de ' + first.name,
  )
  const box = await cardPhoto.boundingBox()
  const x = box.x + box.width * 0.45,
    y = box.y + box.height * 0.5
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 15, y + 2, { steps: 3 })
  const swipeLabel = page.locator('.p-swipe-label')
  await swipeLabel.filter({ hasText: 'Gostei' }).waitFor()
  assert.equal(await swipeLabel.getAttribute('data-ready'), null)
  await page.mouse.up()
  assert.equal(await page.locator('dialog[open]').count(), 0)
  const heading = page.locator('.p-feature h2')
  await heading.scrollIntoViewIfNeeded()
  const titleBox = await heading.boundingBox()
  const titleX = titleBox.x + 25, titleY = titleBox.y + titleBox.height / 2
  await page.mouse.move(titleX, titleY)
  await page.mouse.down()
  await page.mouse.move(titleX + 110, titleY + 3, { steps: 7 })
  await swipeLabel.filter({ hasText: 'Solte para curtir' }).waitFor()
  assert.equal(await swipeLabel.getAttribute('data-ready'), 'true')
  assert.equal(await page.locator('dialog[open]').count(), 0)
  assert.ok((await heading.boundingBox()).x > titleBox.x + 50, 'O cartão inteiro acompanha o arraste pelo nome')
  await page.mouse.up()
  await button('Confirmar interesse').waitFor()
  privacy(responses)
  await page.route('**/interesse', (r) => r.abort())
  await button('Confirmar interesse').click()
  await page.getByRole('alert').waitFor()
  assert.equal(await page.locator('.p-phone').count(), 0)
  await page.unroute('**/interesse')
  await button('Tentar novamente').click()
  await button('Copiar número').waitFor()
  const contact1 = await values('/descoberta/' + first.id + '/contato')
  assert.equal(contact1.centerName, first.centerName)
  assert.equal(contact1.phone, await page.locator('.p-phone strong').innerText())
  await button('Copiar número').click()
  await page.getByText('Número copiado', { exact: true }).waitFor()
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), contact1.phone)
  assert.equal(context.pages().length, 1)
  await button('Continuar vendo animais').click()
  const repeated = await Promise.all([
    api('/descoberta/' + first.id + '/interesse', 'put'),
    api('/descoberta/' + first.id + '/interesse', 'put'),
  ])
  assert.ok(repeated.every((r) => r.ok()))
  const passed = (await all())[0]
  const photo = button('Ampliar foto de ' + passed.name)
  await photo.scrollIntoViewIfNeeded()
  const touchBox = await photo.boundingBox()
  const startX = Math.round(touchBox.x + touchBox.width * 0.7)
  const startY = Math.round(touchBox.y + touchBox.height * 0.5)
  const cdp = await context.newCDPSession(page)
  async function touchDrag(distance, end = 'touchEnd') {
    const point = (dx) => [{ x: startX + dx, y: startY }]
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(0) })
    for (let step = 1; step <= 6; step++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(distance * step / 6) })
    }
    await cdp.send('Input.dispatchTouchEvent', { type: end, touchPoints: [] })
  }
  const decisions = []
  page.on('request', (request) => {
    if (request.method() === 'PUT' && /\/(interesse|passar)$/.test(request.url())) decisions.push(request.url())
  })
  await touchDrag(110, 'touchCancel')
  assert.equal(await heading.innerText(), passed.name)
  assert.equal(await page.locator('dialog[open]').count(), 0)
  await touchDrag(110)
  await button('Confirmar interesse').waitFor()
  await button('Voltar').click()
  assert.equal(await heading.innerText(), passed.name)
  assert.equal(decisions.length, 0)
  await touchDrag(-110)
  await page.waitForFunction((name) => document.querySelector('.p-feature h2')?.textContent !== name, passed.name)
  assert.deepEqual(decisions, [url + '/api/descoberta/' + passed.id + '/passar'])
  assert.ok(!(await all()).some((p) => p.id === passed.id))
  assert.equal(await page.locator('dialog[open]').count(), 0)
  await cdp.detach()
  note('Arraste pelo nome com mouse e pela foto com toque: gostar, cancelar e passar um único animal.')
  await button('Grade').click()
  const second = (await all()).find((p) => p.centerId !== first.centerId)
  const tile = page
    .locator('.p-tile')
    .filter({ has: page.getByRole('heading', { name: second.name, exact: true }) })
  await tile.getByRole('button', { name: 'Ver detalhes de ' + second.name }).click()
  await page.keyboard.press('Escape')
  await tile.getByRole('button', { name: 'Gostei de ' + second.name }).click()
  await button('Confirmar interesse').click()
  await button('Copiar número').waitFor()
  const contact2 = await values('/descoberta/' + second.id + '/contato')
  assert.equal(contact2.centerName, second.centerName)
  assert.notEqual(contact1.phone, contact2.phone)
  await button('Continuar vendo animais').click()
  await page.reload()
  await page.locator('.p-tile').first().waitFor()
  assert.equal(await button('Grade').getAttribute('aria-pressed'), 'true')
  assert.ok(!(await all()).some((p) => [first.id, second.id].includes(p.id)))
  const before = await all()
  await page.locator('.p-tile .p-outline').first().click()
  await page.waitForFunction(
    (name) => document.querySelector('.p-tile h2')?.textContent !== name,
    before[0].name,
  )
  const remaining = await all()
  assert.deepEqual(
    remaining.map((p) => p.id),
    before.slice(1).map((p) => p.id),
  )
  note(
    'Cartões e grade: gesto curto, gesto positivo, cancelamento, bloqueios HTTP, falha/repetição da confirmação, cópia e progresso após recarregar.',
  )
  const info = await values('/conta')
  await writeFile(
    join(out, 'ids.json'),
    JSON.stringify({ user: info.id, first: first.id, second: second.id }),
  )
  await logout()
  await login('casa')
  await page.locator('.p-feature h2').waitFor()
  const house = await all()
  const year = new Date().getFullYear()
  const adult = (p) => {
    const d = new Date(p.birthDate + 'T12:00:00')
    const n = new Date()
    const yrs =
      year -
      d.getFullYear() -
      Number(n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate()))
    return p.species === 'Gato' && yrs >= 2 && yrs <= 4
  }
  assert.ok(adult(house[0]))
  assert.ok(house.some((p) => p.species === 'Cao' && p.size === 'Grande'))
  const firstOther = house.findIndex((p) => !adult(p))
  assert.ok(firstOther > 0 && !house.slice(firstOther).some(adult))
  await page.setViewportSize({ width: 768, height: 1024 })
  await shot('cartoes-768')
  await page.setViewportSize({ width: 1440, height: 900 })
  await shot('cartoes-1440')
  note('Casa: todos os gatos adultos aparecem antes dos demais e cães grandes permanecem elegíveis.')
  await logout()
  await signup('abrigo', 'abrigo-' + stamp)
  await page.getByLabel('Cidade', { exact: true }).fill('Recife')
  await page.getByLabel('Bairro', { exact: true }).fill('Várzea')
  await page.getByLabel('Número de contato com DDD').fill('(00) 00000-0000')
  await button('Concluir cadastro').click()
  await button('Cadastrar animal').click()
  await page.setViewportSize({ width: 360, height: 800 })
  const petName = 'Guido de teste com um nome comprido ' + stamp
  await page
    .getByLabel('Escolher fotos')
    .setInputFiles([
      join(root, 'database/fotos_animais/guido-zoiudin.png'),
      join(root, 'database/fotos_animais/yumi.png'),
    ])
  await page.getByAltText('Prévia da foto 2').waitFor()
  await page.getByLabel('Nome do animal').fill(petName)
  await page.getByLabel('Espécie', { exact: true }).selectOption('Gato')
  await page.getByLabel('Porte', { exact: true }).selectOption('Pequeno')
  await page.getByLabel('Sobre o animal').fill('Foto horizontal para checagem local.')
  await button('Salvar animal').click()
  await page.getByRole('heading', { name: petName }).waitFor()
  const mine = await values('/abrigo/animais')
  assert.equal(mine.length, 1)
  const newPet = mine[0]
  assert.equal(newPet.weight, null)
  assert.equal(newPet.photos.length, 2)
  await button('Ampliar foto de ' + newPet.name).click()
  await viewer.getByText('Foto 1 de 2').waitFor()
  await page.keyboard.press('ArrowRight')
  await viewer.getByText('Foto 2 de 2').waitFor()
  await viewer.getByRole('button', { name: 'Fechar' }).click()
  await viewer.waitFor({ state: 'hidden' })
  const shelterSearch = page.getByRole('searchbox', { name: 'Buscar animal' })
  await shelterSearch.fill('guído de teste')
  await page.getByRole('heading', { name: petName }).waitFor()
  assert.equal(await page.locator('.p-shelter-count').textContent(), '1 animal')
  await page.getByLabel('Disponibilidade', { exact: true }).selectOption('unavailable')
  await page.getByText('Nenhum animal corresponde aos filtros.').waitFor()
  await button('Limpar filtros').click()
  await button('Marcar indisponível').click()
  await button('Disponibilizar para adoção').waitFor()
  assert.equal(Boolean((await values('/abrigo/animais'))[0].available), false)
  await button('Disponibilizar para adoção').click()
  await button('Marcar indisponível').waitFor()
  assert.equal(Boolean((await values('/abrigo/animais'))[0].available), true)
  const thumb = await api('/fotos/' + newPet.id + '/1?width=420')
  assert.ok(thumb.ok())
  assert.ok((await thumb.body()).byteLength < 90000)
  await logout()
  await login('ipe')
  await button('Cadastrar animal').waitFor()
  assert.ok(!(await values('/abrigo/animais')).some((p) => p.id === newPet.id))
  assert.equal(
    (await api('/abrigo/animais/' + newPet.id + '/disponibilidade', 'put', { available: false })).status(),
    404,
  )
  assert.equal((await api('/fotos/' + newPet.id + '/1?width=420')).status(), 404)
  await logout()
  await login('casa')
  await page.locator('.p-feature h2').waitFor()
  assert.ok((await all()).some((p) => p.id === newPet.id))
  await button('Grade').click()
  const profilePhoto = button('Ver detalhes de ' + newPet.name)
  while (!(await profilePhoto.count())) {
    const previous = await page.locator('.p-tile').count()
    await button('Ver mais animais').click()
    await page.waitForFunction((count) => document.querySelectorAll('.p-tile').length > count, previous)
  }
  await profilePhoto.scrollIntoViewIfNeeded()
  const scroll = await page.evaluate(() => window.scrollY)
  await profilePhoto.click()
  const gallery = page.getByRole('dialog')
  await gallery.getByRole('button', { name: 'Próxima foto' }).click()
  await gallery.getByText('2 de 2', { exact: true }).waitFor()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gallery.getByRole('button', { name: 'Ampliar foto de ' + newPet.name }).click()
  await viewer.getByText('Foto 2 de 2').waitFor()
  assert.equal(await viewer.evaluate((el) => el.getAnimations({ subtree: true }).length), 0)
  await page.keyboard.press('ArrowLeft')
  await viewer.getByText('Foto 1 de 2').waitFor()
  await page.keyboard.press('Escape')
  await viewer.waitFor({ state: 'hidden' })
  await gallery.getByText('1 de 2', { exact: true }).waitFor()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  assert.equal(await gallery.getByText('Peso', { exact: true }).count(), 0)
  await page.keyboard.press('Escape')
  assert.ok(Math.abs((await page.evaluate(() => window.scrollY)) - scroll) < 3)
  assert.ok(await profilePhoto.evaluate((el) => document.activeElement === el))
  await logout()
  await login('admin')
  await page.getByRole('heading', { name: 'Painel geral' }).waitFor()
  await page.getByLabel('Buscar por nome').fill(petName)
  await page.getByText(petName, { exact: true }).waitFor()
  const responsible = 'Abrigo de teste ' + stamp
  await button(responsible).click()
  assert.equal(
    await page.getByLabel('Abrigo', { exact: true }).locator('option:checked').textContent(),
    responsible,
  )
  await button('Usuários').click()
  const filterToggle = button('Filtros')
  if (await filterToggle.isVisible() && await filterToggle.getAttribute('aria-expanded') === 'false') {
    await filterToggle.click()
  }
  await page.getByLabel('Perfil', { exact: true }).selectOption('Administrador')
  assert.ok((await page.locator('tbody tr').count()) >= 1)
  assert.ok((await page.locator('tbody tr').allInnerTexts()).every((row) => row.includes('Administrador')))
  await page.setViewportSize({ width: 1440, height: 900 })
  await shot('admin-1440')
  await button('Gestão e relatórios').click()
  const sortBreeds = page.getByLabel('Ordenar raças por')
  await sortBreeds.selectOption('oferta')
  const stats = await values('/dashboard/estatisticas')
  const expectedBreeds = [...stats.series.supplyDemandByBreed].sort((a, b) =>
    b.availableSupply - a.availableSupply || a.breedName.localeCompare(b.breedName, 'pt-BR') || a.breedId - b.breedId,
  )
  const rankedBreeds = page.getByRole('region', { name: /^Raças?$/ }).locator('li > p')
  assert.deepEqual((await rankedBreeds.allTextContents()).map((name) => name.split(' · ')[0]), expectedBreeds.map((breed) => breed.breedName))
  await button('Ativar modo claro').click()
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light')
  await button('Ativar modo escuro').click()
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
  await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: 'Relatórios', exact: true }).click()
  const reportChooser = page.getByLabel('Relatório ou operação')
  await reportChooser.waitFor()
  assert.equal(await reportChooser.locator('option').count(), 15)
  await reportChooser.selectOption({ label: 'Resumo por espécie' })
  await page.getByRole('heading', { name: 'Resumo por espécie', exact: true }).waitFor()
  await button('Voltar ao painel geral').click()
  note('Tema do sistema e escolha manual verificados no login, após recarregar e na gestão.')
  assert.ok((await api('/relatorios/interesses', 'post', { userId: info.id, animalId: newPet.id })).ok())
  await logout()
  await page.getByLabel('Usuário', { exact: true }).fill(adopted)
  await page.getByLabel('Senha', { exact: true }).fill(password)
  await button('Entrar').click()
  await page.locator('.p-tile').first().waitFor()
  assert.equal((await api('/descoberta/' + newPet.id + '/contato')).status(), 403)
  const concurrent = await Promise.all([
    api('/descoberta/' + newPet.id + '/interesse', 'put'),
    api('/descoberta/' + newPet.id + '/interesse', 'put'),
  ])
  assert.ok(concurrent.every((r) => r.ok()))
  assert.deepEqual(await concurrent[0].json(), await concurrent[1].json())
  await page.reload()
  await page.locator('.p-tile').first().waitFor()
  await button('Cartões').click()
  const todo = await all()
  assert.ok(todo.length > 12)
  const now = page.locator('.p-feature h2')
  await page.route('**/passar', (r) => r.abort())
  await button('Passar ' + todo[0].name).click()
  await page.getByRole('alert').waitFor()
  assert.equal(await now.innerText(), todo[0].name)
  await page.unroute('**/passar')
  await button('Tentar novamente').click()
  for (const pet of todo.slice(1)) {
    await page.getByRole('heading', { name: pet.name, exact: true }).waitFor()
    await button('Passar ' + pet.name).click()
  }
  await button('Rever preferências').waitFor()
  assert.equal((await all()).length, 0)
  await button('Rever preferências').click()
  await page.getByLabel('Casa', { exact: true }).check()
  await page.getByLabel('Porte desejado').selectOption('Grande')
  await button('Salvar preferências').click()
  await page.locator('.p-feature h2').waitFor()
  assert.ok((await all()).every((pet) => pet.size === 'Grande'))
  assert.equal((await values('/conta/preferencias')).home, 'Casa')
  note(
    'Galeria, rolagem e foco restaurados; interesse legado bloqueado, confirmações simultâneas consistentes e fila esgotada sem saltos mesmo após falha de conexão.',
  )
  note(
    'Abrigo e administrador: cadastro público, galeria com duas fotos, miniatura JPEG, peso omitido, vinculação, isolamento de gestão e busca administrativa.',
  )
  await writeFile(join(out, 'verificacoes.json'), JSON.stringify(output, null, 2))
} catch (e) {
  console.error('Tela atual:', (await page.locator('body').innerText()).slice(0, 1600))
  await shot('falha')
  throw e
} finally {
  await browser.close()
}
