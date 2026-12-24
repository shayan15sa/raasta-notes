import { createElement, useMemo, type MouseEvent, type ReactNode } from 'react'
import { buildRendererCss, toHast } from '@raasta/renderer'
import type { Language } from './i18n'

const markdownCss = buildRendererCss(false)
const tags = new Set([
  'a',
  'blockquote',
  'br',
  'code',
  'dd',
  'del',
  'details',
  'div',
  'dl',
  'dt',
  'em',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'li',
  'ol',
  'p',
  'pre',
  'section',
  'span',
  'strong',
  'summary',
  'sup',
  'table',
  'tbody',
  'td',
  'th',
  'thead',
  'tr',
  'ul',
])
const footnoteId = /^(?:user-content-)?fn(?:ref)?-[\w%-]+$/

function safeWebLink(value: string) {
  if (!/^https?:\/\//i.test(value)) return null
  try {
    const url = new URL(value)
    return url.username || url.password ? null : url.href
  } catch {
    return null
  }
}

type Node = ReturnType<typeof toHast>['children'][number]

function renderNode(node: Node, key: number): ReactNode {
  if (node.type === 'text') return node.value
  if (node.type !== 'element') return null
  const { tagName, properties } = node
  if (tagName === 'img') return typeof properties.alt === 'string' ? properties.alt : null
  if (tagName === 'input' && properties.type === 'checkbox') {
    return (
      <input key={key} type="checkbox" disabled checked={properties.checked === true} readOnly />
    )
  }
  if (!tags.has(tagName)) return null

  const props: Record<string, unknown> = { key }
  if (properties.dir === 'ltr' || properties.dir === 'rtl') props.dir = properties.dir
  if (Array.isArray(properties.className)) props.className = properties.className.join(' ')
  if (typeof properties.id === 'string' && footnoteId.test(properties.id)) props.id = properties.id
  if (tagName === 'ol' && typeof properties.start === 'number') props.start = properties.start
  if (tagName === 'details') props.open = properties.open === true || undefined
  if (tagName === 'a' && typeof properties.href === 'string') {
    const href = properties.href
    const external = safeWebLink(href)
    if (external) {
      props.href = external
      props.target = '_blank'
      props.rel = 'noopener noreferrer nofollow'
    } else if (href.startsWith('#') && footnoteId.test(href.slice(1))) {
      props.href = href
      props.onClick = (event: MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault()
        document.getElementById(href.slice(1))?.scrollIntoView()
      }
    }
    if (typeof properties.ariaLabel === 'string') props['aria-label'] = properties.ariaLabel
  }
  return createElement(
    tagName,
    props,
    node.children.length ? node.children.map(renderNode) : undefined,
  )
}

export function SharedMarkdown({ content, language }: { content: string; language: Language }) {
  const rendered = useMemo(() => {
    try {
      const tree = toHast(content, {
        format: 'md',
        rawHtml: false,
        mermaid: false,
        math: false,
        locale: language,
      })
      return tree.children.map(renderNode)
    } catch {
      return (
        <pre dir="auto" className="whitespace-pre-wrap">
          {content}
        </pre>
      )
    }
  }, [content, language])

  return (
    <div data-testid="shared-markdown">
      <style>{markdownCss}</style>
      {rendered}
    </div>
  )
}
