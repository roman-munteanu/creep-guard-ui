/** Mirrors the backend: CSV, XLSX and text PDF up to 10 MB (photos/scans arrive in Step 8). */
export const ACCEPTED_EXTENSIONS = ['.csv', '.xlsx', '.pdf'] as const
export const ACCEPT_ATTRIBUTE = ACCEPTED_EXTENSIONS.join(',')
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

export type FileProblem = 'unsupported_type' | 'too_large' | 'empty'

export function fileExtension(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot < 0 ? '' : name.slice(dot).toLowerCase()
}

/** Client-side pre-check (the API validates again). */
export function checkFile(file: { name: string; size: number }): FileProblem | null {
  if (!(ACCEPTED_EXTENSIONS as readonly string[]).includes(fileExtension(file.name))) {
    return 'unsupported_type'
  }
  if (file.size === 0) return 'empty'
  if (file.size > MAX_UPLOAD_BYTES) return 'too_large'
  return null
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
