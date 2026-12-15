import test from 'node:test'
import assert from 'node:assert/strict'
import { filterArticles } from './newsletter-filter.mjs'

const articles = [
  { id: '1', club: 'ai-foundry', category: 'Club News', title: 'Foundry launch', summary: 'Build together', content: 'Projects' },
  { id: '2', club: 'ai-builders', category: 'Club News', title: 'Builders meetup', summary: 'Meet the team', content: 'Weekly meetup' },
  { id: '3', club: null, category: 'Campus News', title: 'Campus update', summary: 'News', content: 'University' },
]

test('newsletter filters combine dynamic club, category, and text query', () => {
  assert.deepEqual(filterArticles(articles, { club: 'ai-foundry' }).map(a => a.id), ['1'])
  assert.deepEqual(filterArticles(articles, { category: 'Campus News' }).map(a => a.id), ['3'])
  assert.deepEqual(filterArticles(articles, { query: 'WEEKLY' }).map(a => a.id), ['2'])
  assert.deepEqual(filterArticles(articles, { club: 'ai-foundry', category: 'Club News', query: 'build' }).map(a => a.id), ['1'])
  assert.deepEqual(filterArticles(articles, { club: 'ai-foundry', query: 'university' }), [])
})
