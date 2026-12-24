import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { SharedMarkdown } from './SharedMarkdown'
import { parseShareLink, shareLink } from './sharing'

const token = 'a'.repeat(43)

test('makes same-origin links with the cloud server and capability in a fragment', () => {
  const frontend = { origin: 'https://notes.example', pathname: '/notes/' }
  const server = 'wss://cloud.example:443/'
  const url = new URL(shareLink(frontend, server, token))
  expect(url.origin + url.pathname).toBe('https://notes.example/notes/')
  expect(url.search).toBe('')
  expect(parseShareLink(url.hash)).toEqual({ server: 'wss://cloud.example/', token })
  expect(
    new URL(shareLink({ ...frontend, pathname: '//other.example/' }, server, token)).origin,
  ).toBe(frontend.origin)
  expect(parseShareLink(new URL(shareLink(frontend, 'ws://[::1]:8000/', token)).hash)).toEqual({
    server: 'ws://[::1]:8000/',
    token,
  })
})

test('rejects malformed or ineligible share destinations before fetching', () => {
  const badServers = [
    'https://cloud.example/',
    'ws://cloud.example/',
    'wss://user:pass@cloud.example/',
    'wss://cloud.example/path',
    'wss://cloud.example/%2e',
    'wss://cloud.example/?',
    'wss://cloud.example/#',
    'wss://cloud.example\\path',
  ]
  for (const value of badServers) {
    expect(parseShareLink(`#/shared/${encodeURIComponent(value)}/${token}`)).toBeNull()
  }
  expect(parseShareLink(`#/shared/%/${token}`)).toBeNull()
  expect(parseShareLink(`#/shared/wss%3A%2F%2Fcloud.example/${token}/extra`)).toBeNull()
  expect(parseShareLink('#/shared/wss%3A%2F%2Fcloud.example/invalid')).toBeNull()
})

test('renders Persian Markdown without resource elements or unsafe link destinations', () => {
  const content = [
    '## سلام دنیا',
    '**خوش آمدید**',
    '![Image alt](https://tracker.example/markdown.png)',
    '[Web link](https://example.com/) [Unsafe link](java&#x73;cript:alert%281%29)',
    '[Relative link](/api/workspaces) [Protocol-relative link](//tracker.example/redirect)',
    '<img src="https://tracker.example/html.png" onerror="alert(1)">',
    '<iframe src="https://tracker.example/frame"></iframe>',
    '<script>alert(1)</script>',
    '```mermaid\nflowchart LR\n```',
  ].join('\n\n')
  const html = renderToStaticMarkup(<SharedMarkdown content={content} language="fa" />)
  expect(html).toContain('<h2 dir="rtl">سلام دنیا</h2>')
  expect(html).toContain('<strong>خوش آمدید</strong>')
  expect(html).toContain('Image alt')
  expect(html).toContain(
    'href="https://example.com/" target="_blank" rel="noopener noreferrer nofollow"',
  )
  expect(html).toContain('flowchart')
  expect(html).not.toMatch(
    /<(?:img|iframe|script|svg)\b|\ssrc=|onerror=|href="javascript:|href="\/|tracker\.example/i,
  )
})
