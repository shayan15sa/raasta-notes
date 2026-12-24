export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

interface Options {
  token?: string
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
}

// The HTTP API and Hocuspocus share one origin. Never follow a redirect
// with a registration password or a document snapshot.
export async function api<T>(url: string, path: string, options: Options = {}): Promise<T> {
  const server = new URL(url)
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(server.hostname)
  if (
    (server.protocol !== 'wss:' && !(local && server.protocol === 'ws:')) ||
    server.username ||
    server.password ||
    server.hash ||
    server.search ||
    server.pathname !== '/' ||
    !path.startsWith('/api/')
  ) {
    throw new ApiError(400, 'Use wss:// or a local ws:// address.')
  }
  server.protocol = server.protocol === 'wss:' ? 'https:' : 'http:'
  const headers = new Headers()
  if (options.token) headers.set('Authorization', 'Bearer ' + options.token)
  if (options.body !== undefined) headers.set('Content-Type', 'application/json')
  try {
    const response = await fetch(server.origin + path, {
      method: options.method ?? 'GET',
      headers,
      body: JSON.stringify(options.body),
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(10000),
    })
    const data = await response.json()
    if (!response.ok) throw new ApiError(response.status, data.error || 'Cloud request failed.')
    return data as T
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(0, 'Cannot reach sync server.')
  }
}
