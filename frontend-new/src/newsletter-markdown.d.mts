export type NewsletterMarkdownToken =
  | { type: 'text' | 'strong' | 'emphasis' | 'code'; value: string }
  | { type: 'link'; value: string; href: string }

export type NewsletterMarkdownBlock =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }

export function parseInlineMarkdown(source: string): NewsletterMarkdownToken[]
export function parseNewsletterMarkdown(markdown: string): NewsletterMarkdownBlock[]
