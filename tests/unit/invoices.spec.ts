import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Invoice, InvoiceLine } from '@/types/domain'
import { checkFile } from '@/utils/file'
import { json, me, mountApp, settle, stubApi } from './helpers'

function invoice(over: Partial<Invoice> = {}): Invoice {
  return {
    invoice_id: 'I1',
    invoice_number: 'INV-2026-1148',
    vendor_slug: 'agronord',
    vendor_name: 'AgroNord SRL',
    invoice_date: '2026-11-24',
    currency: 'MDL',
    total_net: '3965',
    total_vat: null,
    total_gross: null,
    status: 'EXTRACTED',
    source_type: 'csv',
    filename: 'INV-2026-1148.csv',
    size_bytes: 300,
    file_sha256: 'x',
    issues: [],
    line_count: 2,
    flagged_count: 0,
    uploaded_at: '2026-11-30T10:00:00Z',
    ...over,
  }
}

function line(no: number, over: Partial<InvoiceLine> = {}): InvoiceLine {
  return {
    invoice_id: 'I1',
    line_no: no,
    vendor_slug: 'agronord',
    sku_key: `sku${no}`,
    raw_desc: `Item ${no}`,
    qty: '2',
    unit: 'kg',
    unit_price_net: '10',
    vat_rate: '20',
    line_total_net: '20',
    is_backdated: false,
    ...over,
  }
}

/** Fake XMLHttpRequest for the direct-to-S3 upload. */
class FakeXHR {
  static sent: { url: string; form: FormData }[] = []
  static status = 204
  upload: {
    onprogress?: (e: { lengthComputable: boolean; loaded: number; total: number }) => void
  } = {}
  onload?: () => void
  onerror?: () => void
  status = 0
  private url = ''
  open(_m: string, url: string) {
    this.url = url
  }
  send(form: FormData) {
    FakeXHR.sent.push({ url: this.url, form })
    setTimeout(() => {
      this.upload.onprogress?.({ lengthComputable: true, loaded: 5, total: 10 })
      this.status = FakeXHR.status
      this.onload?.()
    }, 0)
  }
}

function pickFiles(input: HTMLInputElement, files: File[]) {
  Object.defineProperty(input, 'files', { value: files, configurable: true })
  input.dispatchEvent(new Event('change'))
}

describe('upload', () => {
  beforeEach(() => {
    FakeXHR.sent = []
    FakeXHR.status = 204
    vi.stubGlobal('XMLHttpRequest', FakeXHR)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('hashes, uploads to the presigned target and waits for processing', async () => {
    let polls = 0
    const fetchMock = stubApi({
      'GET /me': () => json(200, me()),
      'POST /invoices/upload': () =>
        json(201, {
          invoice: invoice({ status: 'UPLOADED' }),
          upload: {
            url: 'https://bucket.s3.eu-central-1.amazonaws.com',
            fields: { key: 'uploads/t1/I1/a.csv', policy: 'p' },
            expires_at: '',
          },
        }),
      'GET /invoices/I1': () =>
        json(200, {
          invoice: invoice({ status: ++polls < 2 ? 'PROCESSING' : 'NEEDS_REVIEW' }),
          lines: [],
        }),
    })
    const { wrapper } = await mountApp('/invoices/upload')
    vi.useFakeTimers({ shouldAdvanceTime: true })

    const file = new File(['Cod;Denumire\n1;Ulei\n'], 'INV-2026-1148.csv', { type: 'text/csv' })
    pickFiles(wrapper.find('[data-test="file-input"]').element as HTMLInputElement, [file])
    await settle()
    await vi.advanceTimersByTimeAsync(5000)
    await settle()

    const body = JSON.parse(
      String(fetchMock.mock.calls.find((c) => c[0] === '/api/invoices/upload')![1]!.body),
    )
    expect(body).toMatchObject({ filename: 'INV-2026-1148.csv', size: file.size })
    expect(body.sha256).toMatch(/^[0-9a-f]{64}$/)
    expect(FakeXHR.sent[0]!.url).toBe('https://bucket.s3.eu-central-1.amazonaws.com')
    const keys = [...FakeXHR.sent[0]!.form.keys()]
    expect(keys.at(-1)).toBe('file') // file must be the last field
    expect(keys).toContain('policy')

    expect(wrapper.find('[data-test="upload-item-done"]').text()).toContain('Needs review')
    expect(wrapper.find('[data-test="open-invoice"]').attributes('href')).toBe('/invoices/I1')
  })

  it('rejects unsupported files before uploading and links duplicates', async () => {
    const fetchMock = stubApi({
      'GET /me': () => json(200, me()),
      'POST /invoices/upload': () =>
        json(409, {
          error: { code: 'duplicate_file', message: 'dup', details: { invoice_id: 'I0' } },
        }),
    })
    const { wrapper } = await mountApp('/invoices/upload')
    pickFiles(wrapper.find('[data-test="file-input"]').element as HTMLInputElement, [
      new File(['x'], 'photo.jpg'),
      new File(['a;b'], 'again.csv'),
    ])
    await settle()
    await vi.waitFor(() => expect(wrapper.findAll('[data-test="upload-error"]')).toHaveLength(2))

    const errors = wrapper.findAll('[data-test="upload-error"]')
    expect(errors[0]!.text()).toContain('Only CSV, XLSX and PDF')
    expect(errors[1]!.text()).toContain('already uploaded')
    expect(errors[1]!.find('a').attributes('href')).toBe('/invoices/I0')
    expect(fetchMock.mock.calls.filter((c) => c[0] === '/api/invoices/upload')).toHaveLength(1)
  })

  it('checks files client-side', () => {
    expect(checkFile({ name: 'a.PDF', size: 10 })).toBeNull()
    expect(checkFile({ name: 'a.xlsx', size: 11 * 1024 * 1024 })).toBe('too_large')
    expect(checkFile({ name: 'a.csv', size: 0 })).toBe('empty')
    expect(checkFile({ name: 'a.xls', size: 10 })).toBe('unsupported_type')
  })
})

describe('invoice review', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('shows issues, highlights lines and saves a line fix', async () => {
    const mismatch = {
      code: 'line_total_mismatch',
      field: 'line_total_net',
      line_no: 2,
      message: 'Quantity × unit price (20.00) does not match the line total (25.00).',
    }
    const fetchMock = stubApi({
      'GET /me': () => json(200, me()),
      'GET /invoices/I1': () =>
        json(200, {
          invoice: invoice({
            status: 'NEEDS_REVIEW',
            issues: [
              mismatch,
              {
                code: 'invoice_date_missing',
                field: 'invoice_date',
                message: 'Invoice date is missing.',
              },
            ],
            invoice_date: '',
          }),
          lines: [line(1), line(2, { line_total_net: '25' })],
        }),
      'PUT /invoices/I1/lines/2': () =>
        json(200, { invoice: invoice(), lines: [line(1), line(2)] }),
    })
    const { wrapper } = await mountApp('/invoices/I1')

    expect(wrapper.find('[data-test="issues"]').text()).toContain('Invoice date is missing.')
    expect(wrapper.find('[data-test="line-2"]').classes()).toContain('table-warning')
    expect(wrapper.find('[data-test="line-1"]').classes()).not.toContain('table-warning')
    expect(wrapper.find('[data-test="h-date"]').classes()).toContain('is-invalid')

    await wrapper.find('[data-test="line-edit-btn-2"]').trigger('click')
    await wrapper.find('[data-test="edit-total"]').setValue('20')
    await wrapper.find('[data-test="line-save"]').trigger('click')
    await settle()

    const call = fetchMock.mock.calls.find((c) => c[0] === '/api/invoices/I1/lines/2')!
    expect(JSON.parse(String(call[1]!.body))).toMatchObject({ line_total_net: '20', qty: '2' })
    expect(wrapper.find('[data-test="all-ok"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="line-edit-2"]').exists()).toBe(false)
  })

  it('shows AI-parsed photos next to the table and marks unsure lines as checked', async () => {
    const ai = invoice({
      status: 'NEEDS_REVIEW',
      source_type: 'image',
      extracted_by: 'ai',
      filename: 'note.jpg',
      issues: [{ code: 'low_confidence', line_no: 2, message: 'The AI was not sure.' }],
    })
    const fetchMock = stubApi({
      'GET /me': () => json(200, { ...me(), features: { photo_upload: true } }),
      'GET /invoices/I1': () =>
        json(200, { invoice: ai, lines: [line(1), line(2, { confidence: 0.4 })] }),
      'GET /invoices/I1/file': () =>
        json(200, { url: 'https://bucket.s3/x.jpg', content_type: 'image/jpeg', expires_at: '' }),
      'PUT /invoices/I1/lines/2': () =>
        json(200, {
          invoice: { ...ai, status: 'EXTRACTED', issues: [] },
          lines: [line(1), line(2)],
        }),
    })
    const { wrapper } = await mountApp('/invoices/I1')
    await settle()

    expect(wrapper.find('[data-test="ai-badge"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="file-image"]').attributes('src')).toBe(
      'https://bucket.s3/x.jpg',
    )
    expect(wrapper.find('[data-test="line-unsure-1"]').exists()).toBe(false)

    await wrapper.find('[data-test="line-checked-2"]').trigger('click')
    await settle()
    const put = fetchMock.mock.calls.find((c) => c[0] === '/api/invoices/I1/lines/2')!
    expect(JSON.parse(String(put[1]!.body))).toEqual({})
    expect(wrapper.find('[data-test="line-unsure-2"]').exists()).toBe(false)
  })

  it('saves header fields and shows field errors', async () => {
    let calls = 0
    stubApi({
      'GET /me': () => json(200, me()),
      'GET /invoices/I1': () =>
        json(200, {
          invoice: invoice({ status: 'NEEDS_REVIEW', vendor_name: '' }),
          lines: [line(1)],
        }),
      'PUT /invoices/I1': () =>
        ++calls === 1
          ? json(400, {
              error: {
                code: 'validation_error',
                message: 'Another invoice from this supplier already has this number.',
                details: { field: 'invoice_number' },
              },
            })
          : json(200, { invoice: invoice(), lines: [line(1)] }),
    })
    const { wrapper } = await mountApp('/invoices/I1')
    await wrapper.find('[data-test="h-vendor"]').setValue('AgroNord SRL')
    await wrapper.find('[data-test="h-save"]').trigger('submit')
    await settle()
    expect(wrapper.find('[data-test="h-number"]').classes()).toContain('is-invalid')

    await wrapper.find('form').trigger('submit')
    await settle()
    expect(wrapper.find('[data-test="message"]').text()).toBe('Saved.')
  })

  it('maps columns for an unmapped CSV and waits for re-processing', async () => {
    let gets = 0
    const preview = {
      rows: [
        ['Art', 'Text', 'Q', 'P'],
        ['20117', 'Ulei 5L', '4', '165'],
      ],
    }
    const fetchMock = stubApi({
      'GET /me': () => json(200, me()),
      'GET /invoices/I1': () =>
        ++gets === 1
          ? json(200, {
              invoice: invoice({
                status: 'NEEDS_REVIEW',
                issues: [{ code: 'columns_unmapped', message: 'Map columns.' }],
                table_preview: preview,
              }),
              lines: [],
            })
          : json(200, { invoice: invoice(), lines: [line(1)] }),
      'POST /invoices/I1/mapping': () => json(202, { invoice: invoice({ status: 'UPLOADED' }) }),
    })
    const { wrapper } = await mountApp('/invoices/I1')
    vi.useFakeTimers({ shouldAdvanceTime: true })

    expect(wrapper.find('[data-test="mapping-panel"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="mapping-apply"]').attributes('disabled')).toBeDefined()
    await wrapper.find('[data-test="map-description"]').setValue('1')
    await wrapper.find('[data-test="map-qty"]').setValue('2')
    await wrapper.find('[data-test="map-unit_price"]').setValue('3')
    await wrapper.find('[data-test="map-sku"]').setValue('0')
    await wrapper.find('[data-test="mapping-apply"]').trigger('click')
    await settle()

    const body = JSON.parse(
      String(fetchMock.mock.calls.find((c) => c[0] === '/api/invoices/I1/mapping')![1]!.body),
    )
    expect(body).toEqual({
      header_row: 0,
      description: 1,
      qty: 2,
      unit: -1,
      unit_price: 3,
      line_total: -1,
      vat_rate: -1,
      sku: 0,
    })
    expect(wrapper.find('[data-test="processing"]').exists()).toBe(true)

    await vi.advanceTimersByTimeAsync(2500)
    await settle()
    expect(wrapper.find('[data-test="processing"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="line-1"]').exists()).toBe(true)
  })

  it('explains failures and offers a retry', async () => {
    stubApi({
      'GET /me': () => json(200, me()),
      'GET /invoices/I1': () =>
        json(200, {
          invoice: invoice({
            status: 'FAILED',
            failure_reason: 'duplicate_invoice_number',
            duplicate_of: 'I0',
          }),
          lines: [],
        }),
    })
    const { wrapper } = await mountApp('/invoices/I1')
    const failure = wrapper.find('[data-test="failure"]')
    expect(failure.text()).toContain('same number already exists')
    expect(failure.find('a').attributes('href')).toBe('/invoices/I0')
    expect(wrapper.find('[data-test="retry"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="lines-table"]').exists()).toBe(false)
  })

  it('deletes after confirmation', async () => {
    const fetchMock = stubApi({
      'GET /me': () => json(200, me()),
      'GET /invoices/I1': () => json(200, { invoice: invoice(), lines: [line(1)] }),
      'DELETE /invoices/I1': () => json(204),
      'GET /invoices': () => json(200, { items: [] }),
      'GET /vendors': () => json(200, { items: [] }),
    })
    const { wrapper, router } = await mountApp('/invoices/I1')
    await wrapper.find('[data-test="delete"]').trigger('click')
    expect(
      fetchMock.mock.calls.some((c) => (c[1] as RequestInit | undefined)?.method === 'DELETE'),
    ).toBe(false)
    await wrapper.find('[data-test="confirm-yes"]').trigger('click')
    await settle()
    expect(router.currentRoute.value.name).toBe('invoices')
  })
})

describe('invoice list', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('lists invoices and filters by status', async () => {
    const fetchMock = stubApi({
      'GET /me': () => json(200, me()),
      'GET /vendors': () => json(200, { items: [{ slug: 'agronord', name: 'AgroNord SRL' }] }),
      'GET /invoices': () =>
        json(200, {
          items: [
            invoice(),
            invoice({
              invoice_id: 'I2',
              status: 'NEEDS_REVIEW',
              vendor_name: '',
              invoice_date: '',
              issues: [{ code: 'vendor_missing', message: 'x' }],
            }),
          ],
          next_cursor: 'c1',
        }),
    })
    const { wrapper, router } = await mountApp('/invoices')

    expect(wrapper.find('[data-test="invoice-I1"]').text()).toContain('AgroNord SRL')
    expect(wrapper.find('[data-test="invoice-I1"]').text()).toContain('3,965.00 MDL')
    expect(wrapper.find('[data-test="invoice-I2"]').text()).toContain('Unknown supplier')
    expect(wrapper.find('[data-test="load-more"]').exists()).toBe(true)

    await wrapper.find('[data-test="f-status"]').setValue('NEEDS_REVIEW')
    await settle()
    expect(fetchMock.mock.calls.at(-1)![0]).toBe('/api/invoices?status=NEEDS_REVIEW')
    expect(router.currentRoute.value.query.status).toBe('NEEDS_REVIEW')

    await wrapper.find('[data-test="invoice-I1"]').trigger('click')
    await settle()
    expect(router.currentRoute.value.name).toBe('invoice-detail')
  })
})
