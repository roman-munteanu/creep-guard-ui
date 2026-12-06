import type {
  ColumnMapping,
  FileLink,
  InvoiceDetail,
  InvoiceFilters,
  InvoiceHeaderPatch,
  InvoiceLinePatch,
  InvoiceList,
  UploadResponse,
  VendorList,
} from '@/types/api'
import type { Invoice } from '@/types/domain'
import { api, ApiError } from './client'

/** POST /api/invoices/upload — creates the invoice and returns a presigned upload target. */
export function requestUpload(file: { name: string; size: number }, sha256: string) {
  return api.post<UploadResponse>('/invoices/upload', {
    filename: file.name,
    size: file.size,
    sha256,
  })
}

/**
 * Uploads the file directly to S3 (presigned POST). XMLHttpRequest is used because fetch
 * cannot report upload progress. No cookies are sent: the policy in the fields authorizes it.
 */
export function uploadFile(
  target: UploadResponse['upload'],
  file: Blob,
  onProgress?: (fraction: number) => void,
): Promise<void> {
  const form = new FormData()
  for (const [k, v] of Object.entries(target.fields)) form.append(k, v)
  form.append('file', file) // must be the last field
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', target.url)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total)
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(1)
        resolve()
      } else {
        reject(new ApiError(xhr.status, 'upload_failed', `Upload failed (HTTP ${xhr.status}).`))
      }
    }
    xhr.onerror = () => reject(new ApiError(0, 'network_error', 'Upload failed: network error.'))
    xhr.send(form)
  })
}

export function listInvoices(filters: InvoiceFilters = {}) {
  return api.get<InvoiceList>('/invoices', { query: { ...filters } })
}

export function getInvoice(id: string) {
  return api.get<InvoiceDetail>(`/invoices/${encodeURIComponent(id)}`)
}

export function updateInvoice(id: string, patch: InvoiceHeaderPatch) {
  return api.put<InvoiceDetail>(`/invoices/${encodeURIComponent(id)}`, patch)
}

export function updateLine(id: string, lineNo: number, patch: InvoiceLinePatch) {
  return api.put<InvoiceDetail>(`/invoices/${encodeURIComponent(id)}/lines/${lineNo}`, patch)
}

export function deleteLine(id: string, lineNo: number) {
  return api.delete<InvoiceDetail>(`/invoices/${encodeURIComponent(id)}/lines/${lineNo}`)
}

/** POST /api/invoices/{id}/mapping — save the column mapping and re-extract (202). */
export function setMapping(id: string, mapping: ColumnMapping) {
  return api.post<{ invoice: Invoice }>(`/invoices/${encodeURIComponent(id)}/mapping`, mapping)
}

/** POST /api/invoices/{id}/reprocess — re-run extraction (202). */
export function reprocessInvoice(id: string) {
  return api.post<{ invoice: Invoice }>(`/invoices/${encodeURIComponent(id)}/reprocess`)
}

export function deleteInvoice(id: string) {
  return api.delete<void>(`/invoices/${encodeURIComponent(id)}`)
}

export function listVendors() {
  return api.get<VendorList>('/vendors')
}

/** POST /api/invoices/{id}/confirm — add the invoice to the price history. */
export function confirmInvoice(id: string) {
  return api.post<InvoiceDetail>(`/invoices/${encodeURIComponent(id)}/confirm`)
}

/** GET /api/invoices/{id}/file — link to the original file (until the invoice is confirmed). */
export function getInvoiceFile(id: string) {
  return api.get<FileLink>(`/invoices/${encodeURIComponent(id)}/file`)
}
