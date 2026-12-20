import { createBrowserRouter } from 'react-router'
import { AdminShell } from '@/app/AdminShell'
import { SettingsPage } from '@/features/account/pages/SettingsPage'
import { UsersPage } from '@/features/account/pages/UsersPage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { CategoriesPage } from '@/features/catalog/pages/CategoriesPage'
import { ProductsPage } from '@/features/catalog/pages/ProductsPage'
import { OrdersPage } from '@/features/order/pages/OrdersPage'
import { StoreSettingsPage } from '@/features/store/pages/StoreSettingsPage'
import { WalletTransactionsPage } from '@/features/wallet/pages/WalletTransactionsPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { WorkspacePage } from '@/pages/WorkspacePage'
import { GuestOnly, RequireAuth } from '@/router/guards'

export const router = createBrowserRouter([
  {
    element: <GuestOnly />,
    children: [{ path: '/login', element: <LoginPage /> }],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AdminShell />,
        children: [
          { path: '/', element: <WorkspacePage /> },
          { path: '/products', element: <ProductsPage /> },
          { path: '/categories', element: <CategoriesPage /> },
          { path: '/orders', element: <OrdersPage /> },
          { path: '/users', element: <UsersPage /> },
          { path: '/wallet-transactions', element: <WalletTransactionsPage /> },
          { path: '/store', element: <StoreSettingsPage /> },
          { path: '/settings', element: <SettingsPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])
