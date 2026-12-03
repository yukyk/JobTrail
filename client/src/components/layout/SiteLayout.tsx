import { Outlet } from 'react-router-dom'
import { Navbar } from './Navbar'
import { Footer } from './Footer'
import { GridBackground } from '../effects/GridBackground'
import { StarField } from '../effects/StarField'
import { TopBlur } from '../effects/TopBlur'

/** Shared shell for every public page: background effects once, nav, content, footer. */
export function SiteLayout() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-black text-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[60] focus:rounded-full focus:bg-black focus:px-4 focus:py-2 focus:text-sm focus:text-white"
      >
        Skip to content
      </a>

      <GridBackground />
      <StarField />
      <TopBlur />

      <Navbar />

      <main id="main-content" className="relative z-10">
        <Outlet />
      </main>

      <Footer />
    </div>
  )
}
