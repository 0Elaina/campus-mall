import type { SaveAddressPayload } from '@campus-mall/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addressApi, useAuthStore } from '@/lib/runtime'

export const addressKeys = {
  all: ['private', 'addresses'] as const,
  list: (accountId: string) => ['private', 'addresses', accountId] as const,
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
    mutationFn: ({
      targetId,
      payload,
    }: {
      targetId: string | null
      payload: SaveAddressPayload
    }) =>
      targetId
        ? addressApi.updateAddress(targetId, payload)
        : addressApi.createAddress(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: addressKeys.all })
    },
  })
}

export function useSetDefaultAddress() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => addressApi.setDefaultAddress(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: addressKeys.all })
    },
  })
}

export function useDeleteAddress() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => addressApi.deleteAddress(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: addressKeys.all })
    },
  })
}
