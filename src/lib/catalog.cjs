const fs = require('fs')
const path = require('path')
const episodeFile = require('./episode-file.cjs')

const catalogUtil = {}

/**
 * Reads the catalog. A missing file is normal and yields an empty list; a
 * damaged one yields an empty list plus a warning for the caller to print.
 *
 * @param {string} file
 * @returns {{entries: Array<{id: number, url: string}>, warning: string|null}}
 * @example
 * const catalogUtil = require('./catalog.cjs')
 * catalogUtil.readCatalog('data/catalog.json').entries.length // 245
 */
catalogUtil.readCatalog = (file) => {
    if (!fs.existsSync(file)) return { entries: [], warning: null }
    try {
        const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
        if (!Array.isArray(raw)) throw new Error('not an array')
        const entries = raw
            .map((entry) => ({ id: Number(entry.id), url: String(entry.url || '') }))
            .filter((entry) => Number.isSafeInteger(entry.id) && entry.id > 0 && entry.url)
        return { entries, warning: null }
    } catch (error) {
        return { entries: [], warning: error.message }
    }
}

/**
 * Writes the catalog sorted by episode and deduplicated by id. Skips the write
 * when the file already holds exactly this content.
 *
 * @param {string} file
 * @param {Array<{id: number, url: string}>} entries
 * @returns {{entries: Array<{id: number, url: string}>, changed: boolean}}
 * @example
 * const catalogUtil = require('./catalog.cjs')
 * catalogUtil.writeCatalog('/tmp/catalog.json', [{ id: 2, url: 'b' }, { id: 1, url: 'a' }])
 * // { entries: [{ id: 1, url: 'a' }, { id: 2, url: 'b' }], changed: true }
 */
catalogUtil.writeCatalog = (file, entries) => {
    const sorted = [...new Map(entries.map((entry) => [entry.id, entry.url])).entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([id, url]) => ({ id, url }))
    const text = JSON.stringify(sorted, null, 2) + '\n'
    const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''
    if (current === text) return { entries: sorted, changed: false }
    fs.writeFileSync(file, text, 'utf8')
    return { entries: sorted, changed: true }
}

/**
 * Episode numbers already on disk. An empty file counts as missing, so a
 * half-written run repairs itself.
 *
 * @param {string} dir
 * @returns {Set<number>}
 * @example
 * const catalogUtil = require('./catalog.cjs')
 * catalogUtil.existingIds('data/transcripts').size // 245
 */
catalogUtil.existingIds = (dir) => {
    const ids = new Set()
    for (const name of fs.readdirSync(dir)) {
        const id = episodeFile.idFromName(name)
        if (id == null) continue
        if (fs.statSync(path.join(dir, name)).size > 0) ids.add(id)
    }
    return ids
}

Object.freeze(catalogUtil)

module.exports = catalogUtil
