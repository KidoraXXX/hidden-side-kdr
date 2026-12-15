import { ipHash, json, readId } from '../_lib/stats.js'

const VIEW_DEDUP_TTL = 86400 // 同一 IP 同一篇文章 1 天内只计一次

export async function onRequestGet({ request, env }) {
  const id = readId(new URL(request.url))
  if (!id) return json({ error: 'invalid id' }, 400)

  const kv = env.BLOG_KV
  if (!kv) return json({ error: 'KV not bound' }, 503)

  const views = Number((await kv.get(`views:${id}`)) || 0)
  return json({ views })
}

export async function onRequestPost({ request, env }) {
  const id = readId(new URL(request.url))
  if (!id) return json({ error: 'invalid id' }, 400)

  const kv = env.BLOG_KV
  if (!kv) return json({ error: 'KV not bound' }, 503)

  const countKey = `views:${id}`
  const seenKey = `viewed:${await ipHash(request)}:${id}`

  let views = Number((await kv.get(countKey)) || 0)
  if (!(await kv.get(seenKey))) {
    views += 1
    await kv.put(countKey, String(views))
    await kv.put(seenKey, '1', { expirationTtl: VIEW_DEDUP_TTL })
  }

  return json({ views })
}
