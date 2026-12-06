async (page) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  const dir = '/private/tmp/claude-501/s/684320297664/scratchpad/shots/after';
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewportSize({ width: 800, height: 500 });
  for (let s = 0; s < 9; s++) for (const view of ['side', 'top']) {
    await page.goto(`http://localhost:8000/index.html?engine=webgl&splash=0&spiral=1&stand=${s}&view=${view}`);
    await page.waitForTimeout(3500);
    await page.screenshot({ path: `${dir}/stand${s + 1}-${view}.png` });
  }
  await page.setViewportSize({ width: 800, height: 900 });
  const shot = async (stand, view, file, ticks = 5) => {
    await page.goto(`http://localhost:8000/index.html?engine=webgl&splash=0&spiral=1&stand=${stand}&view=${view}`);
    await page.waitForTimeout(3500);
    await page.mouse.move(400, 420);
    for (let i = 0; i < ticks; i++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(60); }
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${dir}/${file}` });
  };
  await shot(5, 'side', 'zoom6-side.png');
  await shot(5, 'top', 'zoom6-top.png');
  await shot(0, 'side', 'zoom1-side.png');
  await shot(1, 'side', 'zoom2-side.png');
  await page.setViewportSize({ width: 800, height: 500 });
  return errs;
}
