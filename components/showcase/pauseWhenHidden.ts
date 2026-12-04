// Calls onChange(false) when the element leaves the viewport and onChange(true) when it returns,
// and toggles a class that freezes the CSS keyframe loops inside it (see ecosystem.css).
export function pauseWhenHidden(el: HTMLElement | null, onChange: (visible: boolean) => void) {
  if (!el) return () => {};
  const io = new IntersectionObserver(([entry]) => {
    el.classList.toggle("fn-anim-paused", !entry.isIntersecting);
    onChange(entry.isIntersecting);
  });
  io.observe(el);
  return () => io.disconnect();
}
