import { LayoutDashboard, Package, Settings, Tags } from 'lucide-react'

export const adminNavItems = [
  { to: '/', label: '工作台', icon: LayoutDashboard, end: true },
  { to: '/products', label: '商品管理', icon: Package, end: false },
  { to: '/categories', label: '分类管理', icon: Tags, end: false },
  { to: '/settings', label: '个人设置', icon: Settings, end: false },
] as const
