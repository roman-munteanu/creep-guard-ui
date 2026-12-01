import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

// Dev-only stub of the creep-guard-be API, enabled with `npm run dev:mock`.
// It is a Vite dev-server middleware, so none of this code ends up in the production bundle.
//
// Login: any valid email; the code is always 123456 (also printed in the terminal).
// Invoices: any uploaded file becomes the README example invoice (a file named "scan….pdf" fails
// as a scanned PDF), so the upload → review flow can be clicked through without a backend.
// State lives in memory and resets when the dev server restarts.

const MOCK_CODE = '123456'
const COOKIE = 'cg_session'
const CLIENT_HEADER = 'x-requested-with'

interface Account {
  user: Record<string, unknown>
  tenant: Record<string, unknown>
}

const accounts = new Map<string, Account>()
const sessions = new Map<string, string>() // token → email
const attempts = new Map<string, number>()

function newAccount(email: string): Account {
  const now = new Date().toISOString()
  const id = Math.random().toString(36).slice(2, 12).toUpperCase()
  return {
    user: {
      user_id: `USR${id}`,
      email,
      default_tenant_id: `TEN${id}`,
      locale: 'en',
      token_version: 1,
      created_at: now,
    },
    tenant: {
      tenant_id: `TEN${id}`,
      business_name: '',
      currency: 'MDL',
      locale: 'en',
      alert_threshold_pct: '3',
      email_alerts_enabled: true,
      track_pack_shrink: true,
      alert_email: email,
      plan: 'trial',
      subscription_status: 'trial',
      trial_invoice_limit: 5,
      trial_invoices_used: 0,
      created_at: now,
    },
  }
}

interface Reply {
  status: number
  body?: unknown
  headers?: Record<string, string>
}

const error = (status: number, code: string, message: string, details?: unknown): Reply => ({
  status,
  body: { error: { code, message, ...(details ? { details } : {}) } },
})

function sessionEmail(req: IncomingMessage): string | undefined {
  const match = (req.headers.cookie ?? '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`))
  return match ? sessions.get(match[1]!) : undefined
}

function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let raw = ''
    req.on('data', (chunk: Buffer) => (raw += chunk.toString()))
    req.on('end', () => {
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {})
      } catch {
        resolve({})
      }
    })
  })
}

const validEmail = (v: unknown): v is string =>
  typeof v === 'string' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim())

// ─── Invoices (in memory) ────────────────────────────────────────────────────
// Upload targets point at /api/dev/uploads (same as `make run-api`); every "uploaded" file
// becomes the README example invoice after ~1.5 s, missing supplier and date for review.

interface MockInvoice {
  owner: string
  invoice: Record<string, unknown>
  lines: Record<string, unknown>[]
}

const invoices = new Map<string, MockInvoice>()
const pendingUploads = new Map<string, string>() // upload key → invoice id

const sampleLines = [
  ['20117', 'Ulei floarea-soarelui rafinat 5L', '4', 'pcs', '165', '660'],
  ['30051', 'Piept pui refrigerat', '25', 'kg', '78', '1950'],
  ['10442', 'Unt 82% bloc 4.5kg', '2', 'pcs', '610', '1220'],
  ['40210', 'Usturoi', '3', 'kg', '45', '135'],
]

function issuesFor(inv: Record<string, unknown>) {
  const issues: Record<string, unknown>[] = []
  if (!inv.vendor_name)
    issues.push({
      code: 'vendor_missing',
      field: 'vendor_name',
      message: 'Supplier name is missing.',
    })
  if (!inv.invoice_number)
    issues.push({
      code: 'invoice_number_missing',
      field: 'invoice_number',
      message: 'Invoice number is missing.',
    })
  if (!inv.invoice_date)
    issues.push({
      code: 'invoice_date_missing',
      field: 'invoice_date',
      message: 'Invoice date is missing.',
    })
  return issues
}

function revalidate(m: MockInvoice) {
  m.invoice.issues = issuesFor(m.invoice)
  m.invoice.status = (m.invoice.issues as unknown[]).length ? 'NEEDS_REVIEW' : 'EXTRACTED'
  m.invoice.line_count = m.lines.length
  m.invoice.vendor_slug = String(m.invoice.vendor_name ?? '')
    .toLowerCase()
    .replace(/\s+srl$/, '')
    .replace(/\W+/g, '-')
}

function simulateProcessing(id: string) {
  setTimeout(() => {
    const m = invoices.get(id)
    if (!m) return
    const name = String(m.invoice.filename)
    if (name.toLowerCase().endsWith('.pdf') && name.toLowerCase().includes('scan')) {
      Object.assign(m.invoice, { status: 'FAILED', failure_reason: 'scanned_pdf' })
      return
    }
    m.lines = sampleLines.map(([sku, desc, qty, unit, price, total], i) => ({
      invoice_id: id,
      line_no: i + 1,
      vendor_slug: '',
      sku_key: sku,
      vendor_sku: sku,
      raw_desc: desc,
      qty,
      unit,
      unit_price_net: price,
      vat_rate: '20',
      line_total_net: total,
      is_backdated: false,
    }))
    Object.assign(m.invoice, { invoice_number: name.replace(/\.[^.]+$/, ''), total_net: '3965' })
    revalidate(m)
    const acc = accounts.get(m.owner)
    if (acc) acc.tenant.trial_invoices_used = Number(acc.tenant.trial_invoices_used ?? 0) + 1
  }, 1500)
}

function detail(m: MockInvoice): Reply {
  return { status: 200, body: { invoice: m.invoice, lines: m.lines } }
}

async function handleInvoices(
  req: IncomingMessage,
  path: string,
  email: string,
): Promise<Reply | undefined> {
  const method = req.method ?? 'GET'
  if (method === 'GET' && path === '/vendors') {
    const seen = new Map<string, string>()
    for (const m of invoices.values()) {
      if (m.owner === email && m.invoice.vendor_name)
        seen.set(String(m.invoice.vendor_slug), String(m.invoice.vendor_name))
    }
    return { status: 200, body: { items: [...seen].map(([slug, name]) => ({ slug, name })) } }
  }
  if (method === 'POST' && path === '/invoices/upload') {
    const body = await readJson(req)
    const filename = String(body.filename ?? '')
    if (!/\.(csv|xlsx|pdf)$/i.test(filename))
      return error(400, 'unsupported_file_type', 'Upload a CSV, XLSX or PDF file.')
    const dup = [...invoices.values()].find(
      (m) => m.owner === email && m.invoice.file_sha256 === body.sha256,
    )
    if (dup)
      return error(409, 'duplicate_file', 'This file was already uploaded.', {
        invoice_id: dup.invoice.invoice_id,
      })
    const id = `INV${Math.random().toString(36).slice(2, 10).toUpperCase()}`
    const ext = filename.split('.').pop()!.toLowerCase()
    const invoice = {
      invoice_id: id,
      invoice_number: '',
      vendor_slug: '',
      vendor_name: '',
      invoice_date: '',
      currency: 'MDL',
      total_net: null,
      total_vat: null,
      total_gross: null,
      status: 'UPLOADED',
      source_type: ext,
      filename,
      size_bytes: body.size,
      file_sha256: body.sha256,
      issues: [],
      line_count: 0,
      flagged_count: 0,
      uploaded_at: new Date().toISOString(),
    }
    invoices.set(id, { owner: email, invoice, lines: [] })
    const key = `uploads/mock/${id}/${filename}`
    pendingUploads.set(key, id)
    return {
      status: 201,
      body: {
        invoice,
        upload: {
          url: '/api/dev/uploads',
          fields: { key, 'Content-Type': 'application/octet-stream' },
          expires_at: '',
        },
      },
    }
  }
  if (method === 'GET' && path === '/invoices') {
    const items = [...invoices.values()].filter((m) => m.owner === email).map((m) => m.invoice)
    items.sort((a, b) =>
      String(b.invoice_date || b.uploaded_at).localeCompare(
        String(a.invoice_date || a.uploaded_at),
      ),
    )
    return { status: 200, body: { items } }
  }

  const match = path.match(/^\/invoices\/([^/]+)(?:\/(lines)\/(\d+)|\/(mapping|reprocess))?$/)
  if (!match) return undefined
  const m = invoices.get(match[1]!)
  if (!m || m.owner !== email) return error(404, 'not_found', 'Invoice not found.')
  const [, , lines, lineNo, action] = match

  if (lines) {
    const i = m.lines.findIndex((l) => l.line_no === Number(lineNo))
    if (i < 0) return error(404, 'not_found', 'Line not found.')
    if (method === 'DELETE') m.lines.splice(i, 1)
    else Object.assign(m.lines[i]!, await readJson(req))
    revalidate(m)
    return detail(m)
  }
  if (action) {
    Object.assign(m.invoice, { status: 'UPLOADED', failure_reason: undefined })
    simulateProcessing(String(m.invoice.invoice_id))
    return { status: 202, body: { invoice: m.invoice } }
  }
  if (method === 'GET') return detail(m)
  if (method === 'PUT') {
    Object.assign(m.invoice, await readJson(req))
    revalidate(m)
    return detail(m)
  }
  if (method === 'DELETE') {
    invoices.delete(match[1]!)
    return { status: 204 }
  }
  return undefined
}

async function handle(req: IncomingMessage, path: string): Promise<Reply> {
  const route = `${req.method} ${path}`
  // Mimics the S3 presigned POST: no session cookie or client header, authorized by the key.
  if (route === 'POST /dev/uploads') {
    const raw = await new Promise<string>((resolve) => {
      let buf = ''
      req.on('data', (c: Buffer) => (buf += c.toString('latin1')))
      req.on('end', () => resolve(buf))
    })
    const key = raw.match(/name="key"\r\n\r\n([^\r]+)/)?.[1] ?? ''
    const id = pendingUploads.get(key)
    if (!id)
      return { status: 403, body: { error: { code: 'forbidden', message: 'Unknown upload key.' } } }
    pendingUploads.delete(key)
    simulateProcessing(id)
    return { status: 204 }
  }
  if (req.method !== 'GET' && req.headers[CLIENT_HEADER] !== 'creep-guard-ui') {
    return error(403, 'client_header_missing', 'Missing X-Requested-With header.')
  }

  switch (route) {
    case 'GET /health':
      return { status: 200, body: { status: 'ok', version: 'mock' } }

    case 'POST /auth/request-code': {
      const { email } = await readJson(req)
      if (!validEmail(email))
        return error(400, 'invalid_email', 'Please enter a valid email address.')
      attempts.set(email.trim().toLowerCase(), 0)
      console.log(`\n  [mock api] login code for ${email}: ${MOCK_CODE}\n`)
      return {
        status: 202,
        body: { status: 'code_sent', expires_in_seconds: 600, resend_after_seconds: 30 },
      }
    }

    case 'POST /auth/verify-code': {
      const body = await readJson(req)
      if (!validEmail(body.email))
        return error(400, 'invalid_email', 'Please enter a valid email address.')
      const email = body.email.trim().toLowerCase()
      if (!attempts.has(email))
        return error(400, 'code_expired', 'This code has expired. Request a new one.')
      if (body.code !== MOCK_CODE) {
        const used = (attempts.get(email) ?? 0) + 1
        attempts.set(email, used)
        if (used >= 5) {
          attempts.delete(email)
          return error(429, 'too_many_attempts', 'Too many wrong codes. Request a new one.')
        }
        return error(400, 'invalid_code', 'That code is not correct.', {
          remaining_attempts: 5 - used,
        })
      }
      attempts.delete(email)
      const isNew = !accounts.has(email)
      if (isNew) accounts.set(email, newAccount(email))
      const token = Math.random().toString(36).slice(2)
      sessions.set(token, email)
      return {
        status: 200,
        body: { ...accounts.get(email), is_new_user: isNew },
        headers: { 'Set-Cookie': `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict` },
      }
    }

    case 'POST /auth/logout':
      return {
        status: 204,
        headers: { 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict` },
      }

    case 'GET /me':
    case 'PUT /me': {
      const email = sessionEmail(req)
      const account = email ? accounts.get(email) : undefined
      if (!account) return error(401, 'unauthorized', 'Please log in.')
      if (req.method === 'GET') return { status: 200, body: account }

      const patch = await readJson(req)
      if ('business_name' in patch && !String(patch.business_name ?? '').trim()) {
        return error(400, 'validation_error', 'Business name is required.', {
          field: 'business_name',
        })
      }
      if ('currency' in patch && !['MDL', 'EUR', 'USD', 'RON'].includes(String(patch.currency))) {
        return error(400, 'validation_error', 'Currency must be one of MDL, EUR, USD, RON.', {
          field: 'currency',
        })
      }
      Object.assign(account.tenant, patch)
      return { status: 200, body: account }
    }

    default: {
      if (path.startsWith('/invoices') || path === '/vendors') {
        const email = sessionEmail(req)
        if (!email || !accounts.has(email)) return error(401, 'unauthorized', 'Please log in.')
        const reply = await handleInvoices(req, path, email)
        if (reply) return reply
      }
      return error(501, 'not_implemented', `Mock API has no route ${route}`)
    }
  }
}

function send(res: ServerResponse, reply: Reply) {
  res.statusCode = reply.status
  for (const [k, v] of Object.entries(reply.headers ?? {})) res.setHeader(k, v)
  if (reply.body === undefined) {
    res.end()
    return
  }
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(reply.body))
}

export function mockApi(): Plugin {
  return {
    name: 'creep-guard-mock-api',
    apply: 'serve',
    configureServer(server) {
      // Mounted at /api, so req.url is the path after the prefix (e.g. "/me").
      server.middlewares.use('/api', (req, res) => {
        const path = (req.url ?? '/').split('?')[0] ?? '/'
        // Small delay so loading states are visible during development.
        setTimeout(() => {
          handle(req, path)
            .then((reply) => send(res, reply))
            .catch((err: unknown) => send(res, error(500, 'internal_error', String(err))))
        }, 250)
      })
    },
  }
}
