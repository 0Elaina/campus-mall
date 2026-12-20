import {
  captureSessionIdentity,
  isSameSession,
  type SaveAddressPayload,
  type SessionIdentity,
} from '@campus-mall/shared'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { addressApi, useAuthStore } from '@/lib/runtime'
import { useSessionMutation } from '@/lib/session-mutation'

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
    queryFn: () => {
      const expectedSession = captureSessionIdentity(useAuthStore)
      return addressApi.listAddresses({ expectedSession })
    },
    enabled: Boolean(accountId),
    staleTime: 30_000,
  })
}

export function useSaveAddress() {
  const queryClient = useQueryClient()

  return useSessionMutation<
    { targetId: string | null; payload: SaveAddressPayload },
    Awaited<ReturnType<typeof addressApi.createAddress>>
  >({
    mutationFn: (args, started) =>
      args.targetId
        ? addressApi.updateAddress(args.targetId, args.payload, {
            expectedSession: started,
          })
        : addressApi.createAddress(args.payload, { expectedSession: started }),
    onSuccess: (_saved, { started }) => {
      invalidateIfSameSession(queryClient, started)
    },
  })
}

export function useSetDefaultAddress() {
  const queryClient = useQueryClient()

  return useSessionMutation<
    string,
    Awaited<ReturnType<typeof addressApi.setDefaultAddress>>
  >({
    mutationFn: (id, started) =>
      addressApi.setDefaultAddress(id, { expectedSession: started }),
    onSuccess: (_saved, { started }) => {
      invalidateIfSameSession(queryClient, started)
    },
  })
}

export function useDeleteAddress() {
  const queryClient = useQueryClient()

  return useSessionMutation<string, void>({
    mutationFn: (id, started) =>
      addressApi.deleteAddress(id, { expectedSession: started }),
    onSuccess: (_data, { started }) => {
      invalidateIfSameSession(queryClient, started)
    },
  })
}
