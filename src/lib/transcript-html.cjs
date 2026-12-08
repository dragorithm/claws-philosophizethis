const cheerio = require('cheerio')
const transcriptUtil = {}
const REMOVE_SELECTOR = 'script, style, template, [hidden], [aria-hidden="true"]'

/**
 * Drops non-content nodes, turns hard breaks into word breaks, and flattens the
 * paragraphs of one container into blank-line separated text. A <br> has to
 * become *something* first: without it, cheerio's text() glues "Hello" and
 * "again" together.
 *
 * @param {cheerio.CheerioAPI} dom - Loaded document.
 * @param {cheerio.Cheerio} root - The transcript container.
 * @returns {string} Transcript text, or an empty string when the container holds no paragraphs.
 */
const collect = (dom, root) => {
    root.find(REMOVE_SELECTOR).remove()
    root.find('br').replaceWith('\n')
    const paragraphs = []
    for (const node of root.find('p').toArray()) {
        const text = dom(node).text().replaceAll('\u00a0', ' ').replace(/\s+/g, ' ').trim()
        if (text) paragraphs.push(text)
    }
    return paragraphs.join('\n\n')
}

/**
 * Parses only strings, and names the caller in the error so a bad input is
 * traceable to the entry point that accepted it.
 *
 * @param {string} html - Raw HTML.
 * @param {string} caller - Entry point name for the error message.
 * @returns {cheerio.CheerioAPI} Loaded document.
 * @throws {TypeError} If html is not a string.
 */
const loadStrict = (html, caller) => {
    if (typeof html !== 'string') {
        throw new TypeError(`${caller}: html must be a string`)
    }
    return cheerio.load(html)
}

/**
 * Extracts a transcript from an `items[].body` fragment of the collection JSON.
 * The fragment holds exactly one content block; zero or several means the site
 * changed shape and the caller should not guess.
 *
 * @param {string} body - Raw `items[].body` HTML.
 * @returns {string} Transcript text.
 * @throws {TypeError} If body is not a string.
 * @throws {Error} If the fragment does not hold exactly one content block.
 * @example
 * const transcriptUtil = require('./transcript-html.cjs')
 * const body = '<div class="sqs-html-content"><p>Hello<br>again.</p></div>'
 * transcriptUtil.fromBody(body) // 'Hello again.'
 */
transcriptUtil.fromBody = (body) => {
    const dom = loadStrict(body, 'transcriptUtil.fromBody')
    const block = dom('.sqs-html-content')
    if (block.length !== 1) {
        throw new Error(
            `transcriptUtil.fromBody: expected 1 .sqs-html-content, got ${block.length}`
        )
    }
    return collect(dom, block)
}

Object.freeze(transcriptUtil)
module.exports = transcriptUtil
