// Capture: primary display -> base64 JPEG, ~1280 px wide (small = faster brain call).
// Main process only. Needs macOS Screen Recording permission.

const { desktopCapturer, screen } = require('electron');

async function captureScreen() {
  const { width, height } = screen.getPrimaryDisplay().size;
  const scale = 1280 / width;
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width: 1280, height: Math.round(height * scale) },
  });
  const primaryId = String(screen.getPrimaryDisplay().id);
  const source = sources.find((s) => s.display_id === primaryId) || sources[0];
  if (!source || source.thumbnail.isEmpty()) throw new Error('empty screenshot (Screen Recording permission?)');
  return source.thumbnail.toJPEG(70).toString('base64');
}

module.exports = { captureScreen };
