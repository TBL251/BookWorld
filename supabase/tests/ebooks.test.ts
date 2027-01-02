import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { ebooks, type Chapter } from '../../src/data/ebooks'
import { tiers } from '../../src/data/membership'
import { canRead, sampleOf } from '../../src/services/reading'
import { newClient, sql } from './helpers'
import { buyTier, guest, signUp, type Client } from './people'

const texts = Object.fromEntries(
  ebooks.map(({ id }) => [id, JSON.parse(readFileSync(`src/data/ebooks/${id}.json`, 'utf8')) as Chapter[]]),
)
const read = async (client: Client, id: string) => (await client.rpc('get_ebook', { p_ebook_id: id })).data

const mayOpen = async (client: Client, id: string) => (await client.rpc('ebook_access', { p_ebook_id: id })).data

const expectOnly = async (client: Client, tier: (typeof tiers)[number]['id']) => {
  for (const ebook of ebooks) {
    const full = canRead(tier, ebook)
    // What the voice of the ebook asks. It must never say anything else than the text does.
    expect(await mayOpen(client, ebook.id), `${tier}: ${ebook.id}`).toBe(full)
    expect(await read(client, ebook.id), `${tier}: ${ebook.id}`).toEqual({
      full,
      chapters: full ? texts[ebook.id] : sampleOf(texts[ebook.id]),
    })
  }
}

test('visitors without a session and guests get the free ebook and samples of the others', async () => {
  await expectOnly(newClient(), 'free')
  await expectOnly((await guest()).client, 'free')
})

test('each tier gets the ebooks it pays for, and an ended one only what is free', async () => {
  const { client, id } = await signUp()
  await expectOnly(client, 'free')
  for (const tier of tiers) {
    if (tier.id !== 'free') expect(await buyTier(client, tier.id)).toBeNull()
    await expectOnly(client, tier.id)
  }
  // Nothing has written the end of the tier down yet.
  sql(`update public.profiles set expires_at = now() - interval '1 second' where id = '${id}'`)
  expect(sql(`select tier from public.profiles where id = '${id}'`)).toBe('platinum')
  await expectOnly(client, 'free')
})

test('nobody reads or changes the texts past the function', async () => {
  const { client } = await signUp()
  for (const someone of [newClient(), client]) {
    expect((await someone.from('ebook_texts').select('*')).error?.code).toBe('42501')
    expect((await someone.from('ebook_texts').update({ required_tier: 'free' }).eq('ebook_id', 'truyen-kieu')).error?.code).toBe('42501')
  }
  expect(await read(client, 'khong-co')).toBeNull()
  expect(await mayOpen(client, 'khong-co')).toBeNull()
})
