const test = require('node:test')
const assert = require('node:assert/strict')

const episodeFile = require('../src/lib/episode-file.cjs')
const metaUtil = require('../src/lib/episode-meta.cjs')

test('pads episode numbers to three digits', () => {
    assert.equal(episodeFile.pad(1), '001')
    assert.equal(episodeFile.pad(245), '245')
})

test('builds the on-disk file name', () => {
    const date = { year: 2013, month: 6, day: 6 }
    assert.equal(
        episodeFile.fileName(1, 'Ionian Pre-Socratic Philosophy', date),
        '[2013.6.6]-[001]-[Ionian Pre-Socratic Philosophy].txt'
    )
    assert.equal(episodeFile.fileName(15, '', date), '[2013.6.6]-[015]-[Episode 015].txt')
})

test('reads the episode number back out of a file name', () => {
    assert.equal(episodeFile.idFromName('[2013.6.6]-[001]-[Ionian].txt'), 1)
    assert.equal(episodeFile.idFromName('catalog.json'), null)
    assert.equal(episodeFile.idFromName('[2013.6.6]-[000]-[Zero].txt'), null)
})

test('reads and strips episode titles', () => {
    assert.equal(metaUtil.number('Episode #245 - The Rival'), 245)
    assert.equal(metaUtil.number('Bonus: Listener Questions'), null)
    assert.equal(metaUtil.stripPrefix('Episode #245 - The Rival'), 'The Rival')
    assert.equal(metaUtil.stripPrefix('Episode 15'), '')
})
