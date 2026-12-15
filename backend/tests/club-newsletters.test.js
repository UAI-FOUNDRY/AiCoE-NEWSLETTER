const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { Readable } = require('node:stream');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'club-newsletter-test-secret';
const { app, setPool } = require('../server');

function request(method, url, token, body) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const req = Readable.from(payload ? [payload] : []);
    req.method = method; req.url = url; req.headers = { host: 'localhost' };
    if (token) req.headers.authorization = `Bearer ${token}`;
    if (payload) { req.headers['content-type'] = 'application/json'; req.headers['content-length'] = String(payload.length); }
    req.socket = { remoteAddress: '127.0.0.1' }; req.connection = req.socket;
    const res = new http.ServerResponse(req); const chunks = [];
    res.write = chunk => { if (chunk) chunks.push(Buffer.from(chunk)); return true; };
    res.end = chunk => {
      if (chunk) chunks.push(Buffer.from(chunk));
      let response; try { response = JSON.parse(Buffer.concat(chunks).toString()); } catch { response = null; }
      resolve({ status: res.statusCode, headers: res.getHeaders(), body: response }); return res;
    };
    app(req, res, reject);
  });
}

test('club newsletter CRUD is authenticated, scoped, immediately publishable, and supports drafts', async t => {
  const users = new Map([
    [1, { user_id: 1, full_name: 'Club President', email: 'p@aicoe.demo', role: 'club_admin', token_version: 0 }],
    [2, { user_id: 2, full_name: 'Club Vice President', email: 'vp@aicoe.demo', role: 'club_admin', token_version: 0 }],
    [3, { user_id: 3, full_name: 'Student', email: 's@universalai.in', role: 'Guest', token_version: 0 }],
    [4, { user_id: 4, full_name: 'Primary Admin', email: 'admin@aicoe.demo', role: 'primary_admin', token_version: 0 }],
    [5, { user_id: 5, full_name: 'Unassigned Rep', email: 'unassigned@aicoe.demo', role: 'club_admin', token_version: 0 }],
  ]);
  const memberships = new Map([[1, { club_id: 10, club_name: 'AI Foundry', representative_position: 'president' }], [2, { club_id: 20, club_name: 'AI Builders', representative_position: 'vice_president' }], [5, { club_id: 30, club_name: 'AI Pulse', representative_position: null }]]);
  const rows = new Map(); let nextId = 1;
  const pool = { async query(sql, params = []) {
    const q = sql.replace(/\s+/g, ' ').trim();
    if (q.startsWith('SELECT user_id, full_name, email, role, token_version FROM users')) {
      const row = users.get(Number(params[0])); return { rows: row ? [row] : [] };
    }
    if (q.includes('FROM club_memberships cm JOIN clubs c ON c.club_id = cm.club_id WHERE cm.user_id = $1')) {
      const row = memberships.get(Number(params[0])); return { rows: row ? [row] : [] };
    }
    if (q.startsWith('SELECT cover_image_data, cover_image_mime_type FROM newsletters')) {
      const row = rows.get(Number(params[0])); return { rows: row?.published_at && row.cover_image_data ? [{ cover_image_data: row.cover_image_data, cover_image_mime_type: row.cover_image_mime_type }] : [] };
    }
    if (q.startsWith('SELECT n.newsletter_id') && q.includes('WHERE n.club_id = $1')) return { rows: [...rows.values()].filter(r => r.club_id === Number(params[0])).sort((a,b) => b.newsletter_id-a.newsletter_id) };
    if (q.startsWith('SELECT n.newsletter_id') && q.includes('WHERE n.published_at IS NOT NULL')) return { rows: [...rows.values()].filter(r => r.published_at) };
    if (q.startsWith('INSERT INTO newsletters (title, summary, content, category, featured, created_by, published_at)')) {
      const [title, summary, content, category, featured, createdBy] = params;
      const row = { newsletter_id: nextId++, title, summary, content, category, featured, created_by: createdBy, author_name: 'Primary Admin', club_id: null, club_name: null, published_at: '2026-12-15T10:00:00Z', cover_image_data: null, cover_image_mime_type: null, has_cover_image: false };
      rows.set(row.newsletter_id, row); return { rows: [row] };
    }
    if (q.startsWith('INSERT INTO newsletters')) {
      const [title, summary, content, category, featured, createdBy, clubId, publish, coverData, coverMime] = params;
      const row = { newsletter_id: nextId++, title, summary, content, category, featured, created_by: createdBy, author_name: users.get(createdBy).full_name, club_id: clubId, club_name: clubId === 10 ? 'AI Foundry' : 'AI Builders', published_at: publish ? '2026-12-15T10:00:00Z' : null, cover_image_data: coverData, cover_image_mime_type: coverMime, has_cover_image: Boolean(coverData) };
      rows.set(row.newsletter_id, row); return { rows: [row] };
    }
    if (q.startsWith('UPDATE newsletters SET title=')) {
      const [title, summary, content, category, featured, id, clubId, publish, coverUpdate, coverData, coverMime] = params; const row = rows.get(Number(id));
      if (!row || row.club_id !== Number(clubId)) return { rows: [] };
      Object.assign(row, { title, summary, content, category, featured });
      if (publish && !row.published_at) row.published_at = '2026-12-15T10:00:00Z';
      if (coverUpdate) Object.assign(row, { cover_image_data: coverData, cover_image_mime_type: coverMime, has_cover_image: Boolean(coverData) });
      return { rows: [row] };
    }
    if (q.startsWith('UPDATE newsletters SET published_at=NOW()')) {
      const [id, clubId] = params; const row = rows.get(Number(id));
      if (!row || row.club_id !== Number(clubId)) return { rows: [] };
      row.published_at = '2026-12-15T10:00:00Z'; return { rows: [row] };
    }
    if (q.startsWith('DELETE FROM newsletters')) {
      const [id, clubId] = params; const row = rows.get(Number(id));
      if (!row || row.club_id !== Number(clubId)) return { rows: [] };
      rows.delete(Number(id)); return { rows: [row] };
    }
    throw new Error(`Unexpected newsletter test query: ${q}`);
  } };
  setPool(pool);
  t.after(() => setPool(null));
  const token = id => jwt.sign({ userId: id, tokenVersion: 0 }, process.env.JWT_SECRET);
  const content = { title: 'Foundry update', summary: 'A short summary', content: 'Full story.', category: 'Club News', featured: false };
  const coverImage = { data: 'data:image/png;base64,iVBORw0KGgo=', mimeType: 'image/png' };

  assert.equal((await request('GET', '/api/club/newsletters')).status, 401);
  assert.equal((await request('GET', '/api/club/newsletters', token(3))).status, 403);
  assert.equal((await request('POST', '/api/club/newsletters', token(3), content)).status, 403);
  assert.equal((await request('POST', '/api/club/newsletters', token(4), content)).status, 403);
  assert.equal((await request('POST', '/api/club/newsletters', token(5), content)).status, 403, 'club_admin without a designated representative position is denied');
  const campusArticle = await request('POST', '/api/newsletters', token(4), content);
  assert.equal(campusArticle.status, 201, 'the existing primary-admin campus publisher remains available');
  assert.equal(campusArticle.body.article.clubId, null);
  const created = await request('POST', '/api/club/newsletters', token(1), { ...content, clubId: 20, coverImage });
  assert.equal(created.status, 201);
  assert.equal(created.body.article.clubId, 10, 'ownership is taken from the authenticated representative');
  assert.ok(created.body.article.publishedAt, 'representatives can publish immediately');
  assert.equal(created.body.article.authorName, 'Club President');
  assert.ok(created.body.article.coverImageUrl);
  const id = created.body.article.id;
  const coverResponse = await request('GET', `/api/newsletters/${id}/cover`);
  assert.equal(coverResponse.status, 200);
  assert.equal(coverResponse.headers['content-type'], 'image/png');
  const vpList = await request('GET', '/api/club/newsletters', token(2));
  assert.equal(vpList.status, 200);
  assert.equal(vpList.body.articles.length, 0);
  assert.equal((await request('PUT', `/api/club/newsletters/${id}`, token(2), { ...content, title: 'Tampered' })).status, 404);
  assert.equal((await request('POST', `/api/club/newsletters/${id}/publish`, token(2), {})).status, 404);
  assert.equal((await request('DELETE', `/api/club/newsletters/${id}`, token(2))).status, 404);
  const updated = await request('PUT', `/api/club/newsletters/${id}`, token(1), { ...content, title: 'Edited title' });
  assert.equal(updated.body.article.title, 'Edited title');
  const presidentDraft = await request('POST', '/api/club/newsletters', token(1), { ...content, title: 'President direct publish', publish: false });
  const presidentPublished = await request('POST', `/api/club/newsletters/${presidentDraft.body.article.id}/publish`, token(1), {});
  assert.ok(presidentPublished.body.article.publishedAt, 'a President can publish a draft immediately');
  const draft = await request('POST', '/api/club/newsletters', token(2), { ...content, title: 'VP Draft', publish: false, clubId: 10, coverImage });
  assert.equal(draft.status, 201); assert.equal(draft.body.article.publishedAt, null);
  assert.equal(draft.body.article.clubId, 20, 'vice-president ownership is also derived from the assigned membership');
  const beforePublish = await request('GET', '/api/newsletters');
  assert.equal(beforePublish.body.articles.some(article => article.id === draft.body.article.id), false, 'drafts are hidden from public newsletters');
  assert.equal((await request('GET', `/api/newsletters/${draft.body.article.id}/cover`)).status, 404, 'draft cover images are also hidden from the public');
  assert.equal((await request('PUT', `/api/club/newsletters/${draft.body.article.id}`, token(1), { ...content, title: 'Cross-club edit' })).status, 404);
  assert.equal((await request('POST', `/api/club/newsletters/${draft.body.article.id}/publish`, token(1), {})).status, 404);
  assert.equal((await request('DELETE', `/api/club/newsletters/${draft.body.article.id}`, token(1))).status, 404);
  const editedAndPublished = await request('PUT', `/api/club/newsletters/${draft.body.article.id}`, token(2), { ...content, title: 'VP Published', publish: true });
  assert.equal(editedAndPublished.body.article.title, 'VP Published');
  assert.ok(editedAndPublished.body.article.publishedAt, 'editing a draft with Publish now publishes it immediately');
  const secondDraft = await request('POST', '/api/club/newsletters', token(2), { ...content, title: 'VP Explicit Publish', publish: false });
  assert.equal(secondDraft.body.article.publishedAt, null);
  const published = await request('POST', `/api/club/newsletters/${secondDraft.body.article.id}/publish`, token(2), {});
  assert.ok(published.body.article.publishedAt);
  const publicList = await request('GET', '/api/newsletters');
  assert.equal(publicList.status, 200);
  assert.ok(publicList.body.articles.some(article => article.clubName === 'AI Foundry'));
  assert.ok(publicList.body.articles.some(article => article.clubName === 'AI Builders'));
  const publicCreated = publicList.body.articles.find(article => article.id === id);
  assert.equal(publicCreated.authorName, 'Club President');
  assert.equal(publicCreated.coverImageUrl, `/api/newsletters/${id}/cover`);
  assert.ok(publicCreated.publishedAt, 'publication timestamp is exposed for author/date attribution');
  assert.ok(publicList.body.articles.some(article => article.id === campusArticle.body.article.id && article.clubId === null), 'legacy campus-wide articles remain publicly compatible');
  assert.equal((await request('DELETE', `/api/club/newsletters/${id}`, token(2))).status, 404);
  assert.equal((await request('DELETE', `/api/club/newsletters/${id}`, token(1))).status, 200);
  assert.equal((await request('DELETE', `/api/club/newsletters/${presidentDraft.body.article.id}`, token(1))).status, 200);
  assert.equal((await request('DELETE', `/api/club/newsletters/${draft.body.article.id}`, token(2))).status, 200, 'vice-president can delete their club newsletter');
});
