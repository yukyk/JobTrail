import { Hero } from '../sections/Hero'
import { Sources } from '../sections/Sources'
import { Features } from '../sections/Features'
import { EngineeringHighlights } from '../sections/EngineeringHighlights'
import { HowItWorks } from '../sections/HowItWorks'
import { Faq } from '../sections/Faq'
import { FinalCta } from '../sections/FinalCta'

export function LandingPage() {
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
