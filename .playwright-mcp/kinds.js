async (page) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  const out = globalThis.__out || 'after';
  const dir = `/private/tmp/claude-501/s/684320297664/scratchpad/kinds/${out}`;
  const sets = {
    pe9: 'peony_pink:5,peony_white:4&wrap=white', pe25: 'peony_pink:15,peony_white:10&wrap=white', pe51: 'peony_pink:30,peony_white:21&wrap=white',
    hy3: 'hydrangea_blue:3&wrap=white', hy7: 'hydrangea_blue:7&wrap=white',
    su5: 'sunflower:5&wrap=kraft', su15: 'sunflower:15&wrap=kraft',
    da15: 'daisy:15&wrap=kraft', da35: 'daisy:35&wrap=kraft',
    ch15: 'chrysanthemum:15&wrap=white', ch51: 'chrysanthemum:51&wrap=white',
  };
  await page.setViewportSize({ width: 800, height: 500 });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  for (const [name, q] of Object.entries(sets)) for (const view of ['side', 'top']) {
    await page.goto(`http://localhost:8000/index.html?engine=webgl&splash=0&spiral=1&stand=x&items=${q}&view=${view}`);
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${dir}/${name}-${view}.png` });
  }
  for (const s of [0, 1, 4, 7]) for (const view of ['side', 'top']) {
    await page.goto(`http://localhost:8000/index.html?engine=webgl&splash=0&spiral=1&stand=${s}&view=${view}`);
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${dir}/stand${s + 1}-${view}.png` });
  }
  return errs;
}
