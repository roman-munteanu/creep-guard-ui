import { ApiError } from './client'

/** Reads a numeric field from ApiError.details (e.g. retry_after_seconds, remaining_attempts). */
export function detailNumber(err: unknown, key: string): number | undefined {
  if (!(err instanceof ApiError) || typeof err.details !== 'object' || err.details === null)
    return undefined
  const value = (err.details as Record<string, unknown>)[key]
  return typeof value === 'number' ? value : undefined
}

/** Reads a string field from ApiError.details (e.g. field of a validation_error). */
export function detailString(err: unknown, key: string): string | undefined {
  if (!(err instanceof ApiError) || typeof err.details !== 'object' || err.details === null)
    return undefined
  const value = (err.details as Record<string, unknown>)[key]
  return typeof value === 'string' ? value : undefined
}

/** Returns the backend error code, "network_error", or "unknown". */
export function errorCode(err: unknown): string {
  return err instanceof ApiError ? err.code : 'unknown'
}
