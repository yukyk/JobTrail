/** Fixed blur strip behind the top of the viewport so content scrolling under the nav softens out. */
export function TopBlur() {
  return <div className="gradient-blur z-30" aria-hidden="true" />
}
