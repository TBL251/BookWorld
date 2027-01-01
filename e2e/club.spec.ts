import { expect, test, type Page } from '@playwright/test'

// A Monday evening in Hà Nội: the first club meets on Saturday 2/1/2027.
test.beforeEach(({ page }) => page.clock.setFixedTime(new Date('2026-12-28T13:00:00Z')))

const choose = async (page: Page, name: string) => {
  await page.goto('/account')
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Chào ${name}`)
}
const write = async (page: Page, title: string, text: string) => {
  await page.getByLabel('Tiêu đề').fill(title)
  await page.getByLabel('Nội dung').fill(text)
  await page.getByRole('button', { name: 'Lưu bài viết' }).click()
}

test('a guest reads the samples and is asked to choose an account', async ({ page }) => {
  await page.goto('/club')
  await expect(page.getByRole('article')).toHaveCount(2)
  await expect(page.getByText('chỉ lưu trên trình duyệt này')).toBeVisible()
  await expect(page.getByRole('button', { name: /Bình luận|Đăng ký/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Chậm lại mười trang' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Chậm lại mười trang' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { level: 2, name: 'Chậm lại mười trang' })).toBeVisible()
  await page.getByRole('link', { name: 'Chọn tài khoản demo' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chọn tài khoản demo')
})

test('posts and comments survive a reload, stay in their club, and can be deleted', async ({ page }) => {
  // The free tier: every tier may write.
  await choose(page, 'Linh')
  await page.goto('/club')
  await write(page, '  ', 'Có nội dung')
  await expect(page.getByLabel('Tiêu đề')).toBeFocused()
  await expect(page.getByText('Nhập tiêu đề.')).toBeVisible()
  await write(page, 'Đọc lại <b>Tắt đèn</b>', 'Dòng một\nDòng hai')
  await expect(page.getByText('Đã lưu bài viết')).toBeVisible()
  await expect(page.getByLabel('Nội dung')).toHaveValue('')

  const own = page.getByRole('article', { name: 'Đọc lại <b>Tắt đèn</b>' })
  await own.getByRole('button', { name: /^Bình luận/ }).click()
  await own.getByRole('button', { name: 'Lưu bình luận' }).click()
  await expect(own.getByText('Nhập bình luận.')).toBeVisible()
  await own.getByLabel('Bình luận của bạn').fill('Tự nhắc: đọc tiếp chương 5')
  await own.getByRole('button', { name: 'Lưu bình luận' }).click()
  const sample = page.getByRole('article', { name: /Bát cháo hành/ })
  await sample.getByRole('button', { name: /^Bình luận/ }).click()
  await sample.getByLabel('Bình luận của bạn').fill('Đồng ý')
  await sample.getByRole('button', { name: 'Lưu bình luận' }).click()

  await page.reload()
  await expect(page.getByRole('article').first()).toContainText('Tự nhắc: đọc tiếp chương 5')
  await expect(sample).toContainText('Đồng ý')
  await page.getByRole('button', { name: 'Chuyện tiền, chuyện việc' }).click()
  await expect(own).toHaveCount(0)
  await page.goBack()
  await page.waitForURL('**/account')
  await page.goto('/club')

  await sample.getByRole('button', { name: 'Xóa bình luận: Đồng ý' }).click()
  await expect(sample).not.toContainText('Đồng ý')
  await own.getByRole('button', { name: /^Xóa bài/ }).click()
  await page.getByRole('button', { name: 'Giữ lại' }).click()
  await expect(own).toBeVisible()
  await own.getByRole('button', { name: /^Xóa bài/ }).click()
  await page.getByRole('button', { name: 'Xóa bài viết' }).click()
  await expect(own).toHaveCount(0)
})

test('a new post comes into view', async ({ page }) => {
  await choose(page, 'Linh')
  await page.setViewportSize({ width: 390, height: 700 })
  await page.goto('/club')
  await write(page, 'Bài thứ nhất', 'Một')
  const post = (title: string) => page.getByRole('article', { name: title })
  await expect(post('Bài thứ nhất')).toBeFocused()
  await expect(post('Bài thứ nhất').getByRole('heading')).toBeInViewport()
  await write(page, 'Bài thứ hai', 'Hai')
  await expect(post('Bài thứ hai')).toBeFocused()
  await expect(post('Bài thứ hai').getByRole('heading')).toBeInViewport()
  // Not under the bar at the top.
  const bar = (await page.getByRole('banner').boundingBox())!
  expect((await post('Bài thứ hai').getByRole('heading').boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height)
})

test('a sign-up is for one meeting and belongs to one account', async ({ page }) => {
  await choose(page, 'Minh')
  await page.goto('/club')
  await expect(page.getByText('Thứ Bảy 2 tháng 1, 2027, lúc 20:00')).toBeVisible()
  await page.getByRole('button', { name: 'Đăng ký tham gia' }).click()
  await page.reload()
  await expect(page.getByText('Bạn đã đăng ký buổi này.')).toBeVisible()

  await choose(page, 'An')
  await page.goto('/club')
  await expect(page.getByRole('button', { name: 'Đăng ký tham gia' })).toBeVisible()

  await choose(page, 'Minh')
  await page.goto('/club')
  await page.getByRole('button', { name: 'Hủy đăng ký' }).click()
  await page.getByRole('button', { name: 'Đăng ký tham gia' }).click()
  await page.clock.setFixedTime(new Date('2027-01-04T13:00:00Z'))
  await page.reload()
  await expect(page.getByText('Thứ Bảy 9 tháng 1, 2027, lúc 20:00')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Đăng ký tham gia' })).toBeVisible()
})

test('a full browser storage keeps the text in the form', async ({ page }) => {
  await choose(page, 'Minh')
  await page.goto('/club')
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error('full')
    }
  })
  await write(page, 'Bài dài', 'Không được mất')
  await expect(page.getByText('thay đổi trong câu lạc bộ chưa được ghi')).toBeVisible()
  await expect(page.getByLabel('Nội dung')).toHaveValue('Không được mất')
})
