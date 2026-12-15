import { json, readId } from '../_lib/stats.js'

const REPO = 'KidoraXXX/hidden-side-kdr'

/**
 * 真实评论数：从 GitHub Discussions 查询 Giscus 的讨论。
 *
 * 需要 Pages 环境变量 GISCUS_TOKEN（只读 token，需有 Discussions: Read 权限）。
 * 未配置或查询失败时返回 comments: null，前端保留 md 里的静态数字。
 */
export async function onRequestGet({ request, env }) {
  const id = readId(new URL(request.url))
  if (!id) return json({ error: 'invalid id' }, 400)

  const token = env.GISCUS_TOKEN
  if (!token) return json({ comments: null })

  // Giscus 的 pathname 映射会把 /articles/20/ 换成 articles/20/（或去掉末尾斜杠）
  const titles = [`articles/${id}/`, `articles/${id}`]
  const query = `query($q: String!) {
    search(query: $q, type: DISCUSSION, first: 10) {
      nodes { ... on Discussion { title comments { totalCount } } }
    }
  }`

  try {
    const response = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        'user-agent': 'kdr-blog-stats',
      },
      body: JSON.stringify({
        query,
        variables: { q: `repo:${REPO} in:title "articles/${id}"` },
      }),
    })

    if (!response.ok) {
      return json({ comments: null })
    }

    const payload = await response.json()
    const nodes = payload?.data?.search?.nodes || []
    const hit = nodes.find((node) => titles.includes(node?.title))
    return json({ comments: hit?.comments?.totalCount ?? 0 })
  } catch {
    return json({ comments: null })
  }
}
