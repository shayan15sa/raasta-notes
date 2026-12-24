const sharedPrefix = '#/shared/'
const tokenPattern = /^[A-Za-z0-9_-]{43}$/

export type ShareSummary = { noteId: string; title: string; token: string; updatedAt: string }
export type SharedSnapshot = { title: string; content: string; updatedAt: string }

export function shareLink(
  location: Pick<Location, 'origin' | 'pathname'>,
  server: string,
  token: string,
): string {
  const url = new URL(location.origin)
  url.pathname = location.pathname
  url.hash = `${sharedPrefix}${encodeURIComponent(server)}/${token}`
  return url.href
}

export function parseShareLink(hash: string): { server: string; token: string } | null {
  if (!hash.startsWith(sharedPrefix)) return null
  const [encodedServer, token, extra] = hash.slice(sharedPrefix.length).split('/')
  if (!encodedServer || !tokenPattern.test(token ?? '') || extra !== undefined) return null
  try {
    const raw = decodeURIComponent(encodedServer)
    if (!/^wss?:\/\/[^/\\\s?#@]+\/?$/i.test(raw)) return null
    const server = new URL(raw)
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(server.hostname)
    if (
      (server.protocol !== 'wss:' && !(local && server.protocol === 'ws:')) ||
      server.username ||
      server.password ||
      server.pathname !== '/'
    )
      return null
    return { server: server.href, token }
  } catch {
    return null
  }
}

export function shareDate(date: string, language: string): string {
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(date),
  )
}
