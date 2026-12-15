const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('club newsletter migration is additive and preserves legacy campus-wide rows', () => {
  const sql = fs.readFileSync(path.join(__dirname, '../migrations/010-club-newsletters.sql'), 'utf8');
  assert.match(sql, /ALTER\s+TABLE\s+public\.newsletters/i);
  assert.match(sql, /ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+club_id\s+INTEGER\s+REFERENCES\s+public\.clubs\s*\(club_id\)\s+ON\s+DELETE\s+SET\s+NULL/i);
  assert.doesNotMatch(sql, /club_id\s+INTEGER\s+NOT\s+NULL/i);
  assert.doesNotMatch(sql, /\b(DROP\s+TABLE|TRUNCATE|DELETE\s+FROM|UPDATE\s+public\.newsletters)\b/i);
  assert.match(sql, /CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS/i);
});

test('cover image migration is nullable and preserves rows with no image', () => {
  const sql = fs.readFileSync(path.join(__dirname, '../migrations/011-newsletter-cover-images.sql'), 'utf8');
  assert.match(sql, /ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+cover_image_data\s+BYTEA/i);
  assert.match(sql, /ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+cover_image_mime_type\s+VARCHAR\(20\)/i);
  assert.match(sql, /cover_image_data\s+IS\s+NULL\s+AND\s+cover_image_mime_type\s+IS\s+NULL/i);
  assert.match(sql, /cover_image_data\s+IS\s+NOT\s+NULL\s+AND\s+cover_image_mime_type\s+IS\s+NOT\s+NULL/i);
  assert.match(sql, /cover_image_mime_type\s+IN\s*\('image\/png',\s*'image\/jpeg'\)/i);
  assert.doesNotMatch(sql, /\b(DROP\s+TABLE|TRUNCATE|DELETE\s+FROM)\b/i);
});
