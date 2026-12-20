import { expect, test } from '@playwright/test'
import { E2E_ACCOUNTS, E2E_URLS } from './constants'

test('AI 未登录引导、AI_DISABLED 降级提示与跨端登录隔离', async ({ page }) => {
  // 1. C 端未登录打开 AI 导购
  await page.goto(`${E2E_URLS.web}/`)
  await page.getByRole('button', { name: '打开AI 导购' }).click()
  await expect(page.getByText('登录后体验 AI 导购')).toBeVisible()

  // 2. 通过 AI 引导页登录并验证回跳首页 + AI_DISABLED 提示
  await page.getByRole('link', { name: '立即登录' }).click()
  await expect(page).toHaveURL(`${E2E_URLS.web}/login`)
  await page.getByLabel('用户名').fill(E2E_ACCOUNTS.customer.username)
  await page.getByLabel('密码', { exact: true }).fill(E2E_ACCOUNTS.customer.password)
  await page.getByRole('button', { name: '登录' }).click()
  await expect(page).toHaveURL(`${E2E_URLS.web}/`)

  await page.getByRole('button', { name: '打开AI 导购' }).click()
  await page.getByRole('button', { name: '店铺营业时间和自提点' }).click()
  await expect(page.getByText(/未启用/)).toBeVisible()

  // 3. 验证 C 端账号请求 B 端登录接口被明确拒绝
  await page.goto(`${E2E_URLS.admin}/login`)
  await page.getByLabel('管理员用户名').fill(E2E_ACCOUNTS.customer.username)
  await page.getByLabel('登录密码', { exact: true }).fill(E2E_ACCOUNTS.customer.password)

  const loginResponsePromise = page.waitForResponse(
    (res) =>
      res.url().includes('/api/v1/admin/auth/login') &&
      res.request().method() === 'POST',
  )
  await page.getByRole('button', { name: '登录' }).click()
  const loginRes = await loginResponsePromise
  expect([401, 403]).toContain(loginRes.status())
  await expect(page).toHaveURL(`${E2E_URLS.admin}/login`)
})
