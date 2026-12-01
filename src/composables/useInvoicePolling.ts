import { onBeforeUnmount, ref } from 'vue'
import { getInvoice } from '@/api/invoices'
import type { InvoiceDetail } from '@/types/api'
import type { InvoiceStatus } from '@/types/domain'

export const IN_PROGRESS: InvoiceStatus[] = ['UPLOADED', 'PROCESSING']

/**
 * Polls GET /api/invoices/{id} every `intervalMs` until the invoice leaves UPLOADED/PROCESSING
 * or `timeoutMs` passes. Resolves with the last detail (still in progress on timeout).
 */
export function useInvoicePolling(intervalMs = 2000, timeoutMs = 90_000) {
  const polling = ref(false)
  let cancelled = false
  let timer: ReturnType<typeof setTimeout> | undefined

  function stop() {
    cancelled = true
    polling.value = false
    if (timer) clearTimeout(timer)
  }

  onBeforeUnmount(stop)

  function waitUntilProcessed(id: string): Promise<InvoiceDetail> {
    cancelled = false
    polling.value = true
    const deadline = Date.now() + timeoutMs
    return new Promise((resolve, reject) => {
      const tick = async () => {
        try {
          const detail = await getInvoice(id)
          if (cancelled) return
          if (!IN_PROGRESS.includes(detail.invoice.status) || Date.now() >= deadline) {
            polling.value = false
            resolve(detail)
            return
          }
          timer = setTimeout(tick, intervalMs)
        } catch (err) {
          polling.value = false
          reject(err)
        }
      }
      timer = setTimeout(tick, intervalMs)
    })
  }

  return { polling, waitUntilProcessed, stop }
}
