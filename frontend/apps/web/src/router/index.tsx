import { createBrowserRouter } from 'react-router'
import { CustomerShell } from '@/app/CustomerShell'
import { ProfilePage } from '@/features/account/pages/ProfilePage'
import { AddressesPage } from '@/features/address/pages/AddressesPage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { RegisterPage } from '@/features/auth/pages/RegisterPage'
import { CartPage } from '@/features/cart/pages/CartPage'
import { ProductDetailPage } from '@/features/catalog/pages/ProductDetailPage'
import { CheckoutPage } from '@/features/order/pages/CheckoutPage'
import { OrderDetailPage } from '@/features/order/pages/OrderDetailPage'
import { OrdersPage } from '@/features/order/pages/OrdersPage'
import { WalletPage } from '@/features/wallet/pages/WalletPage'
import { HomePage } from '@/pages/HomePage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { GuestOnly, RequireAuth } from '@/router/guards'

export const router = createBrowserRouter([
  {
    element: <GuestOnly />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
    ],
  },
  {
    element: <CustomerShell />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/products/:id', element: <ProductDetailPage /> },
      {
        element: <RequireAuth />,
        children: [
          { path: '/cart', element: <CartPage /> },
          { path: '/checkout', element: <CheckoutPage /> },
          { path: '/orders', element: <OrdersPage /> },
          { path: '/orders/:orderNo', element: <OrderDetailPage /> },
          { path: '/wallet', element: <WalletPage /> },
          { path: '/addresses', element: <AddressesPage /> },
          { path: '/profile', element: <ProfilePage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])
