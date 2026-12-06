async (page) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  const dir = '/private/tmp/claude-501/s/684320297664/scratchpad/kinds/' + (globalThis.__few || 'few');
  await page.setViewportSize({ width: 800, height: 500 });
  const qs = { pe9: 'stand=x&items=peony_pink:5,peony_white:4&wrap=white', stand5: 'stand=4', stand1: 'stand=0', stand2: 'stand=1', stand8: 'stand=7' };
  for (const [n, q] of Object.entries(qs)) for (const view of ['side', 'top']) {
    await page.goto(`http://localhost:8000/index.html?engine=webgl&splash=0&spiral=1&${q}&view=${view}`);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${dir}/${n}-${view}.png` });
  }
  return 'ok';
}
