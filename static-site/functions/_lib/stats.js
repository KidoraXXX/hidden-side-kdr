/**
 * Cloudflare Pages Functions 公用工具。
 *
 * 统计计数保存在 KV（绑定名 BLOG_KV）：
 *   views:{id}          阅读数
 *   likes:{id}          点赞数
 *   viewed:{ipHash}:{id} 阅读去重标记（1 天）
 *   liked:{ipHash}:{id}  点赞标记（不过期，取消时删除）
 */

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

/** 文章标识只允许 URL 安全的字符，避免拼出奇怪的 KV 键 */
export function normalizeId(value) {
  const id = typeof value === 'string' ? value.trim() : ''
  return /^[A-Za-z0-9_.-]{1,80}$/.test(id) ? id : ''
}

export function readId(url) {
  return normalizeId(url.searchParams.get('id'))
}

/** 用 IP 生成短哈希，既不存明文 IP，也能做匿名去重 */
export async function ipHash(request) {
  const ip =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown'

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('kdr-stats:' + ip))
  return [...new Uint8Array(digest)]
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}
