export function filterArticles(articles, { club = '', category = 'All', query = '' } = {}) {
  const normalizedQuery = query.trim().toLowerCase()
  return articles.filter(article =>
    (!club || article.club === club) &&
    (category === 'All' || article.category === category) &&
    `${article.title} ${article.summary} ${article.content}`.toLowerCase().includes(normalizedQuery),
  )
}
