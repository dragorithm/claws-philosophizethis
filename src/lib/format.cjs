const formatUtil = {}

/**
 * Formats a timestamp in the site's own time zone, so a 6/6 episode never
 * lands on 6/7 just because this machine runs elsewhere.
 *
 * @param {number} timestamp
 * @param {string} timeZone - IANA zone reported by the collection response.
 * @returns {{year: number, month: number, day: number}}
 * @example
 * const formatUtil = require('./format.cjs')
 * const stamp = Date.UTC(2013, 9, 29, 2) // 2013-10-29 02:00 UTC
 * formatUtil.siteDate(stamp, 'America/Los_Angeles') // { year: 2013, month: 10, day: 28 }
 * formatUtil.siteDate(stamp, 'Asia/Shanghai')       // { year: 2013, month: 10, day: 29 }
 */
formatUtil.siteDate = (timestamp, timeZone) => {
    const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: timeZone || 'UTC',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    })
    const parts = formatter.formatToParts(new Date(timestamp))
    const value = (type) => Number(parts.find((part) => part.type === type).value)
    return { year: value('year'), month: value('month'), day: value('day') }
}

/**
 * Builds the three-line header each transcript file starts with: the site's own
 * title, the publication date, and the source URL.
 *
 * @param {string} rawTitle
 * @param {{year: number, month: number, day: number}} date
 * @param {string} url
 * @returns {string}
 * @example
 * const formatUtil = require('./format.cjs')
 * formatUtil.headerOf('Episode #001 - Ionian', { year: 2013, month: 6, day: 6 }, 'https://x/y')
 * // 'Episode #001 - Ionian\n2013-06-06\nhttps://x/y\n\n'
 */
formatUtil.headerOf = (rawTitle, date, url) => {
    const month = String(date.month).padStart(2, '0')
    const day = String(date.day).padStart(2, '0')
    return `${rawTitle}\n${date.year}-${month}-${day}\n${url}\n\n`
}

Object.freeze(formatUtil)
module.exports = formatUtil
