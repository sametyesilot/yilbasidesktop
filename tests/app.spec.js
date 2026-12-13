// Uçtan uca testler: uygulamayı gerçek Electron penceresiyle açar, sahneyi zamanda ileri sarar,
// fareyle tıklar ve her işletim sisteminde ekran görüntüsü kaydeder.
const { test, expect, _electron: electron } = require('@playwright/test');
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(ROOT, 'test-results', 'screens');
const OS = process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'macos' : process.platform;
fs.mkdirSync(SHOTS, { recursive: true });

let app, page;

test.beforeAll(async () => {
  app = await electron.launch({ args: [ROOT], env: { ...process.env, YILBASI_TEST: '1' } });
  page = await app.firstWindow();
  await page.waitForFunction(() => window.__scene && window.__scene.ready, null, { timeout: 30_000 });
  await page.evaluate(() => window.__scene.pause(true));
});
test.afterAll(async () => { if (app) await app.close(); });

const state = () => page.evaluate(() => window.__scene.state());
const points = () => page.evaluate(() => window.__scene.points());
const advance = (s) => page.evaluate((sec) => window.__scene.advance(sec), s);
const clickAt = async (p) => { await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.up(); };
const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${OS}-${name}.png`), omitBackground: true });
// Noel Baba'yı bekleme durumuna getir (önceki testten kalan tur varsa bitsin, açık kart kapansın)
async function reset() {
  for (let i = 0; i < 40 && (await state()).phase !== 'idle'; i++) await advance(1);
  const s = await state();
  if (s.wish) await clickAt((await points()).wish);
}

test('pencere Dock / görev çubuğunun tam üstüne yerleşir ve her zaman üstte durur', async () => {
  const info = await app.evaluate(({ screen }) => {
    const w = globalThis.__yilbasi.window(), L = globalThis.__yilbasi.layout(), d = screen.getPrimaryDisplay();
    return { b: w.getBounds(), onTop: w.isAlwaysOnTop(), visible: w.isVisible(), L, bounds: d.bounds, work: d.workArea };
  });
  console.log(`[${OS}] ekran`, info.bounds, 'çalışma alanı', info.work, 'pencere', info.b, 'çubuk var mı', info.L.hasBar);
  expect(info.visible).toBe(true);
  expect(info.onTop).toBe(true);
  expect(info.b.width).toBe(info.bounds.width);
  expect(info.b.x).toBe(info.bounds.x);
  const winBottom = info.b.y + info.b.height, workBottom = info.work.y + info.work.height;
  if (info.L.hasBar) {
    // pencerenin altı, çubuğun üst kenarının biraz altına taşar (kar sarkması için)
    expect(winBottom).toBeGreaterThan(workBottom);
    expect(winBottom - workBottom).toBeLessThanOrEqual(30);
  } else {
    expect(winBottom).toBe(info.bounds.y + info.bounds.height);
  }
});

test('sahne saydamdır, boş yerlere tıklama arkaya geçer, nesnelerin üstünde tıklanabilir olur', async () => {
  await advance(0.1);
  const alpha = await page.evaluate(() => {
    const c = document.getElementById('scene'), g = c.getContext('2d');
    return g.getImageData(5, 5, 1, 1).data[3];
  });
  expect(alpha).toBe(0);
  const isInteractive = () => app.evaluate(() => globalThis.__yilbasi.isInteractive());
  const p = await points();
  await page.mouse.move(p.empty.x, p.empty.y);
  await expect.poll(isInteractive).toBe(false);
  await page.mouse.move(p.tree.x, p.tree.y);
  await expect.poll(isInteractive).toBe(true);
  await page.mouse.move(p.empty.x, p.empty.y);
  await expect.poll(isInteractive).toBe(false);
});

test('Noel Baba kendi kendine gitmez, sadece ağaca tıklanınca bir kez gidip gelir', async () => {
  await reset();
  const before = (await state()).deliveries;
  await advance(90);                                  // uzun süre bekle: yola çıkmamalı
  expect((await state()).phase).toBe('idle');
  expect((await state()).deliveries).toBe(before);
  await shot('01-bekliyor');

  await clickAt((await points()).tree);
  let s = await state();
  expect(s.phase).toBe('pick');
  expect(s.treeToast).toBeTruthy();
  await advance(6);
  expect((await state()).phase).toBe('run');
  await shot('02-yolda');
  await advance(6.2);                                 // 1 + 10 + 1,6 sn sonra hediye bacada
  s = await state();
  expect(['toss', 'cheer']).toContain(s.phase);
  await advance(1.5);
  s = await state();
  expect(s.giftReady).toBe(true);
  expect(s.deliveries).toBe(before + 1);
  await shot('03-hediye-bacada');
  await advance(8);
  expect((await state()).phase).toBe('idle');
  await advance(60);                                  // tek tur: tekrar gitmemeli
  s = await state();
  expect(s.phase).toBe('idle');
  expect(s.deliveries).toBe(before + 1);
});

test('Noel Baba yoldayken ağaca tıklamak yeni tur başlatmaz', async () => {
  await reset();
  const before = (await state()).deliveries;
  await clickAt((await points()).tree);
  await advance(3);
  await clickAt((await points()).tree);
  await clickAt((await points()).tree);
  const busy = await page.evaluate(() => window.__scene.messages.treeBusy);
  expect(busy).toContain((await state()).treeToast);
  await advance(25);
  expect((await state()).phase).toBe('idle');
  await advance(40);
  expect((await state()).deliveries).toBe(before + 1);
});

test('bacadaki hediyeye tıklayınca yeni yıl dileği açılır, tekrar tıklayınca kapanır', async () => {
  await reset();
  if (!(await state()).giftReady) { await clickAt((await points()).tree); await advance(14); }
  expect((await state()).giftReady).toBe(true);
  await clickAt((await points()).gift);
  await advance(0.6);
  const s = await state();
  expect(s.giftReady).toBe(false);
  const wishes = await page.evaluate(() => window.__scene.messages.wishes);
  expect(wishes).toContain(s.wish);
  await shot('04-dilek-karti');
  await clickAt((await points()).wish);
  expect((await state()).wish).toBeNull();
});

test('yıldız, Noel Baba, ev, çocuklar ve kardan adam tıklamalara tepki verir', async () => {
  await reset();
  const m0 = (await state()).mode;
  await clickAt((await points()).star);
  expect((await state()).mode).toBe((m0 + 1) % 4);
  await clickAt((await points()).santa);
  expect((await state()).santaBubble).toBeTruthy();
  await clickAt((await points()).house);
  expect((await state()).houseBubble).toBeTruthy();
  await clickAt((await points()).kid);
  expect((await state()).kidBubble).toBeTruthy();
  await page.evaluate(() => window.__scene.setTime(400 * 40 + 25));   // kardan adam tamamlanmış an
  await advance(0.1);
  await clickAt((await points()).snowman);
  expect((await state()).snowmanBubble).toBeTruthy();
  await shot('05-kardan-adam-ve-kartopu');
  expect((await state()).phase).toBe('idle');                         // hiçbiri Noel Baba'yı yollamaz
});

test('kartopu: 5 farklı senaryo, kaçışırken aralarında mesafe var, vurulan döner ve o kovalar', async () => {
  const seen = new Set(), chasers = [], cs = [];
  let minGapRunning = Infinity, balls = 0;
  for (let i = 0; i < 380; i++) {
    await advance(0.25);
    const f = (await points()).fight;
    expect(Number.isFinite(f.C) && Number.isFinite(f.D)).toBe(true);
    seen.add(f.scenario); chasers.push(f.chaser); cs.push(f.C); balls += f.balls;
    if (f.runnerSpeed > 40) minGapRunning = Math.min(minGapRunning, Math.abs(f.C - f.D));
  }
  expect([...seen].sort()).toEqual(['atisma', 'dev', 'egilme', 'kayma', 'kosarken']);   // 5 senaryonun hepsi
  expect(minGapRunning).toBeGreaterThan(40);                       // koşarken birbirinden uzak
  expect(Math.max(...cs) - Math.min(...cs)).toBeGreaterThan(100);   // gerçekten koşuyorlar
  expect(balls).toBeGreaterThan(10);                                // kartopu uçuyor
  const swaps = chasers.filter((c, i) => i > 0 && c !== chasers[i - 1]).length;
  expect(swaps).toBeGreaterThanOrEqual(8);                          // vurulan her seferinde kovalamaya başlıyor
});

test('kartopu: turlar arasında çocuklar ışınlanmaz (konumlar kesintisiz)', async () => {
  let prev = (await points()).fight;
  for (let i = 0; i < 1600; i++) {
    await advance(0.05);
    const f = (await points()).fight;
    expect(Math.abs(f.C - prev.C)).toBeLessThan(12);
    expect(Math.abs(f.D - prev.D)).toBeLessThan(12);
    prev = f;
  }
});

test('arka plana alınamaz: odak almaz, gizlense bile geri gelir', async () => {
  const focusable = await app.evaluate(() => globalThis.__yilbasi.window().isFocusable());
  expect(focusable).toBe(false);
  await app.evaluate(() => globalThis.__yilbasi.window().hide());
  await expect.poll(() => app.evaluate(() => globalThis.__yilbasi.window().isVisible()), { timeout: 10000 }).toBe(true);
  await app.evaluate(() => globalThis.__yilbasi.window().minimize());
  await expect.poll(() => app.evaluate(() => globalThis.__yilbasi.window().isVisible()), { timeout: 10000 }).toBe(true);
  await expect.poll(() => app.evaluate(() => globalThis.__yilbasi.window().isAlwaysOnTop()), { timeout: 10000 }).toBe(true);
});

test('Windows: tam ekran durumu okunabiliyor (tam ekranda gizlenmek için)', async () => {
  test.skip(process.platform !== 'win32', 'sadece Windows');
  const st = await app.evaluate(() => globalThis.__yilbasi.notificationState());
  console.log('[windows] SHQueryUserNotificationState =', st);
  expect(typeof st).toBe('number');
  expect(st).toBeGreaterThanOrEqual(1);
  expect(st).toBeLessThanOrEqual(7);
  expect(await app.evaluate(() => globalThis.__yilbasi.hiddenForFullscreen())).toBe(false);
});

test('mesajlar çeşitli ve tekrarsız', async () => {
  const m = await page.evaluate(() => window.__scene.messages);
  expect(m.wishes.length).toBeGreaterThanOrEqual(80);
  expect(new Set(m.wishes).size).toBe(m.wishes.length);
  for (const k of ['kidsTag', 'kidsMiss', 'kidsBig', 'kidsSlip', 'treeSend', 'treeBusy', 'santaDepart', 'santaDeliver', 'santaClick', 'houseClick', 'kidsClick', 'snowmanClick']) {
    expect(m[k].length).toBeGreaterThanOrEqual(5);
  }
});

test('masaüstü ekran görüntüsü (gerçek görev çubuğu / Dock ile)', async () => {
  await page.evaluate(() => window.__scene.pause(false));
  await page.waitForTimeout(1500);
  const out = path.join(SHOTS, `${OS}-00-masaustu.png`);
  try {
    if (process.platform === 'win32') {
      const ps = [
        'Add-Type -AssemblyName System.Windows.Forms, System.Drawing',
        '$b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds',
        '$bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height',
        '$g = [System.Drawing.Graphics]::FromImage($bmp)',
        '$g.CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)',
        `$bmp.Save('${out.replace(/'/g, "''")}', [System.Drawing.Imaging.ImageFormat]::Png)`,
      ].join('; ');
      execFileSync('powershell', ['-NoProfile', '-Command', ps], { timeout: 30_000 });
    } else if (process.platform === 'darwin') {
      execFileSync('screencapture', ['-x', out], { timeout: 30_000 });
    }
  } catch (e) { console.log('masaüstü görüntüsü alınamadı:', e.message); }
  await page.evaluate(() => window.__scene.pause(true));
});
