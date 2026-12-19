import type { FieldError } from '../types/api'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly errors: FieldError[]
  readonly silent: boolean

  constructor(
    status: number,
    code: string,
    message: string,
    errors: FieldError[] = [],
    silent = false,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.errors = errors
    this.silent = silent
  }
}

export function isApiError(err: unknown): err is ApiError {
  return err instanceof ApiError
}
