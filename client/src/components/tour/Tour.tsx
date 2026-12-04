import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button } from '../forms/Button'
import { TOUR_STEPS } from './tourSteps'

function findTarget(names: string[]) {
  for (const name of names) {
    const element = [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)].find(
      (el) => el.getBoundingClientRect().width > 0 && !el.closest('dialog'),
    )
    if (element) return element
  }
  return null
}

export function Tour({ onClose }: { onClose: () => void }) {
  const [index, setIndex] = useState(0)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const step = TOUR_STEPS[index]
  const isLast = index === TOUR_STEPS.length - 1

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  useEffect(() => {
    if (step.path !== pathname) navigate(step.path)
    // Only a step change should navigate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  // Pages load lazily and move around, so keep re-measuring the target while the step is open.
  useEffect(() => {
    let scrolled = false
    const measure = () => {
      const target = findTarget(step.targets)
      if (target && !scrolled) {
        target.scrollIntoView({ block: 'nearest' })
        scrolled = true
      }
      setRect(target?.getBoundingClientRect() ?? null)
    }
    const timer = window.setInterval(measure, 200)
    return () => window.clearInterval(timer)
  }, [step])

  const back = () => setIndex((i) => Math.max(0, i - 1))
  const next = () => (isLast ? onClose() : setIndex(index + 1))
  const cardAtTop = rect !== null && rect.top > window.innerHeight / 2

  return (
    <dialog
      ref={dialog}
      aria-labelledby="tour-title"
      onCancel={onClose}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') next()
        if (e.key === 'ArrowLeft') back()
      }}
      className={`fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden text-white backdrop:bg-transparent ${
        rect ? 'bg-transparent' : 'bg-black/70'
      }`}
    >
      {rect && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-xl border-2 border-accent shadow-[0_0_0_9999px_rgba(0,0,0,0.7)] motion-safe:transition-all"
          style={{
            top: rect.top - 6,
            left: rect.left - 6,
            width: rect.width + 12,
            height: rect.height + 12,
          }}
        />
      )}
      <div
        className={`fixed inset-x-4 mx-auto max-w-sm rounded-xl border border-border bg-surface-2 p-5 shadow-2xl ${
          cardAtTop ? 'top-4' : 'bottom-4'
        }`}
      >
        <p className="text-xs text-muted">
          Step {index + 1} of {TOUR_STEPS.length}
        </p>
        <h2 id="tour-title" className="font-display mt-1 text-lg font-semibold">
          {step.title}
        </h2>
        <p className="mt-2 text-sm text-zinc-300">{step.text}</p>
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="mr-auto text-sm text-muted hover:text-white"
          >
            Skip tour
          </button>
          {index > 0 && (
            <Button type="button" variant="secondary" fullWidth={false} onClick={back}>
              Back
            </Button>
          )}
          <Button type="button" fullWidth={false} onClick={next} autoFocus>
            {isLast ? 'Finish' : 'Next'}
          </Button>
        </div>
      </div>
    </dialog>
  )
}
