// The whole shop on this machine, for a presentation without internet. Usage: npm run demo:local
// Starts over each time: fresh database, invented people and orders, site at http://localhost:4173.
// Run it once with internet first, so the Docker images and fonts are here.
import { execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

process.chdir(join(import.meta.dirname, '../..'))
const site = 'http://localhost:4173'
if (await fetch(site).then(() => true, () => false)) throw new Error(`Something already runs at ${site}. Stop it first.`)

await import('./start.mjs')
const { env, newClient, readCode, sql } = await import('../tests/helpers.ts')

// The rows that start.mjs adds for the tests of the migrations.
sql('delete from public.orders; delete from auth.users; update public.books set sold = 0')

// Made anew each time and only for this machine, so no password is written in the repository.
const password = randomBytes(6).toString('hex')
const check = ({ data, error }) => {
  if (error) throw new Error(error.message)
  return data
}
async function signUp(name, email) {
  const client = newClient()
  check(await client.auth.signUp({ email, password, options: { data: { full_name: name } } }))
  const { user } = check(await client.auth.verifyOtp({ email, token: await readCode(email), type: 'signup' }))
  return { client, id: user.id }
}
const admin = await signUp('Quản Trị Mẫu', 'admin@bookworld.test')
const customer = await signUp('Nguyễn Minh An', 'khach@bookworld.test')
const reader = await signUp('Trần Thu Hà', 'docgia@bookworld.test')
sql(`insert into public.admin_users (user_id) values ('${admin.id}')`)
const token = sql('select private.new_mailer_token()')
const { quotes } = check(await customer.client.rpc('get_my_shop')).account
check(await customer.client.rpc('buy_tier', { p_tier: 'gold', p_payment_id: 'GT-7A31C0DE', p_expected_price: quotes.gold.price }))
sql(`update public.profiles set points = 1200, phone = '0900 000 001', address = '12 Phố Minh Họa', ward = 'Hoàn Kiếm', province_id = 'ha-noi' where id = '${customer.id}'`)

const prices = Object.fromEntries(sql('select id, price from public.books').split('\n').map((line) => line.trim().split('|')))
/** Orders from Hà Nội. What the tier gives is read from the database, which would refuse a total worked out otherwise. */
async function order(person, name, items, payment = 'cod') {
  const subtotal = items.reduce((sum, [id, quantity]) => sum + prices[id] * quantity, 0)
  const [percent, freeFrom, fee] = sql(`select concat_ws(' ', t.percent, z.free_from * t.free_ship_share / 100, z.fee)
    from public.profiles p, private.tier_info(p.tier) t, public.shipping_zones z where p.id = '${person.id}' and z.id = 'ha-noi'`).split(' ').map(Number)
  const goods = subtotal - Math.floor((subtotal * percent) / 100)
  const { id } = check(
    await person.client.rpc('place_order', {
      p_id: `BW-${randomBytes(4).toString('hex').toUpperCase()}`,
      p_items: items.map(([bookId, quantity]) => ({ bookId, quantity })),
      p_code: '',
      p_use_points: false,
      p_expected_total: goods + (goods < freeFrom ? fee : 0),
      p_recipient: { name, phone: '0900 000 001', address: '12 Phố Minh Họa', ward: 'Hoàn Kiếm', note: '' },
      p_payment_method: payment,
      p_province_id: 'ha-noi',
    }),
  )
  if (payment === 'qr') check(await person.client.rpc('confirm_qr_demo', { p_order_id: id }))
  return id
}
const steps = ['pending', 'confirmed', 'shipping', 'delivered']
async function moveTo(id, status) {
  for (let i = 0; steps[i] !== status; i++) {
    check(await admin.client.rpc('admin_set_order_status', { p_order_id: id, p_from: steps[i], p_to: steps[i + 1], p_note: '' }))
  }
}
/** Spreads the finished orders over the chart of the last seven days. */
const daysAgo = (id, days) =>
  sql(`update public.orders set created_at = created_at - interval '${days} days', paid_at = paid_at - interval '${days} days' where id = '${id}';
    update public.order_events set created_at = created_at - interval '${days} days' where order_id = '${id}'`)

const an = [customer, 'Nguyễn Minh An']
const ha = [reader, 'Trần Thu Hà']
const finished = [
  [...an, [['truyen-kieu', 1], ['so-do', 1]]],
  [...ha, [['chi-pheo', 2]]],
  [...ha, [['so-do', 1], ['gio-dau-mua', 1]], 'qr'],
  [...an, [['kinh-te-hoc-o-cho', 1]], 'qr'],
  [...ha, [['truyen-kieu', 1]]],
]
for (const [index, request] of finished.entries()) {
  const id = await order(...request)
  await moveTo(id, 'delivered')
  daysAgo(id, 6 - index)
}
await moveTo(await order(...an, [['viet-nam-phong-tuc', 1]]), 'confirmed')
const travelling = await order(...an, [['ha-noi-bam-sau-pho-phuong', 1]], 'qr')
await moveTo(travelling, 'shipping')
check(await admin.client.rpc('admin_add_tracking', { p_order_id: travelling, p_step: 'arrived', p_note: '' }))
await order(...ha, [['mot-viec-moi-sang', 1]])
check(await customer.client.rpc('cancel_my_order', { p_order_id: await order(...an, [['giong-to', 1]]) }))

check(await customer.client.rpc('save_review', { p_book_id: 'so-do', p_name: 'An', p_rating: 5, p_body: 'Đọc trên xe buýt mà phải nhịn cười.' }))
check(await reader.client.rpc('save_review', { p_book_id: 'chi-pheo', p_name: 'Hà', p_rating: 4, p_body: 'Ngắn, nhưng nhớ rất lâu.' }))
check(await reader.client.rpc('save_club_post', { p_club: 'van-hoc-viet', p_name: 'Hà', p_title: 'Đoạn mở đầu Lão Hạc', p_body: 'Mồi rơm, đóm, ấm chè. Chưa có chuyện gì mà đã thấy thương ông lão.' }))

// One book almost gone, and a sale that lasts until tomorrow. The vouchers come with the migrations.
sql(`update public.books set stock = sold + 2 where id = 'luc-van-tien';
  update public.email_outbox set sent_at = now() where sent_at is null`)
const deal = (bookId, slots) => ({ bookId, price: Math.round((prices[bookId] * 0.7) / 100) * 100, slots, perUserLimit: 2 })
check(
  await admin.client.rpc('admin_save_flash_sale', {
    p_sale: {
      id: null,
      title: 'Giờ vàng',
      startsAt: null,
      endsAt: new Date(Date.now() + 24 * 3_600_000).toISOString(),
      items: [deal('tien-di-dau-het', 8), deal('noi-it-hon', 6), deal('quan-nho-co-lai', 4)],
    },
  }),
)
console.log('Demo data ready.')

const run = (...args) => execFileSync(process.execPath, args, { stdio: ['ignore', 'ignore', 'inherit'] })
const vite = 'node_modules/vite/bin/vite.js'
run(vite, 'build', '--mode', 'supabase', '--outDir', 'dist-supabase')

// The fonts normally come from Google. Keep a copy next to the site, saved the first time.
const cache = 'node_modules/.cache/bookworld-fonts/'
mkdirSync(cache, { recursive: true })
mkdirSync('dist-supabase/fonts', { recursive: true })
let html = readFileSync('dist-supabase/index.html', 'utf8')
const keep = async (name, url) => {
  if (!existsSync(cache + name)) {
    // Google sends the small woff2 files only to a current browser.
    const answer = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36' } })
    if (!answer.ok) throw new Error(`Font not saved: ${answer.status}`)
    writeFileSync(cache + name, Buffer.from(await answer.arrayBuffer()))
  }
  return readFileSync(cache + name)
}
const safeName = (url) => url.replace(/^https:\/\//, '').replace(/[^\w.-]+/g, '_').slice(-120)
try {
  for (const [, link] of [...html.matchAll(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/g)]) {
    const url = link.replaceAll('&amp;', '&')
    let css = (await keep(`${safeName(url)}.css`, url)).toString()
    for (const [, font] of [...css.matchAll(/url\((https:[^)]+)\)/g)]) {
      const name = `${safeName(font)}.woff2`
      writeFileSync(`dist-supabase/fonts/${name}`, await keep(name, font))
      css = css.replace(font, `/fonts/${name}`)
    }
    writeFileSync(`dist-supabase/fonts/${safeName(url)}.css`, css)
    html = html.replace(link, `/fonts/${safeName(url)}.css`)
  }
  writeFileSync('dist-supabase/index.html', html.replace(/<link rel="preconnect"[^>]*>/g, ''))
} catch (error) {
  console.warn(`Fonts are not saved yet (${error.message}). The site will use similar ones; run this once with internet.`)
}

const mailer = spawn(process.execPath, ['mailer/index.mjs'], {
  stdio: 'ignore',
  env: {
    ...process.env,
    SUPABASE_URL: env.VITE_SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: env.VITE_SUPABASE_PUBLISHABLE_KEY,
    MAILER_TOKEN: token,
    SITE_URL: site,
    SMTP_HOST: 'localhost',
    SMTP_PORT: '14325',
    MAIL_FROM: 'BookWorld <shop@example.com>',
  },
})
// The recordings that scripts/generate-audio.py made on this machine. Without them the browser reads aloud.
const recordings = 'deploy/media-data'
const media = existsSync(recordings) ? spawn(process.execPath, ['supabase/dev/media.mjs', recordings], { stdio: 'ignore' }) : null
const preview = spawn(process.execPath, [vite, 'preview', '--outDir', 'dist-supabase', '--strictPort'], { stdio: 'inherit' })
const stop = () => {
  mailer.kill()
  media?.kill()
  preview.kill()
}
preview.on('exit', () => {
  media?.kill()
  process.exit(mailer.kill() ? 0 : 1)
})
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
console.log(`
Website:           ${site}
Mã OTP và email:   http://localhost:14324
Khách, gói Gold:   khach@bookworld.test
Quản trị:          admin@bookworld.test
Mật khẩu lần này:  ${password}
Đang có:           flash sale "Giờ vàng" tới giờ này ngày mai; voucher GOLD40 của gói Gold
Dừng: Ctrl+C. Xóa dữ liệu: docker compose -f supabase/dev/docker-compose.yml down -v
`)
