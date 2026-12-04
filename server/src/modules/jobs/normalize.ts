import { createHash } from 'node:crypto'
import { convert } from 'html-to-text'

export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

/** Reduces a title, company or place to its comparable core. `+` and `#` stay: C++, C#. */
function canonical(value: string) {
  return (
    value
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      // German-board gender markers such as (m/w/d).
      .replace(/\(\s*(?:[mwfdx*](?:\s*\/\s*[mwfdx*])+|all genders)\s*\)/g, ' ')
      .replace(/[^\p{L}\p{N}+#]+/gu, ' ')
      .trim()
  )
}

export const dedupeKey = (title: string, company: string, location: string) =>
  sha256([title, company, location].map(canonical).join('|'))

const heading = (selector: string) => ({ selector, options: { uppercase: false } })

/** Provider descriptions are untrusted HTML; only plain text is ever stored. */
export function toPlainText(html: string) {
  return convert(html, {
    wordwrap: false,
    selectors: [
      { selector: 'a', options: { ignoreHref: true } },
      { selector: 'img', format: 'skip' },
      ...['h1', 'h2', 'h3', 'h4'].map(heading),
    ],
  }).slice(0, 20_000)
}
