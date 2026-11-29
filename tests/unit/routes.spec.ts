import { describe, expect, it } from 'vitest'
import type { RouteRecordRaw } from 'vue-router'
import en from '@/i18n/locales/en.json'
import { routes } from '@/router/routes'

function flatten(records: RouteRecordRaw[]): RouteRecordRaw[] {
  return records.flatMap((r) => [r, ...flatten(r.children ?? [])])
}

function lookup(key: string): unknown {
  return key
    .split('.')
    .reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], en)
}

describe('routes', () => {
  const all = flatten(routes)

  it('has unique route names', () => {
    const names = all.map((r) => r.name).filter(Boolean)
    expect(new Set(names).size).toBe(names.length)
  })

  it('every titleKey exists in en.json', () => {
    for (const r of all) {
      if (r.meta?.titleKey) expect(lookup(r.meta.titleKey), r.meta.titleKey).toBeTypeOf('string')
    }
  })

  it('placeholder pages declare an MVP step (2–6)', () => {
    for (const r of all.filter((r) => r.meta?.plannedStep !== undefined)) {
      expect(r.meta!.plannedStep).toBeGreaterThanOrEqual(2)
      expect(r.meta!.plannedStep).toBeLessThanOrEqual(6)
    }
  })
})

describe('en.json', () => {
  it('every message compiles', async () => {
    // Same compiler vue-i18n uses at runtime (transitive dependency of vue-i18n).
    const { baseCompile } = await import('@intlify/message-compiler')
    const leaves = (node: unknown, prefix = ''): [string, string][] =>
      Object.entries(node as Record<string, unknown>).flatMap(([k, v]) =>
        typeof v === 'string'
          ? [[`${prefix}${k}`, v] as [string, string]]
          : leaves(v, `${prefix}${k}.`),
      )
    for (const [key, message] of leaves(en)) {
      const errors: string[] = []
      baseCompile(message, { onError: (e: Error) => errors.push(e.message) })
      expect(errors, key).toEqual([])
    }
  })
})
