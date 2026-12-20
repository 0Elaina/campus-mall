import { expect, test } from '@playwright/test'
import { E2E_ACCOUNTS, E2E_URLS } from './constants'

async function loginCustomer(page: import('@playwright/test').Page) {
  await page.goto(`${E2E_URLS.web}/login`)
  await page.getByLabel('用户名').fill(E2E_ACCOUNTS.customer.username)
  await page.getByLabel('密码', { exact: true }).fill(E2E_ACCOUNTS.customer.password)
  await page.getByRole('button', { name: '登录' }).click()
  await expect(page).toHaveURL(`${E2E_URLS.web}/`)
}

test('C 端交易闭环：加购 -> 自提下单 -> 代币支付 -> 确认已自提', async ({ page }) => {
  await loginCustomer(page)

  const firstProductCard = page.locator('a[href^="/products/"]').first()
  await expect(firstProductCard).toBeVisible()
  await firstProductCard.click()
  await expect(page).toHaveURL(/\/products\/\d+/)

  const addCartBtn = page.getByRole('button', { name: '加入购物车' })
  await expect(addCartBtn).toBeEnabled()
  await addCartBtn.click()
  await expect(page.getByText(/已加入购物车/)).toBeVisible()

  await page.getByRole('link', { name: /购物车/ }).click()
  await expect(page).toHaveURL(`${E2E_URLS.web}/cart`)

  await page.getByRole('link', { name: /去结算/ }).click()
  await expect(page).toHaveURL(`${E2E_URLS.web}/checkout`)

  await page.getByText('到店自提', { exact: true }).click()
  await page.getByLabel('联系电话').fill('13800138000')
  await page.getByRole('button', { name: '提交订单' }).click()
  await expect(page).toHaveURL(/\/orders\/[A-Za-z0-9-]+/)

  await page.getByRole('button', { name: '立即支付' }).click()
  await expect(page.getByRole('button', { name: '确认已自提' })).toBeVisible()

  await page.getByRole('button', { name: '确认已自提' }).click()
  const dialog = page.getByRole('alertdialog')
  await dialog.getByRole('button', { name: '确认完成' }).click()

  await expect(page.getByText('已完成').first()).toBeVisible()
})

test('C 端钱包模拟充值与收货地址新增', async ({ page }) => {
  await loginCustomer(page)

  await page.goto(`${E2E_URLS.web}/wallet`)
  await page.getByRole('button', { name: /充值/ }).first().click()
  await page.getByLabel('充值金额（元 / 代币）').fill('10')
  await page.getByRole('button', { name: '确认充值' }).click()
  await expect(page.getByText(/充值成功/)).toBeVisible()

  await page.goto(`${E2E_URLS.web}/addresses`)
  await page.getByRole('button', { name: /新增地址/ }).first().click()
  await page.getByLabel('收货人').fill('测试同学')
  await page.getByLabel('手机号').fill('13800138000')
  await page.getByLabel('宿舍楼栋 / 区域').fill('9号楼')
  await page.getByLabel('宿舍门牌号').fill('302')
  await page.getByRole('button', { name: '确认添加' }).click()
  await expect(page.getByText('测试同学')).toBeVisible()
})
