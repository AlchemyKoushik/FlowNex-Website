// Runs `setup` in its own task, just after the current one.
// Creating ScrollTriggers forces layout, so doing it for every section inside the hydration
// task made one long task that blocked input. Sections below the fold set up a moment later instead.
// Returns a cleanup that cancels the setup if it hasn't run yet, or undoes it if it has.
export function deferSetup(setup: () => (() => void) | void): () => void {
  let cleanup: (() => void) | void;
  const id = setTimeout(() => {
    cleanup = setup();
  }, 0);
  return () => {
    clearTimeout(id);
    cleanup?.();
  };
}
