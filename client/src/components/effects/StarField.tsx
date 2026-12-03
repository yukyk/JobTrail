import { useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '../../lib/usePrefersReducedMotion'

/**
 * Two parallax star layers. Each keeps its slow upward CSS drift (animate-star-slow/
 * fast), and now also shifts with the mouse's position and the page scroll — the near
 * layer (stars-1) moves more than the far layer (stars-2), for a sense of depth.
 *
 * The JS-driven offset is applied to a *wrapper* around each star layer, never to the
 * layer itself, so it composes with the CSS keyframe animation instead of fighting it
 * for the same `transform` property.
 *
 * Paused when scrolled out of view, limited to real mouse input (not touch, so a touch
 * drag-scroll doesn't also drag the stars sideways), and disabled entirely under
 * prefers-reduced-motion.
 */
export function StarField() {
  const containerRef = useRef<HTMLDivElement>(null)
  const nearRef = useRef<HTMLDivElement>(null)
  const farRef = useRef<HTMLDivElement>(null)
  const prefersReducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    if (prefersReducedMotion) return
    const container = containerRef.current
    const near = nearRef.current
    const far = farRef.current
    if (!container || !near || !far) return

    let isVisible = true
    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting
        container
          .querySelectorAll<HTMLElement>('.stars-1, .stars-2')
          .forEach((layer) => {
            layer.style.animationPlayState = isVisible ? 'running' : 'paused'
          })
      },
      { threshold: 0 },
    )
    observer.observe(container)

    let pointerX = 0
    let pointerY = 0
    let frame = 0

    const applyTransforms = () => {
      frame = 0
      if (!isVisible) return
      const scrollY = window.scrollY
      near.style.transform = `translate3d(${pointerX * 24}px, ${pointerY * 24 + scrollY * 0.04}px, 0)`
      far.style.transform = `translate3d(${pointerX * 10}px, ${pointerY * 10 + scrollY * 0.015}px, 0)`
    }

    const scheduleUpdate = () => {
      if (!frame) frame = requestAnimationFrame(applyTransforms)
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      pointerX = event.clientX / window.innerWidth - 0.5
      pointerY = event.clientY / window.innerHeight - 0.5
      scheduleUpdate()
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('scroll', scheduleUpdate, { passive: true })

    return () => {
      observer.disconnect()
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('scroll', scheduleUpdate)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [prefersReducedMotion])

  return (
    <div ref={containerRef} className="fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
      <div ref={nearRef} className="absolute inset-0">
        <div className="stars-1 animate-star-slow absolute top-0 left-0 h-px w-px bg-transparent" />
      </div>
      <div ref={farRef} className="absolute inset-0">
        <div className="stars-2 animate-star-fast absolute top-0 left-0 h-0.5 w-0.5 bg-transparent" />
      </div>
    </div>
  )
}
