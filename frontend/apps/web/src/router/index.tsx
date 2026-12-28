import { createBrowserRouter } from 'react-router'
import { CustomerShell } from '@/app/CustomerShell'
import { GuestOnly, RequireAuth } from '@/router/guards'

export const router = createBrowserRouter([
  {
    path: '/auth/oauth/callback',
    lazy: async () => ({
      Component: (await import('@/features/auth/pages/OAuthCallbackPage'))
        .OAuthCallbackPage,
    }),
  },
  {
    element: <GuestOnly />,
    children: [
      {
        path: '/login',
        lazy: async () => ({
          Component: (await import('@/features/auth/pages/LoginPage')).LoginPage,
        }),
      },
      {
        path: '/register',
        lazy: async () => ({
          Component: (await import('@/features/auth/pages/RegisterPage'))
            .RegisterPage,
        }),
      },
    ],
  },
  {
    element: <CustomerShell />,
    children: [
      {
        path: '/',
        lazy: async () => ({
          Component: (await import('@/pages/HomePage')).HomePage,
        }),
      },
      {
        path: '/products/:id',
        lazy: async () => ({
          Component: (await import('@/features/catalog/pages/ProductDetailPage'))
            .ProductDetailPage,
        }),
      },
      {
        element: <RequireAuth />,
        children: [
          {
            path: '/cart',
            lazy: async () => ({
              Component: (await import('@/features/cart/pages/CartPage'))
                .CartPage,
            }),
          },
          {
            path: '/checkout',
            lazy: async () => ({
              Component: (await import('@/features/order/pages/CheckoutPage'))
                .CheckoutPage,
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
            path: '/orders/:orderNo',
            lazy: async () => ({
              Component: (
                await import('@/features/order/pages/OrderDetailPage')
              ).OrderDetailPage,
            }),
          },
          {
            path: '/wallet',
            lazy: async () => ({
              Component: (await import('@/features/wallet/pages/WalletPage'))
                .WalletPage,
            }),
          },
          {
            path: '/addresses',
            lazy: async () => ({
              Component: (
                await import('@/features/address/pages/AddressesPage')
              ).AddressesPage,
            }),
          },
          {
            path: '/profile',
            lazy: async () => ({
              Component: (await import('@/features/account/pages/ProfilePage'))
                .ProfilePage,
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
