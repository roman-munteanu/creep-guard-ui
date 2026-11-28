import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

// Dev-only stub of the creep-guard-be API, enabled with `npm run dev:mock`.
// It is a Vite dev-server middleware, so none of this code ends up in the production bundle.
// Add routes here as the corresponding backend endpoints are specified (Steps 2–5).

type Handler = (req: IncomingMessage) => { status: number; body?: unknown }

const me = {
  user: {
    user_id: 'usr_01JDX7ZQ3K0000000000000000',
    email: 'owner@bistronord.md',
    default_tenant_id: '01JDX7ZQ3K',
    locale: 'en',
    token_version: 1,
    created_at: '2026-11-01T09:00:00Z',
  },
  tenant: {
    tenant_id: '01JDX7ZQ3K',
    business_name: 'Bistro Nord',
    currency: 'MDL',
    locale: 'en',
    alert_threshold_pct: '3',
    email_alerts_enabled: true,
    track_pack_shrink: true,
    alert_email: 'owner@bistronord.md',
    plan: 'trial',
    subscription_status: 'trial',
    trial_invoice_limit: 5,
    trial_invoices_used: 2,
    created_at: '2026-11-01T09:00:00Z',
  },
}

const routes: Record<string, Handler> = {
  'GET /me': () => ({ status: 200, body: me }),
  'POST /auth/logout': () => ({ status: 204 }),
}

function send(res: ServerResponse, status: number, body?: unknown) {
  res.statusCode = status
  if (body === undefined) {
    res.end()
    return
  }
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

export function mockApi(): Plugin {
  return {
    name: 'creep-guard-mock-api',
    apply: 'serve',
    configureServer(server) {
      // Mounted at /api, so req.url is the path after the prefix (e.g. "/me").
      server.middlewares.use('/api', (req, res) => {
        const path = (req.url ?? '/').split('?')[0]
        const handler = routes[`${req.method} ${path}`]
        // Small delay so loading states are visible during development.
        setTimeout(() => {
          if (!handler) {
            send(res, 501, {
              error: {
                code: 'not_implemented',
                message: `Mock API has no route ${req.method} ${path}`,
              },
            })
            return
          }
          const { status, body } = handler(req)
          send(res, status, body)
        }, 250)
      })
    },
  }
}
