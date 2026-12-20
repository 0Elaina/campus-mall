import type {
  CartSnapshot,
  RemoveCartItemsPayload,
  UpdateCartSelectedPayload,
} from '@campus-mall/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cartApi, useAuthStore } from '@/lib/runtime'

export const cartKeys = {
  all: ['private', 'cart'] as const,
  detail: (accountId: string) => ['private', 'cart', accountId] as const,
}

function useCartMutation<TInput>(
  mutationFn: (input: TInput) => Promise<CartSnapshot>,
) {
  const queryClient = useQueryClient()
  const accountId = useAuthStore((state) => state.session?.account.id)
  const queryKey = cartKeys.detail(accountId ?? '')

  return useMutation({
    scope: { id: `cart:${accountId ?? 'guest'}` },
    mutationFn,
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: async (snapshot) => {
      await queryClient.cancelQueries({ queryKey })
      queryClient.setQueryData<CartSnapshot>(queryKey, snapshot)
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey })
    },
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
  return useCartMutation((payload: { product_id: string; quantity: number }) =>
    cartApi.addItem(payload),
  )
}

export function useUpdateCartQuantity() {
  return useCartMutation((payload: { productId: string; quantity: number }) =>
    cartApi.updateQuantity(payload.productId, { quantity: payload.quantity }),
  )
}

export function useSetCartSelected() {
  return useCartMutation((payload: UpdateCartSelectedPayload) =>
    cartApi.setSelected(payload),
  )
}

export function useRemoveCartItems() {
  return useCartMutation((payload: RemoveCartItemsPayload) =>
    cartApi.removeItems(payload),
  )
}

export function useClearCart() {
  return useCartMutation<void>(() => cartApi.clearCart())
}
