import { createBrowserRouter } from 'react-router'
import { AdminShell } from '@/app/AdminShell'
import { GuestOnly, RequireAuth } from '@/router/guards'

export const router = createBrowserRouter([
  {
    element: <GuestOnly />,
    children: [
      {
        path: '/login',
        lazy: async () => ({
          Component: (await import('@/features/auth/pages/LoginPage')).LoginPage,
        }),
      },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AdminShell />,
        children: [
          {
            path: '/',
            lazy: async () => ({
              Component: (await import('@/pages/WorkspacePage')).WorkspacePage,
            }),
          },
          {
            path: '/products',
            lazy: async () => ({
              Component: (await import('@/features/catalog/pages/ProductsPage'))
                .ProductsPage,
            }),
          },
          {
            path: '/categories',
            lazy: async () => ({
              Component: (
                await import('@/features/catalog/pages/CategoriesPage')
              ).CategoriesPage,
            }),
          },
          {
            path: '/orders',
            lazy: async () => ({
              Component: (await import('@/features/order/pages/OrdersPage'))
                .OrdersPage,
            }),
          },
          {
            path: '/users',
            lazy: async () => ({
              Component: (await import('@/features/account/pages/UsersPage'))
                .UsersPage,
            }),
          },
          {
            path: '/wallet-transactions',
            lazy: async () => ({
              Component: (
                await import('@/features/wallet/pages/WalletTransactionsPage')
              ).WalletTransactionsPage,
            }),
          },
          {
            path: '/store',
            lazy: async () => ({
              Component: (
                await import('@/features/store/pages/StoreSettingsPage')
              ).StoreSettingsPage,
            }),
          },
          {
            path: '/settings',
            lazy: async () => ({
              Component: (await import('@/features/account/pages/SettingsPage'))
                .SettingsPage,
            }),
          },
        ],
      },
    ],
  },
  {
    path: '*',
    lazy: async () => ({
      Component: (await import('@/pages/NotFoundPage')).NotFoundPage,
    }),
  },
])
