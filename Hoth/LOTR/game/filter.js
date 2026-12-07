// Cached mipmaps for razor-sharp isometric sprites at every zoom level.
const spriteLevels = new WeakMap()
function paintSprite(ctx, source, x, y, w, h) {
  if (!source || !(source.naturalWidth || source.width)) return
  const matrix = ctx.getTransform()
  const pixelsX = Math.abs(w) * Math.hypot(matrix.a, matrix.b)
  const pixelsY = Math.abs(h) * Math.hypot(matrix.c, matrix.d)
  let levels = spriteLevels.get(source)
  if (!levels) {
    levels = [source]
    spriteLevels.set(source, levels)
  }
  let i = 0
  while (levels[i].width >= Math.max(4, pixelsX * 2.4) &&
         levels[i].height >= Math.max(4, pixelsY * 2.4)) {
    if (!levels[i + 1]) {
      const prev = levels[i]
      const next = document.createElement('canvas')
      next.width = Math.ceil(prev.width / 2)
      next.height = Math.ceil(prev.height / 2)
      const g = next.getContext('2d')
      g.imageSmoothingEnabled = true
      g.imageSmoothingQuality = 'high'
      g.drawImage(prev, 0, 0, next.width, next.height)
      levels.push(next)
    }
    i++
  }
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(levels[i], x, y, w, h)
  ctx.restore()
}
