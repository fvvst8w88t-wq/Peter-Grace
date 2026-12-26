const MAX_DATA_URL_LENGTH = 850_000

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('This photo could not be read. Try a JPG, PNG, or WebP image.'))
    img.src = src
  })
}

function drawToDataUrl(img: HTMLImageElement, maxDim: number, quality: number): string {
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight))
  const width = Math.max(1, Math.round(img.naturalWidth * scale))
  const height = Math.max(1, Math.round(img.naturalHeight * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Your browser could not process that photo.')
  // Fill with white first so transparent PNGs don't turn black when converted to JPEG.
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(img, 0, 0, width, height)
  return canvas.toDataURL('image/jpeg', quality)
}

/**
 * Reads a photo file and compresses it to a JPEG data URL small enough for a
 * Firestore document (kept comfortably under the 1 MB limit).
 */
export async function fileToCompressedDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file.')
  }
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await loadImage(objectUrl)
    const attempts: Array<[number, number]> = [
      [1080, 0.74],
      [900, 0.64],
      [720, 0.55],
    ]
    let result = ''
    for (const [maxDim, quality] of attempts) {
      result = drawToDataUrl(img, maxDim, quality)
      if (result.length <= MAX_DATA_URL_LENGTH) return result
    }
    throw new Error('That photo is still too large. Try a smaller or simpler image.')
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

/**
 * Center-crops an image file to a 256×256 JPEG square (quality 0.72) for
 * storing user avatars directly inside Firestore `users/{uid}.avatar`.
 */
export async function fileToSquareAvatarDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file.')
  }
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await loadImage(objectUrl)
    const size = 256
    const srcSide = Math.min(img.naturalWidth, img.naturalHeight)
    const sx = Math.max(0, Math.round((img.naturalWidth - srcSide) / 2))
    const sy = Math.max(0, Math.round((img.naturalHeight - srcSide) / 2))

    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Your browser could not process that photo.')

    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, size, size)
    ctx.drawImage(img, sx, sy, srcSide, srcSide, 0, 0, size, size)
    return canvas.toDataURL('image/jpeg', 0.72)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
