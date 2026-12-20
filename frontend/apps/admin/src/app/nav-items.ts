import {
  ClipboardList,
  LayoutDashboard,
  Package,
  ReceiptText,
  Settings,
  Store,
  Tags,
  Users,
} from 'lucide-react'

export const adminNavItems = [
  { to: '/', label: '工作台', icon: LayoutDashboard, end: true },
  { to: '/orders', label: '订单管理', icon: ClipboardList, end: false },
  { to: '/products', label: '商品管理', icon: Package, end: false },
  { to: '/categories', label: '分类管理', icon: Tags, end: false },
  { to: '/users', label: '用户管理', icon: Users, end: false },
  { to: '/wallet-transactions', label: '账务流水', icon: ReceiptText, end: false },
  { to: '/store', label: '店铺设置', icon: Store, end: false },
  { to: '/settings', label: '个人设置', icon: Settings, end: false },
] as const
