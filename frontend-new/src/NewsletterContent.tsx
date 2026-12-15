import { Fragment, createElement } from 'react'
import { parseInlineMarkdown, parseNewsletterMarkdown } from './newsletter-markdown.mjs'

function InlineMarkdown({ text }: { text: string }) {
  return <>{parseInlineMarkdown(text).map((token, index) => {
    if (token.type === 'strong') return <strong key={index}>{token.value}</strong>
    if (token.type === 'emphasis') return <em key={index}>{token.value}</em>
    if (token.type === 'code') return <code key={index} className="rounded bg-ink/5 px-1 py-0.5 font-mono text-[0.9em]">{token.value}</code>
    if (token.type === 'link') {
      const external = /^https?:\/\//i.test(token.href)
      return <a key={index} href={token.href} className="underline underline-offset-2" {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{token.value}</a>
    }
    return <Fragment key={index}>{token.value}</Fragment>
  })}</>
}

export default function NewsletterContent({ content, className = '' }: { content: string; className?: string }) {
  return <div className={`newsletter-content space-y-4 ${className}`}>
    {parseNewsletterMarkdown(content).map((block, index) => {
      if (block.type === 'heading') {
        const headingClass = 'font-bold tracking-tight'
        return createElement(`h${block.level}`, { key: index, className: `${headingClass} ${block.level <= 2 ? 'text-2xl' : 'text-xl'}` }, <InlineMarkdown text={block.text} />)
      }
      if (block.type === 'list') {
        const ListTag = block.ordered ? 'ol' : 'ul'
        return <ListTag key={index} className={`space-y-2 pl-6 ${block.ordered ? 'list-decimal' : 'list-disc'}`}>
          {block.items.map((item, itemIndex) => <li key={itemIndex}><InlineMarkdown text={item} /></li>)}
        </ListTag>
      }
      return <p key={index} className="whitespace-pre-wrap leading-7"><InlineMarkdown text={block.text} /></p>
    })}
  </div>
}
