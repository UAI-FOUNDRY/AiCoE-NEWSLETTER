import type { Article } from './api'

export function filterArticles(articles: Article[], filters?: { club?: string; category?: string; query?: string }): Article[]
