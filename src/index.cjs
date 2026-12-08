const fs = require('fs')
const path = require('path')

const catalogUtil = require('./lib/catalog.cjs')
const episodeFile = require('./lib/episode-file.cjs')
const formatUtil = require('./lib/format.cjs')
const httpUtil = require('./lib/http.cjs')
const metaUtil = require('./lib/episode-meta.cjs')
const sleep = require('./lib/sleep.cjs')
const transcriptUtil = require('./lib/transcript-html.cjs')

const ROOT = path.resolve(__dirname, '..')
const OUT_DIR = path.join(ROOT, 'data', 'transcripts')
const CATALOG_FILE = path.join(ROOT, 'data', 'catalog.json')

const SITE = 'https://www.philosophizethis.org'
const DEFAULT_TIME_ZONE = 'America/Los_Angeles'

const PAGE_DELAY = 300
const ITEM_DELAY = 600

/**
 * Walks one collection through pagination.nextPageUrl. The offset is a
 * timestamp, so the next URL has to come from the response; it arrives as a
 * path, so it is resolved against SITE before it can be requested.
 *
 * @param {string} collectionPath
 * @returns {Promise<{items: object[], timeZone: string|null}>}
 */
const fetchCollection = async (collectionPath) => {
    let url = httpUtil.withFormat(new URL(collectionPath, SITE).href)
    const items = []
    let timeZone = null
    let page = 1
    while (url) {
        const data = await httpUtil.getJson(url)
        if (!timeZone && data.website && data.website.timeZone) timeZone = data.website.timeZone
        items.push(...(data.items || []))
        console.log(`[page] ${page}, ${items.length} items so far`)
        const next = data.pagination && data.pagination.nextPageUrl
        url = next ? httpUtil.withFormat(new URL(next, SITE).href) : null
        page++
        if (url) await sleep(PAGE_DELAY)
    }
    return { items, timeZone }
}

/**
 * @param {object} item - Item from the /transcript collection.
 * @returns {string} Absolute URL, or an empty string when it cannot be resolved.
 */
const absoluteUrl = (item) => {
    const relative = item.fullUrl || `/transcript/${item.urlId}`
    return URL.canParse(relative, SITE) ? new URL(relative, SITE).href : ''
}

/**
 * Turns a collection into id -> item, dropping entries without an episode
 * number or a resolvable URL. Used both to build the catalog and to download.
 *
 * @param {object[]} items
 * @returns {Map<number, object>}
 */
const indexTranscript = (items) => {
    const byId = new Map()
    for (const item of items) {
        const id = metaUtil.number(item.title)
        if (id == null) continue
        const url = absoluteUrl(item)
        if (!url) continue
        byId.set(id, { ...item, url })
    }
    return byId
}

/**
 * Indexes the podcast collection, which supplies titles and publish dates.
 *
 * @param {object[]} items
 * @returns {Map<number, object>}
 */
const indexPodcast = (items) => {
    const byId = new Map()
    for (const item of items) {
        const id = metaUtil.number(item.title)
        if (id != null) byId.set(id, item)
    }
    return byId
}

/**
 * Crawls both collections and returns the indexes the download needs.
 *
 * @returns {Promise<{podcastById: Map<number, object>, transcriptById: Map<number, object>, timeZone: string}>}
 */
const collectSite = async () => {
    console.log('[site] reading /podcast (titles and publish dates)...')
    const podcast = await fetchCollection('/podcast')
    console.log('[site] reading /transcript (body and url)...')
    const transcript = await fetchCollection('/transcript')
    return {
        podcastById: indexPodcast(podcast.items),
        transcriptById: indexTranscript(transcript.items),
        timeZone: podcast.timeZone || transcript.timeZone || DEFAULT_TIME_ZONE,
    }
}

/**
 * Adds transcript-only episodes to the catalog. Episodes that only the podcast
 * collection knows about are not added: without a transcript entry there is
 * nothing to download.
 *
 * @param {Array<{id: number, url: string}>} entries
 * @param {Map<number, object>} transcriptById
 * @returns {{entries: Array<{id: number, url: string}>, added: Set<number>}}
 */
const mergeCatalog = (entries, transcriptById) => {
    const known = new Set(entries.map((entry) => entry.id))
    const added = new Set()
    const discovered = [...entries]
    for (const [id, item] of transcriptById) {
        if (known.has(id)) continue
        known.add(id)
        added.add(id)
        discovered.push({ id, url: item.url })
    }
    return { entries: discovered, added }
}

/**
 * @param {Array<{id: number, url: string}>} entries
 * @returns {Array<{id: number, url: string}>}
 */
const saveCatalog = (entries) => {
    const saved = catalogUtil.writeCatalog(CATALOG_FILE, entries)
    if (saved.changed) console.log(`[catalog] wrote ${saved.entries.length} entries`)
    return saved.entries
}

/**
 * @param {string} rawTitle
 * @param {number} id
 * @returns {string} Title without the "Episode #..." prefix.
 */
const deriveTitle = (rawTitle, id) => {
    const stripped = metaUtil.stripPrefix(rawTitle)
    return /^transcript$/i.test(stripped) ? `Episode ${episodeFile.pad(id)}` : stripped
}

/**
 * Extracts one transcript and writes it to disk with its three-line header.
 *
 * @param {number} id
 * @param {object} transcriptItem
 * @param {object|undefined} podcastItem
 * @param {string} timeZone
 * @returns {{name: string, length: number}}
 */
const writeTranscript = (id, transcriptItem, podcastItem, timeZone) => {
    const text = transcriptUtil.fromBody(transcriptItem.body)
    if (!text) throw new Error('empty body')

    const rawTitle = podcastItem?.title || transcriptItem.title || `Episode ${episodeFile.pad(id)}`
    const title = deriveTitle(rawTitle, id)
    const date = formatUtil.siteDate(
        podcastItem?.publishOn ?? transcriptItem.publishOn ?? Date.now(),
        timeZone
    )
    const name = episodeFile.fileName(id, title, date)
    const header = formatUtil.headerOf(rawTitle, date, transcriptItem.url)

    fs.writeFileSync(path.join(OUT_DIR, name), header + text + '\n', 'utf8')
    return { name, length: text.length }
}

/**
 * Downloads every requested episode, one at a time. A missing transcript or
 * body is counted as a failure because there is nothing to write.
 *
 * @param {{podcastById: Map<number, object>, transcriptById: Map<number, object>, timeZone: string}} site
 * @param {number[]} todo
 * @returns {Promise<{written: number, failed: number, total: number}>}
 */
const downloadEpisodes = async (site, todo) => {
    let written = 0
    let failed = 0

    for (const id of todo) {
        const transcriptItem = site.transcriptById.get(id)
        const podcastItem = site.podcastById.get(id)

        if (!transcriptItem) {
            console.warn(`[skip] #${episodeFile.pad(id)} has no transcript on the site`)
            failed++
            continue
        }
        if (!transcriptItem.body) {
            console.warn(`[skip] #${episodeFile.pad(id)} has no body in the listing`)
            failed++
            continue
        }

        try {
            const { name, length } = writeTranscript(id, transcriptItem, podcastItem, site.timeZone)
            written++
            console.log(`[ok] ${name} (${length} chars)`)
            await sleep(ITEM_DELAY)
        } catch (error) {
            failed++
            console.error(`[fail] #${episodeFile.pad(id)}: ${error.message}`)
        }
    }

    return { written, failed, total: todo.length }
}

/**
 * Refreshes the catalog, then downloads the missing and newly found episodes.
 *
 * @param {Array<{id: number, url: string}>} entries
 * @param {Array<{id: number, url: string}>} missing
 * @returns {Promise<{written: number, failed: number, total: number}>}
 */
const syncEpisodes = async (entries, missing) => {
    const site = await collectSite()
    const merged = mergeCatalog(entries, site.transcriptById)
    saveCatalog(merged.entries)

    const todo = [...new Set([...missing.map((entry) => entry.id), ...merged.added])].sort(
        (a, b) => a - b
    )
    return downloadEpisodes(site, todo)
}

/**
 * Builds the catalog from scratch when data/catalog.json is missing or empty.
 *
 * @returns {Promise<Array<{id: number, url: string}>>}
 */
const buildCatalog = async () => {
    console.log('[catalog] empty, building from the site...')
    const { items } = await fetchCollection('/transcript')
    const entries = [...indexTranscript(items)].map(([id, item]) => ({ id, url: item.url }))
    const saved = catalogUtil.writeCatalog(CATALOG_FILE, entries)
    console.log(`[catalog] built ${saved.entries.length} entries`)
    return saved.entries
}

/**
 * @returns {Promise<Array<{id: number, url: string}>>}
 */
const loadCatalog = async () => {
    const loaded = catalogUtil.readCatalog(CATALOG_FILE)
    if (loaded.warning) {
        console.warn(`[catalog] unreadable (${loaded.warning}); rebuilding`)
    }
    if (loaded.entries.length > 0) return loaded.entries
    return buildCatalog()
}

const main = async () => {
    fs.mkdirSync(OUT_DIR, { recursive: true })

    const entries = await loadCatalog()
    const done = catalogUtil.existingIds(OUT_DIR)
    const missing = entries.filter((entry) => !done.has(entry.id))

    console.log(
        `[local] ${entries.length} in catalog, ${done.size} on disk, ${missing.length} to fetch`
    )
    if (missing.length === 0) {
        console.log('[local] all hits, nothing to fetch')
        return
    }

    const result = await syncEpisodes(entries, missing)
    console.log(
        `[done] ${result.written} written, ${result.failed} failed (${result.total} to fetch)`
    )
    console.log(`[done] output: ${OUT_DIR}`)
}

if (require.main === module) {
    main().catch((error) => {
        console.error('[fatal]', error)
        process.exit(1)
    })
}

module.exports = { main }
