import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const blueprint = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
);
const rulesPath = fs.existsSync(path.resolve(process.cwd(), 'firestore.rules'))
  ? path.resolve(process.cwd(), 'firestore.rules')
  : path.resolve(process.cwd(), 'DRAFT_firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf8');

test('firestore.rules enforces rules_version 2 and default-deny safety net', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2';/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('firestore.rules covers every collection declared in firebase-blueprint.json', () => {
  const expectedMatchers = [
    'match /users/{userId}',
    'match /biblePreferences/{prefId}',
    'match /bibleHighlights/{verseKey}',
    'match /bibleNotes/{verseKey}',
    'match /bibleFavorites/{verseKey}',
    'match /hymnalFavorites/{hymnKey}',
    'match /hymnalNotes/{hymnKey}',
    'match /songbookFavorites/{songId}',
    'match /songbookNotes/{songId}',
    'match /songbookCustomSongs/{songId}',
    'match /bibleQaPreferences/{prefId}',
    'match /bibleQaFavorites/{qaKey}',
    'match /bibleQaHighlights/{qaKey}',
    'match /bibleQaNotes/{qaKey}',
  ];
  for (const matcher of expectedMatchers) {
    assert.ok(rulesText.includes(matcher), `Missing match block: ${matcher}`);
  }
  assert.equal(Object.keys(blueprint.firestore).length, 14);
});

test('firestore.rules enforces verified users, owner scoping, master gate, and server timestamps', () => {
  assert.ok(rulesText.includes('request.auth.token.email_verified == true'));
  assert.ok(rulesText.includes('existing().ownerId == request.auth.uid'));
  assert.ok(rulesText.includes('userProfileExists(userId)'));
  assert.ok(rulesText.includes('incoming().createdAt == request.time'));
  assert.ok(rulesText.includes('incoming().updatedAt == request.time'));
  assert.ok(rulesText.includes("incoming().diff(existing()).affectedKeys().hasOnly(['content', 'referenceLabel', 'updatedAt'])"));
  assert.ok(rulesText.includes("incoming().diff(existing()).affectedKeys().hasOnly(['color', 'textSnapshot', 'referenceLabel', 'updatedAt'])"));
  assert.ok(rulesText.includes("incoming().diff(existing()).affectedKeys().hasOnly(['title', 'content', 'updatedAt'])"));
  assert.ok(rulesText.includes("incoming().diff(existing()).affectedKeys().hasOnly(['title', 'customKey', 'content', 'customLyrics', 'updatedAt'])"));
  assert.ok(rulesText.includes("incoming().diff(existing()).affectedKeys().hasOnly(['title', 'artist', 'moment', 'keySignature', 'bibleReference', 'lyrics', 'updatedAt'])"));
  assert.ok(rulesText.includes("incoming().diff(existing()).affectedKeys().hasOnly(['fontSize', 'lastQuestionNumber', 'readCount', 'updatedAt'])"));
  assert.ok(rulesText.includes("incoming().diff(existing()).affectedKeys().hasOnly(['color', 'questionSnapshot', 'updatedAt'])"));
  assert.ok(rulesText.includes("incoming().diff(existing()).affectedKeys().hasOnly(['questionSnapshot', 'content', 'themeTag', 'updatedAt'])"));
});

test('firestore.rules validates blueprint maxLength boundaries and strict allowlists', () => {
  const noteMax = blueprint.entities.BibleNote.properties.content.maxLength;
  const highlightTextMax = blueprint.entities.BibleHighlight.properties.textSnapshot.maxLength;
  const displayNameMax = blueprint.entities.UserProfile.properties.displayName.maxLength;
  const hymnTitleMax = blueprint.entities.HymnalFavorite.properties.title.maxLength;
  const hymnFirstLineMax = blueprint.entities.HymnalFavorite.properties.firstLine.maxLength;
  const songLyricsMax = blueprint.entities.SongbookCustomSong.properties.lyrics.maxLength;
  const qaSnapshotMax = blueprint.entities.BibleQaFavorite.properties.questionSnapshot.maxLength;
  const qaThemeTagMax = blueprint.entities.BibleQaNote.properties.themeTag.maxLength;

  assert.ok(rulesText.includes(`data.content.size() <= ${noteMax}`));
  assert.ok(rulesText.includes(`data.textSnapshot.size() <= ${highlightTextMax}`));
  assert.ok(rulesText.includes(`data.displayName.size() <= ${displayNameMax}`));
  assert.ok(rulesText.includes(`data.title.size() <= ${hymnTitleMax}`));
  assert.ok(rulesText.includes(`data.firstLine.size() <= ${hymnFirstLineMax}`));
  assert.ok(rulesText.includes(`data.lyrics.size() <= ${songLyricsMax}`));
  assert.ok(rulesText.includes(`data.questionSnapshot.size() <= ${qaSnapshotMax}`));
  assert.ok(rulesText.includes(`data.themeTag.size() <= ${qaThemeTagMax}`));
  assert.ok(rulesText.includes('data.hymnNumber <= 581'));
  assert.ok(rulesText.includes('data.questionNumber <= 1001'));
  assert.ok(rulesText.includes('data.readCount <= 1001'));
  assert.ok(rulesText.includes("data.color in ['gold', 'emerald', 'sky', 'rose', 'violet']"));
  assert.ok(rulesText.includes("data.category in ['corinho-tradicional', 'cantico-biblico', 'top-2026', 'meu-gp']"));
  assert.ok(rulesText.includes("data.moment in ['abertura', 'adoracao', 'celebracao', 'comunhao', 'consagracao']"));
  assert.ok(rulesText.includes("data.sectionId in ['conhecimentos-gerais', 'salvacao-igreja-missoes', 'conhece-sua-biblia']"));
});
