// High-performance pre-filtered mipmap pyramid + zero-allocation sprite blitter.
// Generates half-resolution mip levels ONCE with high-quality resampling, then blits at runtime
// using hardware-accelerated bilinear filtering with zero ctx.getTransform() / ctx.save() overhead.
const spriteLevels = new WeakMap()
let _paintScale = 1

function getMipLevel(source, pixelsX, pixelsY) {
  let levels = spriteLevels.get(source)
  if (!levels) {
    levels = [source]
    spriteLevels.set(source, levels)
  }
  let i = 0
  const minX = Math.max(8, pixelsX * 2.15)
  const minY = Math.max(8, pixelsY * 2.15)
  while ((levels[i].naturalWidth || levels[i].width) >= minX &&
         (levels[i].naturalHeight || levels[i].height) >= minY) {
    if (!levels[i + 1]) {
      const prev = levels[i]
      const pw = prev.naturalWidth || prev.width
      const ph = prev.naturalHeight || prev.height
      if (pw <= 16 || ph <= 16) break
      const next = document.createElement('canvas')
      next.width = Math.max(1, Math.ceil(pw / 2))
      next.height = Math.max(1, Math.ceil(ph / 2))
      const g = next.getContext('2d')
      g.imageSmoothingEnabled = true
      g.imageSmoothingQuality = 'high'
      g.drawImage(prev, 0, 0, next.width, next.height)
      levels.push(next)
    }
    i++
  }
  return levels[i]
}

function paintSprite(ctx, source, x, y, w, h, pxScale) {
  if (!source || !(source.naturalWidth || source.width)) return
  const sc = pxScale || _paintScale
  const lvl = getMipLevel(source, Math.abs(w) * sc, Math.abs(h) * sc)
  ctx.drawImage(lvl, x, y, w, h)
}
