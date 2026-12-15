import test from 'node:test'
import assert from 'node:assert/strict'
import { parseInlineMarkdown, parseNewsletterMarkdown } from './newsletter-markdown.mjs'

test('newsletter Markdown supports headings, paragraphs, ordered and unordered lists', () => {
  assert.deepEqual(parseNewsletterMarkdown('# Launch\n\nA first paragraph.\nContinued line.\n\n- one\n- two\n\n1. first\n2) second'), [
    { type: 'heading', level: 1, text: 'Launch' },
    { type: 'paragraph', text: 'A first paragraph. Continued line.' },
    { type: 'list', ordered: false, items: ['one', 'two'] },
    { type: 'list', ordered: true, items: ['first', 'second'] },
  ])
})

test('newsletter inline Markdown renders links and emphasis while rejecting unsafe protocols', () => {
  assert.deepEqual(parseInlineMarkdown('**Bold** *em* `code` [site](https://example.com) [bad](javascript:alert)'), [
    { type: 'strong', value: 'Bold' }, { type: 'text', value: ' ' },
    { type: 'emphasis', value: 'em' }, { type: 'text', value: ' ' },
    { type: 'code', value: 'code' }, { type: 'text', value: ' ' },
    { type: 'link', value: 'site', href: 'https://example.com' }, { type: 'text', value: ' ' },
    { type: 'text', value: 'bad' },
  ])
})
