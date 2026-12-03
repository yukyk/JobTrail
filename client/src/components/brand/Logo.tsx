import { Link } from 'react-router-dom'
import { PRODUCT_NAME } from '../../lib/brand'

interface LogoProps {
  /** 'md' for the nav, 'lg' for the footer. */
  size?: 'md' | 'lg'
}

export function Logo({ size = 'md' }: LogoProps) {
  const markSize = size === 'lg' ? 'h-6 w-6' : 'h-5 w-5'
  const textSize = size === 'lg' ? 'text-2xl' : 'text-lg'

  return (
    <Link to="/" className="flex items-center gap-2" aria-label={`${PRODUCT_NAME} home`}>
      <span className={`${markSize} rotate-45 rounded-sm bg-accent`} aria-hidden="true" />
      <span className={`${textSize} font-display font-bold tracking-tight`}>{PRODUCT_NAME}</span>
    </Link>
  )
}
