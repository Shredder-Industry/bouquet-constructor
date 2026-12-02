const test = require('node:test');
const assert = require('node:assert/strict');
const { withoutFading } = require('../js/snapshot.js');

/* the page fades the old wrap photo out with CSS (.wrap-out); the snapshot is drawn without the page's CSS, so the old
   photo would show at full strength over the new one in the picture sent for «Показать вживую» */
test('the snapshot leaves out wrap photos that are fading out', () => {
  const markup = '<svg><image class="wrap-back" href="a.webp"/><image class="wrap-out" href="old.webp" x="1"/>'
    + '<g class="head"></g><image class="wrap-lip" href="a.webp" clip-path="url(#wrapLip)"/>'
    + '<image class="wrap-out" href="old.webp" clip-path="url(#wrapLipOld)"/></svg>';
  const out = withoutFading(markup);
  assert.doesNotMatch(out, /wrap-out|old\.webp/);
  assert.match(out, /wrap-back/);
  assert.match(out, /wrap-lip/);
});
