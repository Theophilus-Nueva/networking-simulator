import { expect, type Page, test } from '@playwright/test'

interface Stats { frames: number; calls: number; triangles: number; awake: boolean; scale: number; geometries: number }
const stats = (page: Page): Promise<Stats> => page.evaluate('lab.stats()')
const locate = (page: Page, what: unknown): Promise<{ x: number; y: number }> => page.evaluate(`lab.locate(${JSON.stringify(what)})`)
const settled = (page: Page) => expect.poll(async () => (await stats(page)).awake, { timeout: 40_000 }).toBe(false)

let errors: string[] = []
test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto('/?debug')
  await page.waitForFunction('window.lab')
})
test.afterEach(() => expect(errors).toEqual([]))

async function type(page: Page, ...cmds: string[]) {
  for (const c of cmds) {
    await page.getByLabel('Console input').fill(c)
    await page.keyboard.press('Enter')
  }
}

test('stops drawing when the bench is at rest', async ({ page }) => {
  await settled(page)
  await page.waitForTimeout(500)
  const before = await stats(page)
  await page.waitForTimeout(1500)
  expect((await stats(page)).frames - before.frames).toBeLessThanOrEqual(1)
  console.log(JSON.stringify(before))
})

test('auto-wires, configures a device and keeps it after a refresh', async ({ page }) => {
  await page.evaluate('lab.autoWire()')
  await page.evaluate('lab.openConsole("terminal")')
  const prompt = page.getByTestId('prompt')
  await expect(prompt).toHaveText('Switch>', { timeout: 15_000 })
  await expect(page.getByLabel('Console input')).toBeFocused()
  await type(page, 'en', 'conf t', 'hostname LAB1', 'vlan 10', 'end', 'sh vlan br')
  await expect(prompt).toHaveText('LAB1#')
  await expect(page.getByRole('log')).toContainText('VLAN0010')
  await page.getByRole('button', { name: 'Step Back' }).click()
  await expect(page.getByLabel('Console', { exact: true })).toHaveCount(0)
  await page.waitForTimeout(1200)
  await page.reload()
  await page.waitForFunction('window.lab')
  await page.waitForTimeout(800)
  await page.evaluate('lab.openConsole("terminal")')
  await expect(prompt).toHaveText('LAB1>', { timeout: 15_000 })
})

test('drags a plug into a port and out again', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse drag')
  await settled(page)
  const ends = () => page.evaluate('lab.session.lab.links[0].ends')
  const from = await locate(page, { cable: 0, end: 1 })
  const to = await locate(page, 'sw-fa0-8')
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 8 })
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await page.waitForTimeout(600)
  await page.mouse.up()
  expect(await ends()).toEqual([null, 'sw-fa0-8'])
  await page.waitForTimeout(400)
  const plug = await locate(page, { cable: 0, end: 1 })
  await page.mouse.move(plug.x, plug.y)
  await page.mouse.down()
  await page.mouse.move(plug.x, plug.y + 150, { steps: 8 })
  await page.mouse.up()
  expect(await ends()).toEqual([null, null])
  await settled(page)
})

test('adds up to eight cables, then resets without leaking', async ({ page }) => {
  await page.getByRole('button', { name: 'Cables', exact: true }).click()
  for (let i = 0; i < 7; i++) await page.getByRole('button', { name: '+ Cat6 Cable' }).click()
  await expect(page.getByRole('status')).toContainText('Maximum 8 cables')
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Reset' }).click()
  await page.waitForTimeout(800)
  const { geometries } = await stats(page)
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: 'Cables', exact: true }).click()
    await page.getByRole('button', { name: '+ Cat6 Cable' }).click()
    await page.evaluate('lab.autoWire()')
    await page.getByRole('button', { name: 'Reset' }).click()
  }
  await page.waitForTimeout(800)
  expect((await stats(page)).geometries).toBeLessThanOrEqual(geometries)
})

test('pings from the command prompt and keeps the console separate', async ({ page }) => {
  await page.evaluate('lab.autoWire()')
  await page.evaluate('lab.openConsole("cmd")')
  const input = page.getByLabel('Command Prompt input')
  await expect(input).toBeFocused({ timeout: 15_000 })
  await input.fill('ipconfig')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('log')).toContainText('192.168.1.10')
  await input.fill('ping -t 192.168.1.1')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('log')).toContainText('Reply from 192.168.1.1')
  await page.keyboard.press('Control+c')
  await expect(page.getByRole('log')).toContainText('Ping statistics')
  await page.screenshot({ path: `test-results/cmd-${test.info().project.name}.png` })
  await page.getByRole('button', { name: 'Terminal', exact: true }).click()
  await expect(page.getByTestId('prompt')).toHaveText('Switch>')
  await expect(page.getByLabel('Console input')).toBeFocused()
  await expect(page.getByRole('log')).not.toContainText('Ping')
  await page.getByRole('button', { name: 'Step Back' }).click()
  await expect(page.getByLabel('Console', { exact: true })).toHaveCount(0)
  await page.screenshot({ path: `test-results/bench-${test.info().project.name}.png` })
})

test('connects laptop via AP1 + WLC1 CAPWAP, manages WLANs in WLC Browser GUI, pings internet, and persists', async ({ page }) => {
  // Auto-Wire connects PC, Switch, Router, WLC1 (G1 -> Fa0/6), and AP1 (Eth0 -> Fa0/7)
  await page.evaluate('lab.autoWire()')
  await page.evaluate('lab.openLaptop()')
  await expect(page.getByLabel('Laptop Wi-Fi')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByLabel('Laptop Wi-Fi')).toContainText('AP1 Joined')

  // Starts Open (no password): connects in one click
  await page.getByRole('button', { name: 'Connect' }).click()
  await expect(page.getByLabel('Laptop Wi-Fi')).toContainText('Connected · Lab-WiFi')
  await expect(page.getByLabel('Laptop Wi-Fi')).toContainText('192.168.1.20')
  await page.screenshot({ path: `test-results/laptop-wifi-ui-${test.info().project.name}.png` })

  // Open WLC Web Management GUI in Browser tab (https://192.168.1.5)
  await page.getByRole('button', { name: 'Browser', exact: true }).click()
  await expect(page.getByLabel('Laptop Browser')).toContainText('Cisco WLC1')
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByRole('button', { name: 'WPA2', exact: true }).click()
  await page.getByRole('button', { name: 'Save WLAN' }).click()
  await expect(page.getByRole('alert')).toContainText('Enter a WPA2-Personal passphrase')
  await page.getByLabel('WLC WPA2 passphrase').fill('MyLabPass1')
  await page.screenshot({ path: `test-results/wlc-browser-${test.info().project.name}.png` })
  await page.getByRole('button', { name: 'Save WLAN' }).click()

  // Switch back to Wi-Fi tab: WPA2 change dropped Open session, now requires key
  await page.getByRole('button', { name: 'Wi-Fi', exact: true }).click()
  await page.getByRole('button', { name: 'Connect' }).click()
  await page.getByLabel('Wi-Fi passphrase').fill('wrong')
  await page.getByRole('button', { name: 'Join' }).click()
  await expect(page.getByRole('alert')).toContainText('Incorrect network security key')
  await page.getByLabel('Wi-Fi passphrase').fill('MyLabPass1')
  await page.getByRole('button', { name: 'Join' }).click()
  await expect(page.getByLabel('Laptop Wi-Fi')).toContainText('Connected · Lab-WiFi')
  await expect(page.getByLabel('Laptop Wi-Fi')).toContainText('192.168.1.20')

  await page.getByRole('button', { name: 'Command Prompt', exact: true }).click()
  const input = page.getByLabel('Laptop Command Prompt input')
  await expect(input).toBeFocused({ timeout: 15_000 })
  await input.fill('ping -n 2 8.8.8.8')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('log')).toContainText('Reply from 8.8.8.8', { timeout: 10_000 })
  await page.screenshot({ path: `test-results/laptop-${test.info().project.name}.png` })

  await page.getByRole('button', { name: 'Step Back' }).click()
  await expect(page.getByLabel('Laptop Command Prompt')).toHaveCount(0)
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `test-results/bench-wifi-${test.info().project.name}.png` })

  await page.reload()
  await page.waitForFunction('window.lab')
  await page.waitForTimeout(800)
  await page.evaluate('lab.openLaptop()')
  await expect(page.getByLabel('Laptop Wi-Fi')).toContainText('Connected · Lab-WiFi', { timeout: 15_000 })
})

test('plugs a console cable into the laptop USB port and configures the router', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse drag')
  await settled(page)

  // Starter cable 1 is the RJ45-to-USB console cable: end 0 = USB, end 1 = RJ45 console
  const usbPlug = await locate(page, { cable: 1, end: 0 })
  const lapUsb = await locate(page, 'laptop-usb')
  await page.mouse.move(usbPlug.x, usbPlug.y)
  await page.mouse.down()
  await page.mouse.move((usbPlug.x + lapUsb.x) / 2, (usbPlug.y + lapUsb.y) / 2, { steps: 10 })
  await page.mouse.move(lapUsb.x, lapUsb.y, { steps: 10 })
  await page.waitForTimeout(500)
  await page.mouse.up()

  const rjPlug = await locate(page, { cable: 1, end: 1 })
  const rtrCon = await locate(page, 'rtr-con')
  await page.mouse.move(rjPlug.x, rjPlug.y)
  await page.mouse.down()
  await page.mouse.move((rjPlug.x + rtrCon.x) / 2, (rjPlug.y + rtrCon.y) / 2, { steps: 10 })
  await page.mouse.move(rtrCon.x, rtrCon.y, { steps: 10 })
  await page.waitForTimeout(500)
  await page.mouse.up()

  expect(await page.evaluate('lab.session.lab.links[1].ends')).toEqual(['laptop-usb', 'rtr-con'])
  await page.screenshot({ path: `test-results/laptop-usb-${test.info().project.name}.png` })

  await page.evaluate('lab.openLaptop()')
  await expect(page.getByLabel('Laptop Wi-Fi')).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Terminal', exact: true }).click()
  await expect(page.getByTestId('prompt')).toHaveText('Router>')
  const input = page.getByLabel('Laptop Console input')
  await expect(input).toBeFocused()
  for (const c of ['en', 'conf t', 'hostname R-LAP', 'end']) {
    await input.fill(c)
    await page.keyboard.press('Enter')
  }
  await expect(page.getByTestId('prompt')).toHaveText('R-LAP#')
})

test('clicks the switch and router to zoom into their ports and steps back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse click')
  await settled(page)

  const sw = await locate(page, 'sw-fa0-4')
  await page.mouse.click(sw.x, sw.y)
  await expect(page.getByRole('button', { name: 'Step Back' })).toBeVisible()
  await page.waitForTimeout(750)
  await page.screenshot({ path: `test-results/zoom-switch-${test.info().project.name}.png` })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Step Back' })).toHaveCount(0)
  await page.waitForTimeout(750)

  const rtr = await locate(page, 'rtr-gig0-1')
  await page.mouse.click(rtr.x, rtr.y)
  await expect(page.getByRole('button', { name: 'Step Back' })).toBeVisible()
  await page.waitForTimeout(750)
  await page.screenshot({ path: `test-results/zoom-router-${test.info().project.name}.png` })

  // Dragging while zoomed in must NOT move the device
  const poseBefore = await page.evaluate('lab.hw.getDevicePose("router")') as { x: number; z: number; rotY: number }
  const zoomedRtr = await locate(page, { device: 'router' })
  await page.mouse.move(zoomedRtr.x, zoomedRtr.y)
  await page.mouse.down()
  await page.mouse.move(zoomedRtr.x + 120, zoomedRtr.y + 40, { steps: 6 })
  await page.mouse.up()
  const poseAfter = await page.evaluate('lab.hw.getDevicePose("router")') as { x: number; z: number; rotY: number }
  expect(poseAfter).toEqual(poseBefore)

  // WASD movement must be disabled while in zoom mode
  const zoomCamBefore = await page.evaluate('({ x: lab.camera.position.x, y: lab.camera.position.y, z: lab.camera.position.z })') as { x: number; y: number; z: number }
  await page.keyboard.down('KeyW')
  await page.waitForTimeout(250)
  await page.keyboard.up('KeyW')
  await page.keyboard.down('KeyD')
  await page.waitForTimeout(250)
  await page.keyboard.up('KeyD')
  const zoomCamAfter = await page.evaluate('({ x: lab.camera.position.x, y: lab.camera.position.y, z: lab.camera.position.z })') as { x: number; y: number; z: number }
  expect(Math.hypot(zoomCamAfter.x - zoomCamBefore.x, zoomCamAfter.y - zoomCamBefore.y, zoomCamAfter.z - zoomCamBefore.z)).toBeLessThan(0.01)
  await expect(page.getByRole('button', { name: 'Step Back' })).toBeVisible()

  // Clicking empty background outside the zoomed router exits zoom mode
  await page.mouse.click(40, 40)
  await expect(page.getByRole('button', { name: 'Step Back' })).toHaveCount(0)
  await page.waitForTimeout(750)

  // Click WLC and AP to zoom into their ports too
  const wlc = await locate(page, 'wlc-g1')
  await page.mouse.click(wlc.x, wlc.y)
  await expect(page.getByRole('button', { name: 'Step Back' })).toBeVisible()
  await page.waitForTimeout(750)
  await page.screenshot({ path: `test-results/zoom-wlc-${test.info().project.name}.png` })
  await page.mouse.click(40, 40)
  await expect(page.getByRole('button', { name: 'Step Back' })).toHaveCount(0)
  await page.waitForTimeout(750)

  const ap = await locate(page, 'ap-eth0')
  await page.mouse.click(ap.x, ap.y)
  await expect(page.getByRole('button', { name: 'Step Back' })).toBeVisible()
  await page.waitForTimeout(750)
  await page.screenshot({ path: `test-results/zoom-ap-${test.info().project.name}.png` })
  await page.mouse.click(40, 40)
  await expect(page.getByRole('button', { name: 'Step Back' })).toHaveCount(0)
})

test('drags and rotates a device with attached cables, persists, and resets', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse drag')
  await page.evaluate('lab.autoWire()')
  await settled(page)

  const getPose = () => page.evaluate('lab.hw.getDevicePose("router")') as Promise<{ x: number; z: number; rotY: number }>
  const before = await getPose()
  const rtr = await locate(page, { device: 'router' })
  await page.mouse.move(rtr.x, rtr.y)
  await page.mouse.down()
  await page.mouse.move(rtr.x + 120, rtr.y + 45, { steps: 10 })
  await page.keyboard.press('r')
  await page.mouse.up()

  const after = await getPose()
  expect(after.x).toBeGreaterThan(before.x + 1)
  expect(after.rotY).not.toBeCloseTo(before.rotY, 2)
  // Auto-wired cable between switch and router stays connected
  expect(await page.evaluate('lab.session.lab.links[1].ends')).toEqual(['sw-fa0-8', 'rtr-gig0-1'])
  await settled(page)
  await page.screenshot({ path: `test-results/moved-devices-${test.info().project.name}.png` })

  // Persists across reload
  await page.waitForTimeout(1000)
  await page.reload()
  await page.waitForFunction('window.lab')
  await page.waitForTimeout(500)
  const restored = await getPose()
  expect(restored.x).toBeCloseTo(after.x, 2)
  expect(restored.z).toBeCloseTo(after.z, 2)
  expect(restored.rotY).toBeCloseTo(after.rotY, 2)

  // Reset restores factory position
  await page.getByRole('button', { name: 'Reset' }).click()
  const reset = await getPose()
  expect(reset.x).toBeCloseTo(before.x, 2)
  expect(reset.z).toBeCloseTo(before.z, 2)
  expect(reset.rotY).toBeCloseTo(before.rotY, 2)
})

test('drags a plugged wire by invisible handles along its length without unplugging it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse drag')
  await page.evaluate('lab.autoWire()')
  await settled(page)

  // Drag the yellow AP1 <-> Switch cable (index 4), which runs across the open right side of the desk
  const getNode = (node: number) =>
    page.evaluate(`({ x: lab.cables[4].body.pos[${node * 3}], z: lab.cables[4].body.pos[${node * 3 + 2}] })`) as Promise<{ x: number; z: number }>

  for (const [node, dx, dy] of [[10, -40, 120], [20, 40, 140]] as const) {
    const before = await getNode(node)
    const pt = await locate(page, { handle: 4, node })
    await page.mouse.move(pt.x, pt.y)
    await page.mouse.down()
    await page.mouse.move(pt.x + dx, pt.y + dy, { steps: 16 })
    await page.waitForTimeout(250)
    await page.mouse.up()
    await settled(page)
    const after = await getNode(node)
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(0.5)
  }

  // Both ends stayed plugged into AP1 and Switch
  expect(await page.evaluate('lab.session.lab.links[4].ends')).toEqual(['ap-eth0', 'sw-fa0-7'])
  await page.screenshot({ path: `test-results/wire-handle-${test.info().project.name}.png` })
})

test('walks to the physical 3D equipment cabinet, picks devices off shelves, persists, and removes them', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse click')
  await settled(page)

  // Open the physical 3D Equipment Cabinet view beside the workbench
  await page.evaluate('lab.toggleCabinet()')
  await expect(page.getByLabel('Equipment Cabinet')).toBeVisible()
  await page.waitForTimeout(750)
  await page.screenshot({ path: `test-results/cabinet-3d-${test.info().project.name}.png` })

  // Hover & click the actual 3D Desktop PC on the top-left cabinet shelf
  const pcBay = await locate(page, { cabinet: 'pc' })
  await page.mouse.move(pcBay.x, pcBay.y)
  await expect(page.getByLabel('Hovered equipment')).toContainText('Desktop PC')
  await page.screenshot({ path: `test-results/cabinet-hover-${test.info().project.name}.png` })
  await page.mouse.click(pcBay.x, pcBay.y)
  await expect(page.getByRole('status')).toContainText('Added PC2 (192.168.1.11)')

  // Pick a second physical switch off the middle-left shelf
  const swBay = await locate(page, { cabinet: 'switch' })
  await page.mouse.click(swBay.x, swBay.y)
  await expect(page.getByRole('status')).toContainText('Added Switch2')

  // Step back to inspect PC2 and Switch2 placed on the oak workbench
  await page.getByRole('button', { name: 'Step Back' }).click()
  await expect(page.getByLabel('Equipment Cabinet')).toHaveCount(0)
  await page.waitForTimeout(750)
  await settled(page)
  await page.screenshot({ path: `test-results/cabinet-bench-${test.info().project.name}.png` })

  // Click PC2 on the 3D workbench and run hostname in its Command Prompt
  const pc2 = await locate(page, { device: 'pc-2' })
  await page.mouse.click(pc2.x, pc2.y)
  await page.getByRole('button', { name: 'Command Prompt', exact: true }).click()
  const cmdInput = page.getByLabel('Command Prompt input')
  await expect(cmdInput).toBeFocused({ timeout: 15_000 })
  await cmdInput.fill('hostname')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('log')).toContainText('PC2')
  await page.getByRole('button', { name: 'Step Back' }).click()
  await page.waitForTimeout(900)

  // Persist PC2 & Switch2 across page reload
  await page.reload()
  await page.waitForFunction('window.lab')
  await page.waitForTimeout(500)
  expect(await page.evaluate('Boolean(lab.session.lab.devices["pc-2"])')).toBe(true)
  expect(await page.evaluate('Boolean(lab.session.lab.devices["switch-2"])')).toBe(true)

  // Open cabinet again and return PC2 & Switch2
  await page.evaluate('lab.toggleCabinet()')
  await page.waitForTimeout(700)
  await page.getByLabel('Remove PC2').click()
  await page.getByLabel('Remove Switch2').click()
  expect(await page.evaluate('Boolean(lab.session.lab.devices["pc-2"])')).toBe(false)
  expect(await page.evaluate('Boolean(lab.session.lab.devices["switch-2"])')).toBe(false)
})

test('right-clicks a device for View Front, View Rear, Open CLI, and red Remove Device', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse right-click')
  await settled(page)

  // Right-click empty background cancels browser's default context menu without opening Device actions
  await page.evaluate('window.__lastCtxPrevented = null; window.addEventListener("contextmenu", (e) => { window.__lastCtxPrevented = e.defaultPrevented }, { once: true })')
  await page.mouse.click(24, 24, { button: 'right' })
  expect(await page.evaluate('window.__lastCtxPrevented')).toBe(true)
  const menu = page.getByRole('menu', { name: 'Device actions' })
  await expect(menu).toBeHidden()

  // Right-click Router to verify context menu actions & enabled Remove Device
  const rtr = await locate(page, { device: 'router' })
  await page.evaluate('window.__lastCtxPrevented = null; window.addEventListener("contextmenu", (e) => { window.__lastCtxPrevented = e.defaultPrevented }, { once: true })')
  await page.mouse.click(rtr.x, rtr.y, { button: 'right' })
  expect(await page.evaluate('window.__lastCtxPrevented')).toBe(true)
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('menuitem', { name: /View Front/i })).toBeVisible()
  await expect(menu.getByRole('menuitem', { name: /View Rear/i })).toBeVisible()
  await expect(menu.getByRole('menuitem', { name: /Open CLI/i })).toBeVisible()
  const removeBaseBtn = menu.getByRole('menuitem', { name: /Remove Device/i })
  await expect(removeBaseBtn).toBeEnabled()
  await page.screenshot({ path: 'test-results/context-menu-chromium.png' })

  // View Rear glides behind the router
  await menu.getByRole('menuitem', { name: /View Rear/i }).click()
  await page.waitForTimeout(700)
  await expect(page.getByRole('button', { name: 'Step Back (Esc)' })).toBeVisible()
  expect(await page.evaluate('lab.camera.position.z < -2.2')).toBe(true)
  await page.screenshot({ path: 'test-results/view-rear-chromium.png' })
  await page.getByRole('button', { name: 'Step Back (Esc)' }).click()
  await page.waitForTimeout(700)

  // View Front glides in front of the router
  const rtrAfter = await locate(page, { device: 'router' })
  await page.mouse.click(rtrAfter.x, rtrAfter.y, { button: 'right' })
  await expect(menu).toBeVisible()
  await menu.getByRole('menuitem', { name: /View Front/i }).click()
  await page.waitForTimeout(700)
  expect(await page.evaluate('lab.camera.position.z > -1.0')).toBe(true)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(700)

  // Right-click Switch -> Open CLI opens Direct CLI modal & mutates Switch config
  const sw = await locate(page, { device: 'switch' })
  await page.mouse.click(sw.x, sw.y, { button: 'right' })
  await expect(menu).toBeVisible()
  await menu.getByRole('menuitem', { name: /Open CLI/i }).click()
  const dialog = page.getByRole('dialog', { name: 'Direct CLI' })
  await expect(dialog).toBeVisible()
  const cliInput = page.getByLabel('Direct CLI input')
  for (const cmd of ['enable', 'configure terminal', 'hostname SW-CTX']) {
    await cliInput.fill(cmd)
    await page.keyboard.press('Enter')
  }
  await expect(page.getByTestId('direct-cli-prompt')).toContainText('SW-CTX(config)#')
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(dialog).toBeHidden()

  // Spawn PC2 from Cabinet, right-click PC2, and remove it via red Remove Device
  await page.evaluate('lab.toggleCabinet()')
  await page.waitForTimeout(750)
  const pcBay = await locate(page, { cabinet: 'pc' })
  await page.mouse.click(pcBay.x, pcBay.y)
  await expect(page.getByRole('status')).toContainText('Added PC2')
  await page.getByRole('button', { name: 'Step Back (Esc)' }).click()
  await page.waitForTimeout(750)
  await settled(page)
  expect(await page.evaluate('Boolean(lab.session.lab.devices["pc-2"])')).toBe(true)

  const pc2 = await locate(page, { device: 'pc-2' })
  await page.mouse.click(pc2.x, pc2.y, { button: 'right' })
  await expect(menu).toBeVisible()
  const removePc2Btn = menu.getByRole('menuitem', { name: /Remove Device/i })
  await expect(removePc2Btn).toBeEnabled()
  await removePc2Btn.click()
  expect(await page.evaluate('Boolean(lab.session.lab.devices["pc-2"])')).toBe(false)

  // Right-click base Router1 and delete it, verify it stays deleted on reload, then Reset restores it
  const rtrDel = await locate(page, { device: 'router' })
  await page.mouse.click(rtrDel.x, rtrDel.y, { button: 'right' })
  await expect(menu).toBeVisible()
  await menu.getByRole('menuitem', { name: /Remove Device/i }).click()
  expect(await page.evaluate('Boolean(lab.session.lab.devices["router"])')).toBe(false)
  await page.waitForTimeout(950)
  await page.reload()
  await page.waitForFunction('window.lab')
  await settled(page)
  expect(await page.evaluate('Boolean(lab.session.lab.devices["router"])')).toBe(false)
  await page.getByRole('button', { name: 'Reset' }).click()
  await settled(page)
  expect(await page.evaluate('Boolean(lab.session.lab.devices["router"])')).toBe(true)
})

test('navigates solely with right-drag/trackpad orbit, left/middle-drag pivot pan, and scroll/pinch zoom', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop mouse and trackpad controls')
  await settled(page)

  const cam = () =>
    page.evaluate('({ x: lab.camera.position.x, y: lab.camera.position.y, z: lab.camera.position.z, tx: lab.controls.target.x, ty: lab.controls.target.y, tz: lab.controls.target.z })') as Promise<{
      x: number; y: number; z: number; tx: number; ty: number; tz: number
    }>

  const before = await cam()

  // WASD keys pan the pivot strictly along the lengthwise X axis (Y and Z fixed), keeping camera-to-pivot offset intact
  await page.keyboard.down('KeyD')
  await page.waitForTimeout(280)
  await page.keyboard.up('KeyD')
  await page.waitForTimeout(350)
  const afterKey = await cam()
  expect(Math.abs(afterKey.tx - before.tx)).toBeGreaterThan(1.0)
  expect(Math.abs(afterKey.ty - before.ty)).toBeLessThan(1e-6)
  expect(Math.abs(afterKey.tz - before.tz)).toBeLessThan(1e-6)
  expect(Math.hypot(
    (afterKey.x - afterKey.tx) - (before.x - before.tx),
    (afterKey.y - afterKey.ty) - (before.y - before.ty),
    (afterKey.z - afterKey.tz) - (before.z - before.tz),
  )).toBeLessThan(0.08)
  expect(Math.abs(afterKey.tx)).toBeLessThanOrEqual(19 + 1e-4)

  // Standard 3D Touch Scheme: 1-finger empty drag orbits around the pivot
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas')!
    const emit = (type: string, pointerId: number, clientX: number, clientY: number) =>
      canvas.dispatchEvent(new PointerEvent(type, { pointerId, pointerType: 'touch', clientX, clientY, bubbles: true }))
    emit('pointerdown', 10, 640, 90)
    for (let i = 1; i <= 5; i++) emit('pointermove', 10, 640 + i * 26, 90 + i * 4)
    emit('pointerup', 10, 770, 110)
  })
  await page.waitForTimeout(350)
  const afterTouchOrbit = await cam()
  expect(Math.hypot(afterTouchOrbit.x - afterKey.x, afterTouchOrbit.z - afterKey.z)).toBeGreaterThan(1.5)
  expect(Math.hypot(afterTouchOrbit.tx - afterKey.tx, afterTouchOrbit.tz - afterKey.tz)).toBeLessThan(0.02)

  // 2-finger drag -> pan X only (Y and Z fixed) + simultaneous pinch zoom
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas')!
    const emit = (type: string, pointerId: number, clientX: number, clientY: number) =>
      canvas.dispatchEvent(new PointerEvent(type, { pointerId, pointerType: 'touch', clientX, clientY, bubbles: true }))
    emit('pointerdown', 11, 480, 260)
    emit('pointerdown', 12, 600, 260)
    for (let i = 1; i <= 5; i++) {
      emit('pointermove', 11, 480 + i * 20 - i * 4, 260 + i * 8)
      emit('pointermove', 12, 600 + i * 20 + i * 4, 260 + i * 8)
    }
    emit('pointerup', 11, 560, 300)
    emit('pointerup', 12, 720, 300)
  })
  await page.waitForTimeout(350)
  const afterTwoFingerPanPinch = await cam()
  expect(Math.abs(afterTwoFingerPanPinch.tx - afterTouchOrbit.tx)).toBeGreaterThan(0.5)
  expect(Math.abs(afterTwoFingerPanPinch.ty - afterTouchOrbit.ty)).toBeLessThan(1e-6)
  expect(Math.abs(afterTwoFingerPanPinch.tz - afterTouchOrbit.tz)).toBeLessThan(1e-6)
  const distBeforeTouchPinch = Math.hypot(afterTouchOrbit.x - afterTouchOrbit.tx, afterTouchOrbit.y - afterTouchOrbit.ty, afterTouchOrbit.z - afterTouchOrbit.tz)
  const distAfterTouchPinch = Math.hypot(afterTwoFingerPanPinch.x - afterTwoFingerPanPinch.tx, afterTwoFingerPanPinch.y - afterTwoFingerPanPinch.ty, afterTwoFingerPanPinch.z - afterTwoFingerPanPinch.tz)
  expect(distAfterTouchPinch).toBeLessThan(distBeforeTouchPinch - 1.5)

  // Double-tap on open empty workbench front -> snap pivot X toward tapped spot (Y and Z fixed)
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas')!
    const rect = canvas.getBoundingClientRect()
    const g = window as unknown as {
      lab: {
        camera: unknown
        controls: {
          target: {
            x: number
            clone: () => { set: (x: number, y: number, z: number) => { project: (c: unknown) => { x: number; y: number } } }
          }
        }
      }
    }
    const p = g.lab.controls.target.clone().set(g.lab.controls.target.x > 0 ? -6 : 8, 0, 4.5).project(g.lab.camera)
    const tx = rect.left + (p.x * 0.5 + 0.5) * rect.width
    const ty = rect.top + (-p.y * 0.5 + 0.5) * rect.height
    const tap = (id: number, x: number, y: number) => {
      canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }))
      canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }))
    }
    tap(14, tx, ty)
    tap(15, tx, ty)
  })
  await page.waitForTimeout(650)
  const afterDoubleTap = await cam()
  expect(Math.abs(afterDoubleTap.tx - afterTwoFingerPanPinch.tx)).toBeGreaterThan(0.5)
  expect(Math.abs(afterDoubleTap.ty - afterTwoFingerPanPinch.ty)).toBeLessThan(1e-6)
  expect(Math.abs(afterDoubleTap.tz - afterTwoFingerPanPinch.tz)).toBeLessThan(1e-6)

  // Long-press on Router1 -> opens Device actions context menu
  const rtrTouch = await locate(page, { device: 'router' })
  await page.evaluate(({ x, y }) => {
    const canvas = document.querySelector('canvas')!
    canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 16, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }))
  }, rtrTouch)
  await expect(page.getByRole('menu', { name: 'Device actions' })).toBeVisible({ timeout: 2_000 })
  await page.evaluate(({ x, y }) => {
    const canvas = document.querySelector('canvas')!
    canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: 16, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }))
  }, rtrTouch)
  await page.keyboard.press('Escape')

  // Right-click + drag orbits around the fixed pivot point and does not open the context menu
  await page.mouse.move(640, 90)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(790, 125, { steps: 10 })
  await page.mouse.up({ button: 'right' })
  await page.waitForTimeout(350)
  await expect(page.getByRole('menu', { name: 'Device actions' })).toBeHidden()
  const afterRightOrbit = await cam()
  expect(Math.hypot(afterRightOrbit.x - afterDoubleTap.x, afterRightOrbit.z - afterDoubleTap.z)).toBeGreaterThan(2.0)
  expect(Math.hypot(afterRightOrbit.tx - afterDoubleTap.tx, afterRightOrbit.ty - afterDoubleTap.ty, afterRightOrbit.tz - afterDoubleTap.tz)).toBeLessThan(0.02)

  // Trackpad two-finger swipe (small wheel deltaX/deltaY) also orbits around the fixed pivot
  await page.mouse.move(640, 260)
  await page.mouse.wheel(-180, -35)
  await page.waitForTimeout(350)
  const afterTrackpadOrbit = await cam()
  expect(Math.hypot(afterTrackpadOrbit.x - afterRightOrbit.x, afterTrackpadOrbit.z - afterRightOrbit.z)).toBeGreaterThan(1.5)
  expect(Math.hypot(afterTrackpadOrbit.tx - afterRightOrbit.tx, afterTrackpadOrbit.tz - afterRightOrbit.tz)).toBeLessThan(0.02)

  // Left-dragging empty space pans the pivot point strictly along X (Y and Z fixed)
  await page.mouse.move(640, 90)
  await page.mouse.down()
  await page.mouse.move(750, 125, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(350)
  const afterLeftPan = await cam()
  expect(Math.abs(afterLeftPan.tx - afterTrackpadOrbit.tx)).toBeGreaterThan(0.5)
  expect(Math.abs(afterLeftPan.ty - afterTrackpadOrbit.ty)).toBeLessThan(1e-6)
  expect(Math.abs(afterLeftPan.tz - afterTrackpadOrbit.tz)).toBeLessThan(1e-6)

  // Middle-dragging also pans the pivot point strictly along X (Y and Z fixed)
  await page.mouse.move(640, 110)
  await page.mouse.down({ button: 'middle' })
  await page.mouse.move(540, 90, { steps: 8 })
  await page.mouse.up({ button: 'middle' })
  await page.waitForTimeout(350)
  const afterMidPan = await cam()
  expect(Math.abs(afterMidPan.tx - afterLeftPan.tx)).toBeGreaterThan(0.4)
  expect(Math.abs(afterMidPan.ty - afterLeftPan.ty)).toBeLessThan(1e-6)
  expect(Math.abs(afterMidPan.tz - afterLeftPan.tz)).toBeLessThan(1e-6)

  // Pinch-to-zoom (ctrlKey wheel) zooms toward the pivot
  const distBeforePinch = Math.hypot(afterMidPan.x - afterMidPan.tx, afterMidPan.y - afterMidPan.ty, afterMidPan.z - afterMidPan.tz)
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas')!
    for (let i = 0; i < 4; i++) {
      canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -45, ctrlKey: true, bubbles: true, cancelable: true }))
    }
  })
  await page.waitForTimeout(350)
  const afterPinch = await cam()
  const distAfterPinch = Math.hypot(afterPinch.x - afterPinch.tx, afterPinch.y - afterPinch.ty, afterPinch.z - afterPinch.tz)
  expect(distAfterPinch).toBeLessThan(distBeforePinch - 2.0)

  // Panning cannot push the pivot outside the workbench footprint (|x| <= 19, |z| <= 7.5)
  for (let i = 0; i < 6; i++) {
    await page.mouse.move(950, 80)
    await page.mouse.down()
    await page.mouse.move(150, 220, { steps: 6 })
    await page.mouse.up()
  }
  await page.waitForTimeout(350)
  const clampedPan = await cam()
  expect(Math.abs(clampedPan.tx)).toBeLessThanOrEqual(19 + 1e-4)
  expect(Math.abs(clampedPan.tz)).toBeLessThanOrEqual(7.5 + 1e-4)

  // Mouse scroll wheel zooms out and clamps cleanly at MIN_RADIUS / MAX_RADIUS
  for (let i = 0; i < 8; i++) await page.mouse.wheel(0, -600)
  await page.waitForTimeout(350)
  const minZoom = await cam()
  const minDist = Math.hypot(minZoom.x - minZoom.tx, minZoom.y - minZoom.ty, minZoom.z - minZoom.tz)
  expect(minDist).toBeGreaterThanOrEqual(2.2)

  for (let i = 0; i < 8; i++) await page.mouse.wheel(0, 600)
  await page.waitForTimeout(350)
  const maxZoom = await cam()
  const maxDist = Math.hypot(maxZoom.x - maxZoom.tx, maxZoom.y - maxZoom.ty, maxZoom.z - maxZoom.tz)
  expect(maxDist).toBeLessThanOrEqual(38.5)
  expect(maxDist).toBeGreaterThan(minDist + 10)

  // Missing pointerup (e.g. released outside viewport): moving back with buttons === 0 cancels drag cleanly
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas')!
    canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 21, pointerType: 'mouse', button: 0, buttons: 1, clientX: 640, clientY: 90, bubbles: true }))
    canvas.dispatchEvent(new PointerEvent('pointermove', { pointerId: 21, pointerType: 'mouse', button: 0, buttons: 1, clientX: 700, clientY: 110, bubbles: true }))
  })
  await page.waitForTimeout(350)
  const beforeOutsideRelease = await cam()
  const stillDragging = await page.evaluate(() => {
    const canvas = document.querySelector('canvas')!
    canvas.dispatchEvent(new PointerEvent('pointermove', { pointerId: 21, pointerType: 'mouse', button: 0, buttons: 0, clientX: 840, clientY: 160, bubbles: true }))
    canvas.dispatchEvent(new PointerEvent('pointermove', { pointerId: 21, pointerType: 'mouse', button: 0, buttons: 0, clientX: 940, clientY: 200, bubbles: true }))
    return (window as unknown as { lab: { controls: { isDragging: () => boolean } } }).lab.controls.isDragging()
  })
  expect(stillDragging).toBe(false)
  await page.waitForTimeout(300)
  const afterOutsideRelease = await cam()
  expect(Math.hypot(afterOutsideRelease.tx - beforeOutsideRelease.tx, afterOutsideRelease.tz - beforeOutsideRelease.tz)).toBeLessThan(0.02)

  // Bench stops drawing once orbit/pan/zoom momentum settles
  await page.waitForTimeout(500)
  const framesBefore = (await stats(page)).frames
  await page.waitForTimeout(1000)
  expect((await stats(page)).frames - framesBefore).toBeLessThanOrEqual(1)
})

test('opens the 19-inch server rack, mounts switches/routers, patches wires, opens CLI, and persists', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop rack layout and mouse drag')
  await settled(page)

  // Open the interactive 19" Server Rack view
  await page.evaluate('lab.toggleRack()')
  const rackPanel = page.getByLabel('Server Rack')
  await expect(rackPanel).toBeVisible()
  await page.waitForTimeout(750)

  // Mount Switch1 and Router1 from workbench into 1U and 2U
  await rackPanel.getByRole('button', { name: 'Mount Switch1' }).click()
  await rackPanel.getByRole('button', { name: 'Mount Router1' }).click()
  await expect(rackPanel).toContainText('2 / 6 U')

  const swPose = await page.evaluate('lab.hw.getDevicePose("switch")') as { rackSlot?: number; y?: number }
  const rtrPose = await page.evaluate('lab.hw.getDevicePose("router")') as { rackSlot?: number; y?: number }
  expect(swPose.rackSlot).toBe(0)
  expect((swPose.y ?? 0)).toBeGreaterThan(0.2)
  expect(rtrPose.rackSlot).toBe(1)
  expect((rtrPose.y ?? 0)).toBeGreaterThan(1.2)

  // Spawn a Cat6 cable in front of the rack and patch Switch1 Fa0/8 to Router1 Gig0/1
  await page.getByRole('button', { name: 'Cables', exact: true }).click()
  await page.getByRole('button', { name: '+ Cat6 Cable' }).click()
  await page.mouse.click(20, 20)
  await settled(page)
  const cableIndex = (await page.evaluate('lab.session.lab.links.length')) as number - 1

  const p0From = await locate(page, { cable: cableIndex, end: 0 })
  const p0To = await locate(page, 'sw-fa0-8')
  await page.mouse.move(p0From.x, p0From.y)
  await page.mouse.down()
  await page.mouse.move((p0From.x + p0To.x) / 2, (p0From.y + p0To.y) / 2, { steps: 6 })
  await page.mouse.move(p0To.x, p0To.y, { steps: 6 })
  await page.waitForTimeout(500)
  await page.mouse.up()

  const p1From = await locate(page, { cable: cableIndex, end: 1 })
  const p1To = await locate(page, 'rtr-gig0-1')
  await page.mouse.move(p1From.x, p1From.y)
  await page.mouse.down()
  await page.mouse.move((p1From.x + p1To.x) / 2, (p1From.y + p1To.y) / 2, { steps: 6 })
  await page.mouse.move(p1To.x, p1To.y, { steps: 6 })
  await page.waitForTimeout(500)
  await page.mouse.up()

  expect(await page.evaluate('lab.session.lab.network.switchToRouter')).toBe(true)
  await page.screenshot({ path: 'test-results/rack-wired-chromium.png' })

  // Right-click mounted Switch1 in the rack -> Move to Workbench item present + Open CLI works
  const mountedSw = await locate(page, { device: 'switch' })
  await page.mouse.click(mountedSw.x, mountedSw.y, { button: 'right' })
  const menu = page.getByRole('menu', { name: 'Device actions' })
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('menuitem', { name: /Move to Workbench/i })).toBeVisible()
  await menu.getByRole('menuitem', { name: /Open CLI/i }).click()
  const dialog = page.getByRole('dialog', { name: 'Direct CLI' })
  await expect(dialog).toBeVisible()
  await expect(page.getByTestId('direct-cli-prompt')).toContainText('Switch>')
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(dialog).toBeHidden()

  // Mounted state & cable link persist across page reload
  await page.waitForTimeout(950)
  await page.reload()
  await page.waitForFunction('window.lab')
  await settled(page)
  const swAfterReload = await page.evaluate('lab.hw.getDevicePose("switch")') as { rackSlot?: number }
  const rtrAfterReload = await page.evaluate('lab.hw.getDevicePose("router")') as { rackSlot?: number }
  expect(swAfterReload.rackSlot).toBe(0)
  expect(rtrAfterReload.rackSlot).toBe(1)
  expect(await page.evaluate('lab.session.lab.network.switchToRouter')).toBe(true)

  // Open Rack panel and unmount Switch1 back onto the workbench
  await page.evaluate('lab.toggleRack()')
  await expect(rackPanel).toBeVisible()
  await rackPanel.getByRole('button', { name: 'Unmount Switch1' }).click()
  const swAfterUnmount = await page.evaluate('lab.hw.getDevicePose("switch")') as { rackSlot?: number }
  expect(swAfterUnmount.rackSlot).toBeUndefined()
})

test('spawns short, default, and long cables and persists their lengths across reload', async ({ page }) => {
  await settled(page)
  await page.getByRole('button', { name: 'Cables', exact: true }).click()

  // Spawn Short cable (S)
  await page.getByRole('button', { name: 'Short cable' }).click()
  await page.getByRole('button', { name: '+ Cat6 Cable' }).click()
  await expect(page.getByRole('status')).toContainText('Added Short Dark Gray Cat6 Cable')
  const shortSpec = await page.evaluate('({ len: lab.cables[2].body.length, key: lab.cables[2].lengthKey })') as { len: number; key: string }
  expect(shortSpec).toEqual({ len: 6, key: 'short' })

  // Spawn Long cable (L)
  await page.getByRole('button', { name: 'Long cable' }).click()
  await page.getByRole('button', { name: '+ Cat6 Cable' }).click()
  await expect(page.getByRole('status')).toContainText('Added Long Dark Gray Cat6 Cable')
  const longSpec = await page.evaluate('({ len: lab.cables[3].body.length, key: lab.cables[3].lengthKey })') as { len: number; key: string }
  expect(longSpec).toEqual({ len: 42, key: 'long' })

  // Spawn Default cable (M)
  await page.getByRole('button', { name: 'Default cable' }).click()
  await page.getByRole('button', { name: '+ Cat6 Cable' }).click()
  await expect(page.getByRole('status')).toContainText('Added Dark Gray Cat6 Cable')
  const defSpec = await page.evaluate('({ len: lab.cables[4].body.length, key: lab.cables[4].lengthKey })') as { len: number; key: string }
  expect(defSpec).toEqual({ len: 21.6, key: 'default' })

  // Persist short, long, and default lengths across reload
  await page.waitForTimeout(950)
  await page.reload()
  await page.waitForFunction('window.lab')
  await settled(page)
  const restored = await page.evaluate('lab.cables.map((c) => ({ len: c.body.length, key: c.lengthKey }))') as { len: number; key: string }[]
  expect(restored.slice(2, 5)).toEqual([
    { len: 6, key: 'short' },
    { len: 42, key: 'long' },
    { len: 21.6, key: 'default' },
  ])
})

test('navigates Windows-style desktop, Start menu, window controls, and Network Info on PC and Laptop', async ({ page }) => {
  // Open PC screen into Terminal inside Windows shell
  await page.evaluate('lab.openConsole("terminal")')
  await expect(page.getByLabel('Console', { exact: true })).toBeVisible({ timeout: 15_000 })

  // Open Start menu, search/launch Network Info, verify PC IPv4 details
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  const startMenu = page.getByRole('dialog', { name: 'Start menu' })
  await expect(startMenu).toBeVisible()
  await startMenu.getByRole('button', { name: 'Launch Network Info' }).click()
  await expect(startMenu).toBeHidden()
  const pcNet = page.getByRole('region', { name: 'Network Info', exact: true })
  await expect(pcNet).toContainText('192.168.1.10')

  // Minimize to Windows Desktop & launch Browser from desktop shortcut
  await page.getByRole('button', { name: 'Minimize window' }).click()
  await expect(page.getByRole('region', { name: 'Desktop', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Desktop: Browser' }).click()
  await expect(page.getByRole('region', { name: 'Browser', exact: true })).toBeVisible()

  // Toggle Restore -> Maximize -> Close window
  await page.getByRole('button', { name: 'Restore window' }).click()
  await expect(page.getByRole('button', { name: 'Maximize window' })).toBeVisible()
  await page.getByRole('button', { name: 'Maximize window' }).click()
  await page.getByRole('button', { name: 'Close window' }).click()
  await expect(page.getByRole('region', { name: 'Desktop', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Step Back' }).click()

  // Verify Laptop Windows taskbar & Network Info
  await page.evaluate('lab.openLaptop()')
  await expect(page.getByLabel('Laptop Wi-Fi')).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Network Info', exact: true }).click()
  await expect(page.getByLabel('Laptop Network Info')).toContainText('192.168.1.20')
  await page.getByRole('button', { name: 'Command Prompt', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Laptop Command Prompt', exact: true })).toBeVisible()
})

test('animates 3D packet pulses along connected cables automatically without a Realtime toggle', async ({ page }) => {
  await settled(page)
  const baseGeom = (await stats(page)).geometries
  await expect(page.getByRole('button', { name: 'Realtime', exact: true })).toHaveCount(0)

  // Auto-Wire triggers CAPWAP join pulses automatically
  await page.evaluate('lab.autoWire()')
  await expect.poll(async () => page.evaluate('lab.pulses.totalEmitted'), { timeout: 5_000 }).toBeGreaterThan(0)
  await settled(page)

  // CLI ping automatically animates 3D packet beads along cables
  await page.evaluate('lab.openConsole("cmd")')
  const input = page.getByLabel('Command Prompt input')
  await expect(input).toBeFocused({ timeout: 15_000 })
  const beforePing = await page.evaluate('lab.pulses.totalEmitted') as number
  await input.fill('ping 192.168.1.1')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('log')).toContainText('Reply from 192.168.1.1', { timeout: 8_000 })
  await expect.poll(async () => page.evaluate('lab.pulses.totalEmitted'), { timeout: 5_000 }).toBeGreaterThan(beforePing)
  await page.waitForTimeout(80)
  await page.screenshot({ path: 'test-results/packet-pulses-chromium.png' })

  await page.getByRole('button', { name: 'Step Back' }).click()
  await page.waitForFunction('!window.lab.glide', { timeout: 5_000 })

  // Reset returns cleanly to idle with no active beads or geometry leak
  await page.getByRole('button', { name: 'Reset' }).click()
  await settled(page)
  expect(await page.evaluate('lab.pulses.activeCount')).toBe(0)
  expect((await stats(page)).geometries).toBeLessThanOrEqual(baseGeom)
})

test('pings between two devices by clicking source and destination with the mail ping tool', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse click')
  await settled(page)

  const mailBtn = page.getByRole('button', { name: 'Ping tool', exact: true })
  const pc = await locate(page, { device: 'pc' })
  const rtr = await locate(page, { device: 'router' })

  // Before wiring cables: PC1 -> Router1 reports Ping Failed
  await mailBtn.click()
  const promptBanner = page.getByRole('region', { name: 'Ping tool prompt' })
  await expect(promptBanner).toContainText('Click a source device to ping from')
  await page.mouse.click(pc.x, pc.y)
  await expect(promptBanner).toContainText('Ping from PC1 -> Click destination device')
  await page.mouse.click(rtr.x, rtr.y)
  await expect(page.getByRole('status')).toContainText('Ping Failed: PC1 -> Router1')

  // Wire lab + Mail tool PC1 -> Router1: succeeds & automatically animates packet bead
  await page.evaluate('lab.autoWire()')
  await settled(page)
  await mailBtn.click()
  await expect(promptBanner).toBeVisible()
  await expect(page.locator('canvas')).toHaveCSS('cursor', /data:image\/svg\+xml/)
  await page.mouse.click(pc.x, pc.y)
  await expect(promptBanner).toContainText('Ping from PC1')
  await page.screenshot({ path: 'test-results/mail-ping-prompt-chromium.png' })
  const beforeCount = await page.evaluate('lab.pulses.totalEmitted') as number
  await page.mouse.click(rtr.x, rtr.y)
  await expect(page.locator('canvas')).toHaveCSS('cursor', 'default')
  await expect(page.getByRole('status')).toContainText('Ping Successful: PC1 -> Router1 (192.168.1.1)')
  await expect.poll(async () => page.evaluate('lab.pulses.totalEmitted'), { timeout: 5_000 }).toBeGreaterThan(beforeCount)
  await page.waitForTimeout(350)
  await page.screenshot({ path: 'test-results/ping-bead-prominent-chromium.png' })
})

test('places devices from the revised hotbar popovers onto the workbench and cancels cleanly', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse click')
  await settled(page)

  // Removed buttons must not appear on the revised hotbar
  for (const removed of ['Cabinet', 'Rack', '>_ Console', 'C:\\ CMD', 'Laptop', 'Auto-Wire']) {
    await expect(page.getByRole('button', { name: removed, exact: true })).toHaveCount(0)
  }

  // Open End Devices popover, capture screenshot, then place a Desktop PC via click-to-place ghost
  await page.getByRole('button', { name: 'End Devices', exact: true }).click()
  await expect(page.getByRole('region', { name: 'End Devices picker' })).toBeVisible()
  await page.screenshot({ path: 'test-results/revised-hotbar-chromium.png' })
  await page.getByRole('button', { name: 'Place Desktop PC' }).click()

  const prompt = page.getByRole('region', { name: 'Device placement prompt' })
  await expect(prompt).toContainText('Click workbench to place Desktop PC')
  await page.mouse.move(640, 440)
  expect(await page.evaluate('lab.placementGhost.visible')).toBe(true)
  await page.mouse.click(640, 440)

  await expect(page.getByRole('status')).toContainText('Added PC2 (192.168.1.11)')
  await expect(prompt).toHaveCount(0)
  expect(await page.evaluate('lab.placementGhost.visible')).toBe(false)
  expect(await page.evaluate('Boolean(lab.session.lab.devices["pc-2"])')).toBe(true)

  // Open Network popover, start Router placement, and cancel with Escape
  await page.getByRole('button', { name: 'Network', exact: true }).click()
  await page.getByRole('button', { name: 'Place Cisco Router' }).click()
  await expect(prompt).toContainText('Click workbench or 19" Rack to place Cisco Router')
  await page.keyboard.press('Escape')
  await expect(prompt).toHaveCount(0)
  expect(await page.evaluate('Boolean(lab.session.lab.devices["router-2"])')).toBe(false)

  // Open Cables popover, pick Blue + Short, and spawn Cat6 cable
  await page.getByRole('button', { name: 'Cables', exact: true }).click()
  await page.getByRole('button', { name: 'Blue Cat6' }).click()
  await page.getByRole('button', { name: 'Short cable' }).click()
  await page.getByRole('button', { name: '+ Cat6 Cable' }).click()
  await expect(page.getByRole('status')).toContainText('Added Short Blue Cat6 Cable')
  const added = await page.evaluate('({ color: lab.cables[2].color, key: lab.cables[2].lengthKey })') as { color: string; key: string }
  expect(added).toEqual({ color: 'blue', key: 'short' })
})

test('right-clicks a wire or plug to unplug or delete a cable cleanly and persists across reload', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse click')
  await settled(page)

  // Right-click loose starter wire on the workbench -> Delete Cable removes it
  const initialCount = await page.evaluate('lab.cables.length')
  expect(initialCount).toBe(2)
  const looseHandle = await locate(page, { handle: 0 })
  await page.mouse.click(looseHandle.x, looseHandle.y, { button: 'right' })

  const menu = page.getByRole('menu', { name: 'Cable actions' })
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('menuitem', { name: /Unplug Cable/i })).toHaveCount(0)
  await menu.getByRole('menuitem', { name: /Delete Cable/i }).click()
  await expect(menu).toBeHidden()
  expect(await page.evaluate('lab.cables.length')).toBe(1)

  // Auto-wire, right-click wired Switch1 <-> Router1 cable -> Unplug Cable disconnects link, then Delete Cable removes it
  await page.evaluate('lab.autoWire()')
  await settled(page)
  expect(await page.evaluate('lab.session.lab.network.switchToRouter')).toBe(true)
  const wiredCount = await page.evaluate('lab.cables.length') as number

  const swRtrHandle = await locate(page, { handle: wiredCount - 4 })
  await page.mouse.click(swRtrHandle.x, swRtrHandle.y, { button: 'right' })
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('menuitem', { name: /Unplug Cable/i })).toBeVisible()
  await menu.getByRole('menuitem', { name: /Unplug Cable/i }).click()
  await settled(page)
  expect(await page.evaluate('lab.session.lab.network.switchToRouter')).toBe(false)
  expect(await page.evaluate('lab.cables.length')).toBe(wiredCount)

  const unpluggedHandle = await locate(page, { handle: wiredCount - 4 })
  await page.mouse.click(unpluggedHandle.x, unpluggedHandle.y, { button: 'right' })
  await expect(menu).toBeVisible()
  await menu.getByRole('menuitem', { name: /Delete Cable/i }).click()
  expect(await page.evaluate('lab.cables.length')).toBe(wiredCount - 1)

  await page.waitForTimeout(950)
  await page.reload()
  await page.waitForFunction('window.lab')
  await settled(page)
  expect(await page.evaluate('lab.cables.length')).toBe(wiredCount - 1)
})
