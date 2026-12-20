import {
  captureSessionIdentity,
  isApiError,
  isSameSession,
  type CartSnapshot,
  type RemoveCartItemsPayload,
  type SessionIdentity,
  type UpdateCartSelectedPayload,
} from '@campus-mall/shared'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { cartApi, useAuthStore } from '@/lib/runtime'
import { useSessionMutation } from '@/lib/session-mutation'

export const cartKeys = {
  all: ['private', 'cart'] as const,
  detail: (accountId: string) => ['private', 'cart', accountId] as const,
}

async function applyCartSnapshot(
  queryClient: ReturnType<typeof useQueryClient>,
  started: SessionIdentity,
  snapshot: CartSnapshot,
): Promise<void> {
  if (!started.accountId || !isSameSession(useAuthStore, started)) {
    return
  }
  const queryKey = cartKeys.detail(started.accountId)
  await queryClient.cancelQueries({ queryKey })
  if (!isSameSession(useAuthStore, started)) {
    return
  }
  queryClient.setQueryData<CartSnapshot>(queryKey, snapshot)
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

function useCartMutation<TInput>(
  mutationFn: (input: TInput, started: SessionIdentity) => Promise<CartSnapshot>,
) {
  const queryClient = useQueryClient()
  const accountId = useAuthStore((state) => state.session?.account.id)

  return useSessionMutation<TInput, CartSnapshot>({
    scope: { id: `cart:${accountId ?? 'guest'}` },
    onMutate: async ({ started }) => {
      if (started.accountId && isSameSession(useAuthStore, started)) {
        await queryClient.cancelQueries({
          queryKey: cartKeys.detail(started.accountId),
        })
      }
    },
    mutationFn,
    onSuccess: async (snapshot, { started }) => {
      await applyCartSnapshot(queryClient, started, snapshot)
    },
    onError: (err, { started }) => {
      if (isApiError(err) && err.code === 'SESSION_CHANGED') {
        return
      }
      invalidateIfSameSession(queryClient, started)
    },
  })
}

export function useCart(options?: { silentError?: boolean }) {
  const accountId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: cartKeys.detail(accountId ?? ''),
    queryFn: () => {
      const expectedSession = captureSessionIdentity(useAuthStore)
      return cartApi.getCart({ expectedSession })
    },
    enabled: Boolean(accountId),
    staleTime: 15_000,
    meta: options?.silentError ? { silentError: true } : undefined,
  })
}

export function useAddToCart() {
  return useCartMutation<{ product_id: string; quantity: number }>(
    (payload, started) =>
      cartApi.addItem(payload, { expectedSession: started }),
  )
}

export function useUpdateCartQuantity() {
  return useCartMutation<{ productId: string; quantity: number }>(
    (payload, started) =>
      cartApi.updateQuantity(
        payload.productId,
        { quantity: payload.quantity },
        { expectedSession: started },
      ),
  )
}

export function useSetCartSelected() {
  return useCartMutation<UpdateCartSelectedPayload>((payload, started) =>
    cartApi.setSelected(payload, { expectedSession: started }),
  )
}

export function useRemoveCartItems() {
  return useCartMutation<RemoveCartItemsPayload>((payload, started) =>
    cartApi.removeItems(payload, { expectedSession: started }),
  )
}

export function useClearCart() {
  return useCartMutation<void>((_input, started) =>
    cartApi.clearCart({ expectedSession: started }),
  )
}
