import { ipHash, json, normalizeId, readId } from '../_lib/stats.js'

/**
 * 匿名点赞。
 *
 * 静态站没有登录体系，这里用「IP 哈希标记 + 总数」实现：
 * - 同一 IP 对同一篇文章只能赞一次，标记永久保留，取消时删除
 * - 标题里说的「重新接入」不依赖原 Spring Boot 的 ArticleLike 表
 */
export async function onRequestGet({ request, env }) {
  const id = readId(new URL(request.url))
  if (!id) return json({ error: 'invalid id' }, 400)

  const kv = env.BLOG_KV
  if (!kv) return json({ error: 'KV not bound' }, 503)

  const hash = await ipHash(request)
  const likes = Number((await kv.get(`likes:${id}`)) || 0)
  const liked = Boolean(await kv.get(`liked:${hash}:${id}`))

  return json({ likes, liked })
}

export async function onRequestPost({ request, env }) {
  let body = {}
  try {
    body = await request.json()
  } catch {
    body = {}
  }

  // 兼容 query ?id= 和 JSON body 两种写法，前端用的是 body
  const id = normalizeId(body.id) || readId(new URL(request.url))
  if (!id) return json({ error: 'invalid id' }, 400)

  const kv = env.BLOG_KV
  if (!kv) return json({ error: 'KV not bound' }, 503)

  const like = Boolean(body.like)
  const hash = await ipHash(request)
  const countKey = `likes:${id}`
  const markerKey = `liked:${hash}:${id}`

  let likes = Number((await kv.get(countKey)) || 0)
  const currentlyLiked = Boolean(await kv.get(markerKey))

  if (like && !currentlyLiked) {
    likes += 1
    await kv.put(markerKey, '1')
  } else if (!like && currentlyLiked) {
    likes = Math.max(0, likes - 1)
    await kv.delete(markerKey)
  }

  await kv.put(countKey, String(likes))
  return json({ likes, liked: like })
}
