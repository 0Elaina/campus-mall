import {
  captureSessionIdentity,
  isSameSession,
  type SaveAddressPayload,
  type SessionIdentity,
} from '@campus-mall/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addressApi, useAuthStore } from '@/lib/runtime'

export const addressKeys = {
  all: ['private', 'addresses'] as const,
  list: (accountId: string) => ['private', 'addresses', accountId] as const,
}

function invalidateIfSameSession(
  queryClient: ReturnType<typeof useQueryClient>,
  started: SessionIdentity,
): void {
  if (!started.accountId || !isSameSession(useAuthStore, started)) {
    return
  }
  void queryClient.invalidateQueries({
    queryKey: addressKeys.list(started.accountId),
  })
}

export function useAddresses() {
  const accountId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: addressKeys.list(accountId ?? ''),
    queryFn: () => addressApi.listAddresses(),
    enabled: Boolean(accountId),
    staleTime: 30_000,
  })
}

export function useSaveAddress() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (args: {
      targetId: string | null
      payload: SaveAddressPayload
    }) => {
      const started = captureSessionIdentity(useAuthStore)
      const saved = args.targetId
        ? await addressApi.updateAddress(args.targetId, args.payload)
        : await addressApi.createAddress(args.payload)
      return { started, saved }
    },
    onSuccess: ({ started }) => {
      invalidateIfSameSession(queryClient, started)
    },
  })
}

export function useSetDefaultAddress() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const started = captureSessionIdentity(useAuthStore)
      const saved = await addressApi.setDefaultAddress(id)
      return { started, saved }
    },
    onSuccess: ({ started }) => {
      invalidateIfSameSession(queryClient, started)
    },
  })
}

export function useDeleteAddress() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const started = captureSessionIdentity(useAuthStore)
      await addressApi.deleteAddress(id)
      return { started }
    },
    onSuccess: ({ started }) => {
      invalidateIfSameSession(queryClient, started)
    },
  })
}
