import {
  assertSameSession,
  captureSessionIdentity,
  type SessionIdentity,
} from '@campus-mall/shared'
import {
  useMutation,
  type MutateOptions,
  type UseMutationOptions,
  type UseMutationResult,
} from '@tanstack/react-query'
import { useAuthStore } from '@/lib/runtime'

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

/** 在提交瞬间捕获会话快照，并在延迟执行/恢复前断言身份未变更 */
export function useSessionMutation<TInput, TData, TContext = unknown>(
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
      assertSameSession(useAuthStore, started)
      return mutationFn(input, started)
    },
  })

  return {
    ...mutation,
    mutate: (input, callOptions) =>
      mutation.mutate(
        { input, started: captureSessionIdentity(useAuthStore) },
        callOptions,
      ),
    mutateAsync: (input, callOptions) =>
      mutation.mutateAsync(
        { input, started: captureSessionIdentity(useAuthStore) },
        callOptions,
      ),
  }
}
