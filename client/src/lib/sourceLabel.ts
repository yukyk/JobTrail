/** Adzuna's terms require the wording "Jobs by Adzuna" on its listings. */
export const sourceLinkText = (source: string) =>
  source === 'adzuna' ? 'Jobs by Adzuna' : `View on ${source}`
