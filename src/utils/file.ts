/** Mirrors the backend: CSV, XLSX and PDF up to 10 MB; photos (Step 8) when AI is enabled. */
export const DOCUMENT_EXTENSIONS = ['.csv', '.xlsx', '.pdf'] as const
/** Photos are re-encoded as JPEG in the browser, so HEIC from iPhones works where it decodes. */
export const PHOTO_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'] as const
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
/** Backend limit for photos (after downscaling, real photos are well below it). */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024
/** Long edge of uploaded photos: enough for small print, keeps AI cost and upload time low. */
export const PHOTO_MAX_EDGE = 2400

export type FileProblem = 'unsupported_type' | 'too_large' | 'empty'

export function acceptAttribute(photos: boolean): string {
  return [...DOCUMENT_EXTENSIONS, ...(photos ? PHOTO_EXTENSIONS : [])].join(',')
}

export function fileExtension(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot < 0 ? '' : name.slice(dot).toLowerCase()
}

export function isPhoto(file: { name: string }): boolean {
  return (PHOTO_EXTENSIONS as readonly string[]).includes(fileExtension(file.name))
}

/** Client-side pre-check (the API validates again). */
export function checkFile(
  file: { name: string; size: number },
  photos = false,
): FileProblem | null {
  const ext = fileExtension(file.name)
  const photo = isPhoto(file)
  if (!(DOCUMENT_EXTENSIONS as readonly string[]).includes(ext) && !(photos && photo)) {
    return 'unsupported_type'
  }
  if (file.size === 0) return 'empty'
  if (file.size > (photo ? MAX_PHOTO_BYTES : MAX_UPLOAD_BYTES)) return 'too_large'
  return null
}

/**
 * Downscales a photo to PHOTO_MAX_EDGE and re-encodes it as JPEG (also converts HEIC/PNG and
 * drops EXIF location data). Returns null when the browser cannot decode the image.
 */
export async function preparePhoto(file: File): Promise<File | null> {
  if (typeof createImageBitmap !== 'function') return file // very old browsers / tests
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    return null
  }
  const scale = Math.min(1, PHOTO_MAX_EDGE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  if (ctx) {
    // JPEG has no transparency: without a white background, transparent areas (screenshots,
    // exported scans) turn black and hide the text from the AI.
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  }
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.85),
  )
  if (!blob) return null
  const stem = file.name.replace(/\.[^.]+$/, '') || 'photo'
  return new File([blob], `${stem}.jpg`, { type: 'image/jpeg', lastModified: file.lastModified })
}

/** SHA-256 of the file as lowercase hex (Web Crypto; needs https or localhost). */
export async function sha256Hex(file: Blob): Promise<string> {
  // Uint8Array view: also works where Blob.arrayBuffer() comes from another realm (jsdom tests).
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(await file.arrayBuffer()))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}
