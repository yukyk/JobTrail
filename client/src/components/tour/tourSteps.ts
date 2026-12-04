export const TOUR_STORAGE_KEY = 'jobtrail.tourDone'

interface TourStep {
  /** Route to open for this step. */
  path: string
  /** data-tour names; the first visible one wins (the menu button stands in for the sidebar on mobile). */
  targets: string[]
  title: string
  text: string
}

export const TOUR_STEPS: TourStep[] = [
  {
    path: '/app',
    targets: ['nav', 'menu'],
    title: 'Find your way around',
    text: 'The dashboard, job search, pipeline and saved searches are all in this menu.',
  },
  {
    path: '/app/jobs',
    targets: ['search'],
    title: 'Search for a role',
    text: 'Type a job title or company, add a location if you like, and press Search.',
  },
  {
    path: '/app/jobs',
    targets: ['save'],
    title: 'Save a job',
    text: '"Save to pipeline" starts tracking a job. You can do it after this tour.',
  },
  {
    path: '/app/pipeline',
    targets: ['view'],
    title: 'Track every stage',
    text: 'Saved jobs appear here. Move each one along as you apply, interview and hear back.',
  },
]
