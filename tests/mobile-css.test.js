const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const css = fs.readFileSync('css/app.css', 'utf8');

test('the page does not zoom on double tap', () => {
  assert.match(css, /html\s*\{[^}]*touch-action:\s*manipulation/);
});

test('text fields are at least 16px so iOS does not zoom on focus', () => {
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/textarea|input\[type=text\]/.test(selector)) continue;
    const size = body.match(/font-size:\s*(\d+)px/);
    if (size) assert.ok(Number(size[1]) >= 16, `${selector.trim()} has font-size ${size[1]}px`);
  }
});

/* on a phone the status banner floats under the view switch (58 px down, 40 px tall): the bouquet is framed below it */
test('on a phone the bouquet is framed below the banner, not under it', () => {
  const px = sel => {
    const rule = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, s]) => s.includes(sel) && s.includes('canvas#stage3dCanvas'));
    assert.ok(rule, `no rule for ${sel}`);
    return Number(rule[2].match(/top:calc\((\d+)px/)[1]);
  };
  const bannerTop = Number(css.match(/\.stage-col \.banners\{[^}]*top:calc\((\d+)px/)[1]);
  const bannerH = Number(css.match(/\.stage-col \.banner\{min-height:(\d+)px/)[1]);
  assert.ok(px('.stage-col:has(.banner:not(.ok)) ') >= bannerTop + bannerH, 'one banner');
  assert.ok(px('.stage-col:has(.banner:not(.ok) + .banner:not(.ok))') >= bannerTop + 2 * bannerH, 'two banners');
});

test('on a phone the brief «odd number» note holds no strip of the stage (variant A)', () => {
  const framing = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, s]) => s.includes('canvas#stage3dCanvas') && s.includes(':has(.banner'));
  assert.ok(framing.length >= 2);
  framing.forEach(([, s]) => assert.ok(!/:has\(\.banner[ )+]/.test(s), `a rule frames the bouquet under any banner: ${s.trim()}`));
});
