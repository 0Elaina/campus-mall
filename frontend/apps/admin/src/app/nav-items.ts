import { LayoutDashboard, Settings } from 'lucide-react'

export const adminNavItems = [
  { to: '/', label: '工作台', icon: LayoutDashboard, end: true },
  { to: '/settings', label: '个人设置', icon: Settings, end: false },
] as const
