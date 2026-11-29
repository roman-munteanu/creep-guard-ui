import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

// Dev-only stub of the creep-guard-be API, enabled with `npm run dev:mock`.
// It is a Vite dev-server middleware, so none of this code ends up in the production bundle.
//
// Login: any valid email; the code is always 123456 (also printed in the terminal).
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

async function handle(req: IncomingMessage, path: string): Promise<Reply> {
  const route = `${req.method} ${path}`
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

    default:
      return error(501, 'not_implemented', `Mock API has no route ${route}`)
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
