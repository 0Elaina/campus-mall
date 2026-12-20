import {
  captureSessionIdentity,
  isSameSession,
  type CartSnapshot,
  type RemoveCartItemsPayload,
  type SessionIdentity,
  type UpdateCartSelectedPayload,
} from '@campus-mall/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cartApi, useAuthStore } from '@/lib/runtime'

export const cartKeys = {
  all: ['private', 'cart'] as const,
  detail: (accountId: string) => ['private', 'cart', accountId] as const,
}

function syncCartSnapshot(
  queryClient: ReturnType<typeof useQueryClient>,
  started: SessionIdentity,
  snapshot: CartSnapshot,
): void {
  if (!started.accountId || !isSameSession(useAuthStore, started)) {
    return
  }
  queryClient.setQueryData<CartSnapshot>(
    cartKeys.detail(started.accountId),
    snapshot,
  )
}

function invalidateIfSameSession(
  queryClient: ReturnType<typeof useQueryClient>,
  started: SessionIdentity,
): void {
  if (!started.accountId || !isSameSession(useAuthStore, started)) {
    return
  }
  void queryClient.invalidateQueries({
    queryKey: cartKeys.detail(started.accountId),
  })
}

export function useCart(options?: { silentError?: boolean }) {
  const accountId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: cartKeys.detail(accountId ?? ''),
    queryFn: () => cartApi.getCart(),
    enabled: Boolean(accountId),
    staleTime: 15_000,
    meta: options?.silentError ? { silentError: true } : undefined,
  })
}

export function useAddToCart() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: { product_id: string; quantity: number }) => {
      const started = captureSessionIdentity(useAuthStore)
      const snapshot = await cartApi.addItem(payload)
      return { started, snapshot }
    },
    onSuccess: ({ started, snapshot }) => {
      syncCartSnapshot(queryClient, started, snapshot)
    },
  })
}

export function useUpdateCartQuantity() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: { productId: string; quantity: number }) => {
      const started = captureSessionIdentity(useAuthStore)
      try {
        const snapshot = await cartApi.updateQuantity(payload.productId, {
          quantity: payload.quantity,
        })
        return { started, snapshot }
      } catch (err) {
        invalidateIfSameSession(queryClient, started)
        throw err
      }
    },
    onSuccess: ({ started, snapshot }) => {
      syncCartSnapshot(queryClient, started, snapshot)
    },
  })
}

export function useSetCartSelected() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: UpdateCartSelectedPayload) => {
      const started = captureSessionIdentity(useAuthStore)
      try {
        const snapshot = await cartApi.setSelected(payload)
        return { started, snapshot }
      } catch (err) {
        invalidateIfSameSession(queryClient, started)
        throw err
      }
    },
    onSuccess: ({ started, snapshot }) => {
      syncCartSnapshot(queryClient, started, snapshot)
    },
  })
}

export function useRemoveCartItems() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: RemoveCartItemsPayload) => {
      const started = captureSessionIdentity(useAuthStore)
      try {
        const snapshot = await cartApi.removeItems(payload)
        return { started, snapshot }
      } catch (err) {
        invalidateIfSameSession(queryClient, started)
        throw err
      }
    },
    onSuccess: ({ started, snapshot }) => {
      syncCartSnapshot(queryClient, started, snapshot)
    },
  })
}

export function useClearCart() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      const started = captureSessionIdentity(useAuthStore)
      const snapshot = await cartApi.clearCart()
      return { started, snapshot }
    },
    onSuccess: ({ started, snapshot }) => {
      syncCartSnapshot(queryClient, started, snapshot)
    },
  })
}
