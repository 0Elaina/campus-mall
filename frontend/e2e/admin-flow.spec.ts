import { expect, test } from '@playwright/test'
import { E2E_ACCOUNTS, E2E_URLS } from './constants'

test('B 端经营看板、低库存筛选与店铺营业时间 TimePicker 保存回读', async ({ page }) => {
  await page.goto(`${E2E_URLS.admin}/login`)
  await page.getByLabel('用户名').fill(E2E_ACCOUNTS.admin.username)
  await page.getByLabel('密码', { exact: true }).fill(E2E_ACCOUNTS.admin.password)
  await page.getByRole('button', { name: '登录' }).click()

  await expect(page).toHaveURL(`${E2E_URLS.admin}/`)
  await expect(page.getByText('累计模拟充值')).toBeVisible()

  // 从侧边栏进入店铺设置并测试双列 TimePicker
  await page.getByRole('link', { name: '店铺设置' }).click()
  await expect(page).toHaveURL(`${E2E_URLS.admin}/store`)

  const startPicker = page.getByRole('button', { name: '开始营业时间' })
  await expect(startPicker).toBeVisible()
  await startPicker.click()

  const popover = page.locator('[data-slot="popover-content"]')
  await popover.getByRole('button', { name: '09', exact: true }).first().click()
  await popover.getByRole('button', { name: '15', exact: true }).last().click()
  await popover.getByRole('button', { name: '确定' }).click()

  await expect(startPicker).toContainText('09:15')
  await page.getByRole('button', { name: '保存设置' }).click()
  await expect(page.getByText(/店铺设置已保存|已更新/)).toBeVisible()

  await page.reload()
  await expect(page.getByRole('button', { name: '开始营业时间' })).toContainText('09:15')

  // 进入商品列表验证 URL max_stock 筛选联动
  await page.goto(`${E2E_URLS.admin}/products?max_stock=10`)
  await expect(page).toHaveURL(/max_stock=10/)
  await page.getByRole('button', { name: '全部' }).first().click()
  await expect(page).not.toHaveURL(/max_stock=/)
})
