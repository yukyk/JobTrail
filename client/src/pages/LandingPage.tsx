import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { Hero } from '../sections/Hero'
import { Sources } from '../sections/Sources'
import { Features } from '../sections/Features'
import { EngineeringHighlights } from '../sections/EngineeringHighlights'
import { HowItWorks } from '../sections/HowItWorks'
import { Faq } from '../sections/Faq'
import { FinalCta } from '../sections/FinalCta'

export function LandingPage() {
  // The router does not scroll to #sections itself. `key` makes a repeated click scroll again.
  const { hash, key } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash, key])

  return (
    <>
      <Hero />
      <Sources />
      <Features />
      <EngineeringHighlights />
      <HowItWorks />
      <Faq />
      <FinalCta />
    </>
  )
}
