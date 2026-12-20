import {
  isApiError,
  type CreateOrderPayload,
  type Order,
  type OrderQuery,
} from '@campus-mall/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cartKeys } from '@/features/cart/queries'
import { catalogKeys } from '@/features/catalog/queries'
import { storeKeys } from '@/features/store/queries'
import { walletKeys } from '@/features/wallet/queries'
import { orderApi, useAuthStore } from '@/lib/runtime'

export const orderKeys = {
  all: ['private', 'orders'] as const,
  account: (accountId: string) => ['private', 'orders', accountId] as const,
  list: (accountId: string, query: OrderQuery) =>
    ['private', 'orders', accountId, 'list', query] as const,
  detail: (accountId: string, orderNo: string) =>
    ['private', 'orders', accountId, 'detail', orderNo] as const,
}

export function useMyOrders(query: OrderQuery) {
  const accountId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: orderKeys.list(accountId ?? '', query),
    queryFn: () => orderApi.listMyOrders(query),
    enabled: Boolean(accountId),
    placeholderData: (prev) => prev,
    staleTime: 10_000,
  })
}

export function useMyOrder(orderNo: string | undefined) {
  const accountId = useAuthStore((state) => state.session?.account.id)

  return useQuery({
    queryKey: orderKeys.detail(accountId ?? '', orderNo ?? ''),
    queryFn: () => orderApi.getMyOrder(orderNo ?? ''),
    enabled: Boolean(accountId && orderNo),
    staleTime: 10_000,
  })
}

export function useCreateOrder() {
  const queryClient = useQueryClient()
  const accountId = useAuthStore((state) => state.session?.account.id)

  return useMutation({
    mutationFn: ({
      payload,
      idempotencyKey,
    }: {
      payload: CreateOrderPayload
      idempotencyKey: string
    }) => orderApi.createOrder(payload, idempotencyKey),
    onSuccess: (order) => {
      if (accountId) {
        queryClient.setQueryData<Order>(
          orderKeys.detail(accountId, order.order_no),
          order,
        )
        void queryClient.invalidateQueries({
          queryKey: [...orderKeys.account(accountId), 'list'],
        })
      }
      void queryClient.invalidateQueries({ queryKey: cartKeys.all })
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all })
    },
    onError: (err) => {
      if (isApiError(err) && err.code === 'STORE_CLOSED') {
        void queryClient.invalidateQueries({ queryKey: storeKeys.info })
      }
      if (accountId) {
        void queryClient.invalidateQueries({
          queryKey: [...orderKeys.account(accountId), 'list'],
        })
      }
      void queryClient.invalidateQueries({ queryKey: cartKeys.all })
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all })
    },
  })
}

export function usePayOrder() {
  const queryClient = useQueryClient()
  const accountId = useAuthStore((state) => state.session?.account.id)

  return useMutation({
    mutationFn: ({
      orderNo,
      idempotencyKey,
    }: {
      orderNo: string
      idempotencyKey: string
    }) => orderApi.payOrder(orderNo, idempotencyKey),
    onSuccess: async (order) => {
      if (accountId) {
        const detailKey = orderKeys.detail(accountId, order.order_no)
        const balanceKey = walletKeys.balance(accountId)
        await Promise.all([
          queryClient.cancelQueries({ queryKey: detailKey }),
          queryClient.cancelQueries({ queryKey: balanceKey }),
        ])
        queryClient.setQueryData<Order>(detailKey, order)
        void queryClient.invalidateQueries({
          queryKey: [...orderKeys.account(accountId), 'list'],
        })
        void queryClient.invalidateQueries({
          queryKey: walletKeys.account(accountId),
        })
      }
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all })
    },
    onError: (_err, { orderNo }) => {
      if (accountId) {
        void queryClient.invalidateQueries({
          queryKey: orderKeys.detail(accountId, orderNo),
        })
        void queryClient.invalidateQueries({
          queryKey: [...orderKeys.account(accountId), 'list'],
        })
        void queryClient.invalidateQueries({
          queryKey: walletKeys.account(accountId),
        })
      }
    },
  })
}

export function useCancelMyOrder() {
  const queryClient = useQueryClient()
  const accountId = useAuthStore((state) => state.session?.account.id)

  return useMutation({
    mutationFn: ({ orderNo, reason }: { orderNo: string; reason?: string }) =>
      orderApi.cancelMyOrder(orderNo, reason ? { reason } : undefined),
    onSuccess: async (order) => {
      if (accountId) {
        const detailKey = orderKeys.detail(accountId, order.order_no)
        const balanceKey = walletKeys.balance(accountId)
        await Promise.all([
          queryClient.cancelQueries({ queryKey: detailKey }),
          queryClient.cancelQueries({ queryKey: balanceKey }),
        ])
        queryClient.setQueryData<Order>(detailKey, order)
        void queryClient.invalidateQueries({
          queryKey: [...orderKeys.account(accountId), 'list'],
        })
        void queryClient.invalidateQueries({
          queryKey: walletKeys.account(accountId),
        })
      }
      void queryClient.invalidateQueries({ queryKey: cartKeys.all })
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all })
    },
    onError: (_err, { orderNo }) => {
      if (accountId) {
        void queryClient.invalidateQueries({
          queryKey: orderKeys.detail(accountId, orderNo),
        })
        void queryClient.invalidateQueries({
          queryKey: [...orderKeys.account(accountId), 'list'],
        })
        void queryClient.invalidateQueries({
          queryKey: walletKeys.account(accountId),
        })
      }
      void queryClient.invalidateQueries({ queryKey: cartKeys.all })
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all })
    },
  })
}

export function useConfirmMyOrder() {
  const queryClient = useQueryClient()
  const accountId = useAuthStore((state) => state.session?.account.id)

  return useMutation({
    mutationFn: (orderNo: string) => orderApi.confirmMyOrder(orderNo),
    onSuccess: async (order) => {
      if (accountId) {
        const detailKey = orderKeys.detail(accountId, order.order_no)
        await queryClient.cancelQueries({ queryKey: detailKey })
        queryClient.setQueryData<Order>(detailKey, order)
        void queryClient.invalidateQueries({
          queryKey: [...orderKeys.account(accountId), 'list'],
        })
      }
    },
    onError: (_err, orderNo) => {
      if (accountId) {
        void queryClient.invalidateQueries({
          queryKey: orderKeys.detail(accountId, orderNo),
        })
        void queryClient.invalidateQueries({
          queryKey: [...orderKeys.account(accountId), 'list'],
        })
      }
    },
  })
}
