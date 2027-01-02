import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { pipeline } from 'node:stream/promises'
import sharp from 'sharp'
import { diskFiles } from './files.mjs'

// No path is ever put together from anything else than what these let through.
const MANIFEST = /^\/api\/audio\/([a-z0-9-]{1,60})\/manifest$/
const SOUND = /^\/api\/audio\/([a-z0-9-]{1,60})\/([a-z0-9-]{1,60})\/(c(\d+)-b(\d+)-\d+-[0-9a-f]{8}\.mp3)$/
const COVER = /^\/api\/media\/covers\/([0-9a-f]{16}\.webp)$/

/** Blocks of the first chapter that anyone may hear, as in src/services/reading.ts and get_ebook(). */
const SAMPLE_BLOCKS = 12
const FOREVER = 'public, max-age=31536000, immutable'
/** Said with everything that is not for everyone, errors too: Cloudflare keeps files that end in .mp3 by itself. */
const NEVER = 'private, no-store'
const REMEMBER = 60_000
const MOST_REMEMBERED = 1000
const LARGEST_UPLOAD = 5 * 1024 * 1024

// Whatever a file calls itself, only these three are ever decoded. SVG, for one, can hold scripts.
sharp.block({ operation: ['VipsForeignLoad'] })
sharp.unblock({ operation: ['VipsForeignLoadJpeg', 'VipsForeignLoadPng', 'VipsForeignLoadWebp'] })

class Refusal extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

/** Gives out recordings and covers, and takes covers in. `settings` has the names used in deploy/media.env. */
export function createMedia(settings) {
  const { MEDIA_DIR, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = settings
  for (const name of ['MEDIA_DIR', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY']) {
    if (!settings[name]) throw new Error(`Set ${name} in media.env`)
  }
  const files = diskFiles(MEDIA_DIR)

  /** Asks the database as the caller. There is no key here that could do more than the caller can. Null when it knows no such session. */
  async function ask(name, body, token) {
    let response
    try {
      response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
        method: 'POST',
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5_000),
      })
    } catch {
      throw new Refusal(503, 'Chưa hỏi được quyền. Thử lại sau ít phút.')
    }
    // 400 is how a function of the shop says no; the others are about the session.
    if ([400, 401, 403].includes(response.status)) return null
    if (!response.ok) throw new Refusal(503, 'Chưa hỏi được quyền. Thử lại sau ít phút.')
    return response.json()
  }

  /** When an answer stops being good, by who asked for what. Never the token itself. */
  const remembered = new Map()
  /** Someone who may not is asked about again each time, because they may be paying right now. */
  async function mayHear(ebook, token) {
    const key = createHash('sha256').update(`${ebook} ${token}`).digest('base64')
    if (remembered.get(key) > Date.now()) return true
    remembered.delete(key)
    if ((await ask('ebook_access', { p_ebook_id: ebook }, token)) !== true) return false
    if (remembered.size >= MOST_REMEMBERED) remembered.delete(remembered.keys().next().value)
    remembered.set(key, Date.now() + REMEMBER)
    return true
  }

  async function give(request, response, path, type, cache) {
    const size = await files.size(path)
    if (size === null) throw new Refusal(404, 'Không có file này.')
    const headers = { 'Content-Type': type, 'Cache-Control': cache, 'Accept-Ranges': 'bytes' }
    const asked = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? '')
    if (!asked || (!asked[1] && !asked[2])) {
      response.writeHead(200, { ...headers, 'Content-Length': size })
      return pipeline(files.read(path), response)
    }
    // "-10" means the last ten bytes.
    const start = asked[1] ? Number(asked[1]) : Math.max(0, size - Number(asked[2]))
    const end = asked[1] && asked[2] ? Math.min(Number(asked[2]), size - 1) : size - 1
    if (start > end) {
      response.writeHead(416, { 'Content-Range': `bytes */${size}`, 'Cache-Control': NEVER }).end()
      return
    }
    response.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 })
    return pipeline(files.read(path, { start, end }), response)
  }

  async function takeCover(request, response, token) {
    const shop = token && (await ask('get_my_shop', {}, token))
    if (!shop?.isAdmin) throw new Refusal(403, 'Chỉ quản trị tải được ảnh bìa. Đăng nhập lại bằng mã OTP hoặc Google.')
    const pieces = []
    let size = 0
    // Not ended together with the loop, or the answer could not be sent any more.
    for await (const piece of request.iterator({ destroyOnReturn: false })) {
      size += piece.length
      if (size > LARGEST_UPLOAD) throw new Refusal(413, 'Ảnh lớn hơn 5 MB.')
      pieces.push(piece)
    }
    let cover
    try {
      cover = await sharp(Buffer.concat(pieces), { limitInputPixels: 40_000_000 }).rotate().resize(600, 900, { fit: 'cover' }).webp({ quality: 82 }).toBuffer()
    } catch {
      throw new Refusal(415, 'File này không phải ảnh PNG, JPEG hoặc WebP, hoặc ảnh quá lớn.')
    }
    const name = `${createHash('sha256').update(cover).digest('hex').slice(0, 16)}.webp`
    await files.write(`covers/${name}`, cover)
    answer(response, 201, { path: `/api/media/covers/${name}` })
  }

  const answer = (response, status, body) =>
    response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': NEVER }).end(JSON.stringify(body))

  async function handle(request, response) {
    const [path] = request.url.split('?')
    const token = /^Bearer (\S+)$/.exec(request.headers.authorization ?? '')?.[1] ?? ''
    if (request.method === 'POST' && path === '/api/media/covers') return takeCover(request, response, token)
    if (request.method !== 'GET') throw new Refusal(405, 'Không dùng được cách gọi này.')
    if (path === '/healthz') return answer(response, 200, {})

    const manifest = MANIFEST.exec(path)
    if (manifest) return give(request, response, `audio/${manifest[1]}/manifest.json`, 'application/json', 'no-cache')
    const cover = COVER.exec(path)
    if (cover) return give(request, response, `covers/${cover[1]}`, 'image/webp', FOREVER)
    const sound = SOUND.exec(path)
    if (!sound) throw new Refusal(404, 'Không có địa chỉ này.')

    const [, ebook, voice, file, chapter, block] = sound
    const open = (Number(chapter) === 0 && Number(block) < SAMPLE_BLOCKS) || (await mayHear(ebook, ''))
    if (!open && !(token && (await mayHear(ebook, token)))) throw new Refusal(403, 'Phiên đăng nhập hoặc gói thành viên đã hết hạn.')
    return give(request, response, `audio/${ebook}/${voice}/${file}`, 'audio/mpeg', open ? FOREVER : NEVER)
  }

  return createServer((request, response) => {
    handle(request, response).catch((error) => {
      // Whoever asked has gone, or the file broke off halfway: nothing can be said any more.
      if (response.headersSent) return response.destroy()
      // The rest of an upload is thrown away. Nginx lets no more than 5 MB through.
      request.resume()
      if (!(error instanceof Refusal)) console.error(`${new Date().toISOString()} ${error.code ?? error.name}: ${error.message}`)
      answer(response, error.status ?? 500, { error: error instanceof Refusal ? error.message : 'Dịch vụ gặp lỗi. Thử lại sau ít phút.' })
    })
  })
}
