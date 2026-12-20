import {
  useMutation,
  type MutateOptions,
  type UseMutationOptions,
  type UseMutationResult,
} from '@tanstack/react-query'
import {
  assertSameSession,
  captureSessionIdentity,
  type SessionIdentity,
} from '../auth/auth-session'
import type { AuthStore } from '../auth/auth-store'

export interface SessionBoundVariables<TInput> {
  input: TInput
  started: SessionIdentity
}

type SessionMutationOptions<TInput, TData, TContext> = Omit<
  UseMutationOptions<TData, Error, SessionBoundVariables<TInput>, TContext>,
  'mutationFn'
> & {
  mutationFn: (input: TInput, started: SessionIdentity) => Promise<TData>
}

export type SessionMutationResult<TInput, TData, TContext = unknown> = Omit<
  UseMutationResult<TData, Error, SessionBoundVariables<TInput>, TContext>,
  'mutate' | 'mutateAsync'
> & {
  mutate: (
    input: TInput,
    options?: MutateOptions<
      TData,
      Error,
      SessionBoundVariables<TInput>,
      TContext
    >,
  ) => void
  mutateAsync: (
    input: TInput,
    options?: MutateOptions<
      TData,
      Error,
      SessionBoundVariables<TInput>,
      TContext
    >,
  ) => Promise<TData>
}

/** 创建绑定指定 AuthStore 的会话守卫 mutation hook，供多端复用 */
export function createUseSessionMutation(authStore: AuthStore) {
  return function useSessionMutation<TInput, TData, TContext = unknown>(
    options: SessionMutationOptions<TInput, TData, TContext>,
  ): SessionMutationResult<TInput, TData, TContext> {
    const { mutationFn, ...rest } = options
    const mutation = useMutation<
      TData,
      Error,
      SessionBoundVariables<TInput>,
      TContext
    >({
      ...rest,
      mutationFn: ({ input, started }) => {
        assertSameSession(authStore, started)
        return mutationFn(input, started)
      },
    })

    return {
      ...mutation,
      mutate: (input, callOptions) =>
        mutation.mutate(
          { input, started: captureSessionIdentity(authStore) },
          callOptions,
        ),
      mutateAsync: (input, callOptions) =>
        mutation.mutateAsync(
          { input, started: captureSessionIdentity(authStore) },
          callOptions,
        ),
    }
  }
}
