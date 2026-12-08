const sleep = require('./sleep.cjs')

const httpUtil = {}
const RETRIES = 4
const BACKOFF = 800

/**
 * Adds format=json to a Squarespace path. These endpoints ignore the Accept
 * header and only answer with JSON when asked this way.
 *
 * @param {string} url
 * @returns {string}
 * @example
 * const httpUtil = require('./http.cjs')
 * httpUtil.withFormat('https://example.com/transcript')
 * // 'https://example.com/transcript?format=json'
 * httpUtil.withFormat('https://example.com/transcript?page=2')
 * // 'https://example.com/transcript?page=2&format=json'
 */
httpUtil.withFormat = (url) => url + (url.includes('?') ? '&' : '?') + 'format=json'

/**
 * One JSON GET, retried with exponential backoff. A non-JSON body counts as a
 * failure: Squarespace redirects unknown paths to an HTML page, and parsing
 * that would surface later as a confusing SyntaxError far from the cause.
 *
 * @param {string} url - Absolute URL.
 * @param {{retries?: number}} [options]
 * @returns {Promise<object>} Parsed body.
 * @throws {Error} The last error, once retries are exhausted.
 * @example
 * const httpUtil = require('./http.cjs')
 * const page = await httpUtil.getJson(httpUtil.withFormat('https://example.com/transcript'))
 * page.items.length // 20
 * page.website.timeZone // 'America/Los_Angeles'
 */
httpUtil.getJson = async (url, options = {}) => {
    const { retries = RETRIES } = options
    let lastError
    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            const response = await fetch(url)
            if (!response.ok) throw new Error(`HTTP ${response.status}`)
            const text = await response.text()
            if (!text.trimStart().startsWith('{')) {
                throw new Error(`not JSON, possibly an HTML redirect: ${text.slice(0, 80)}`)
            }
            return JSON.parse(text)
        } catch (error) {
            lastError = error
            if (attempt < retries) await sleep(BACKOFF * 2 ** (attempt - 1))
        }
    }
    throw lastError
}

Object.freeze(httpUtil)
module.exports = httpUtil
