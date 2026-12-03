import { useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '../../lib/usePrefersReducedMotion'

/**
 * Two parallax star layers drifting upward forever. Decorative only.
 *
 * Paused (via animation-play-state) when scrolled out of view, and disabled entirely
 * under prefers-reduced-motion, so it never burns battery/GPU for no visible benefit.
 */
export function StarField() {
  const containerRef = useRef<HTMLDivElement>(null)
  const prefersReducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    if (prefersReducedMotion) return
    const container = containerRef.current
    if (!container) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        container
          .querySelectorAll<HTMLElement>('.stars-1, .stars-2')
          .forEach((layer) => {
            layer.style.animationPlayState = entry.isIntersecting ? 'running' : 'paused'
          })
      },
      { threshold: 0 },
    )
    observer.observe(container)
    return () => observer.disconnect()
  }, [prefersReducedMotion])

  return (
    <div ref={containerRef} className="fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
      <div className="stars-1 animate-star-slow absolute top-0 left-0 h-px w-px bg-transparent" />
      <div className="stars-2 animate-star-fast absolute top-0 left-0 h-0.5 w-0.5 bg-transparent" />
    </div>
  )
}
