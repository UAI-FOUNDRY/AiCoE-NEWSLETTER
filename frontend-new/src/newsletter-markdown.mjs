const INLINE_PATTERN = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*]+)\*|_([^_]+)_|`([^`]+)`/g

function safeLink(href) {
  const value = href.trim()
  if (/^https?:\/\//i.test(value) || (value.startsWith('/') && !value.startsWith('//')) || value.startsWith('#')) return value
  return null
}

export function parseInlineMarkdown(source) {
  const text = String(source ?? '')
  const tokens = []
  let cursor = 0
  for (const match of text.matchAll(INLINE_PATTERN)) {
    const start = match.index ?? 0
    if (start > cursor) tokens.push({ type: 'text', value: text.slice(cursor, start) })
    if (match[1] !== undefined) {
      const href = safeLink(match[2])
      tokens.push(href ? { type: 'link', value: match[1], href } : { type: 'text', value: match[1] })
    } else if (match[3] !== undefined || match[4] !== undefined) {
      tokens.push({ type: 'strong', value: match[3] ?? match[4] })
    } else if (match[5] !== undefined || match[6] !== undefined) {
      tokens.push({ type: 'emphasis', value: match[5] ?? match[6] })
    } else {
      tokens.push({ type: 'code', value: match[7] })
    }
    cursor = start + match[0].length
  }
  if (cursor < text.length) tokens.push({ type: 'text', value: text.slice(cursor) })
  return tokens
}

export function parseNewsletterMarkdown(markdown) {
  const blocks = []
  let paragraph = []
  let list = null
  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ type: 'paragraph', text: paragraph.join(' ') })
    paragraph = []
  }
  const flushList = () => {
    if (list) blocks.push(list)
    list = null
  }

  for (const rawLine of String(markdown ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    const line = rawLine.trim()
    if (!line) { flushParagraph(); flushList(); continue }
    const heading = /^(#{1,6})\s+(.+)$/.exec(line)
    if (heading) {
      flushParagraph(); flushList()
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] })
      continue
    }
    const unordered = /^[-*+]\s+(.+)$/.exec(line)
    const ordered = /^\d+[.)]\s+(.+)$/.exec(line)
    if (unordered || ordered) {
      flushParagraph()
      const orderedList = Boolean(ordered)
      if (!list || list.ordered !== orderedList) { flushList(); list = { type: 'list', ordered: orderedList, items: [] } }
      list.items.push((unordered || ordered)[1])
      continue
    }
    flushList()
    paragraph.push(line)
  }
  flushParagraph(); flushList()
  return blocks
}
