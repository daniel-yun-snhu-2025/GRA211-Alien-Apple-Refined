// Loaded before CreateJS. EaselJS reads pixels back from its off-screen cache and hit-test
// canvases with getImageData, which current Chromium browsers flag unless the 2D context is
// created with willReadFrequently. The visible stage canvas (#canvas) keeps the default.
(() => {
  'use strict';
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, options) {
    if (type === '2d' && this.id !== 'canvas') {
      options = Object.assign({ willReadFrequently: true }, options || {});
    }
    return original.call(this, type, options);
  };
})();
