"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Open/close state for the schedule pickers: closes on outside pointer-down and on Escape (returning focus to the trigger).
export function usePopover() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, close]);

  return { open, setOpen, close, rootRef, triggerRef };
}

// Shared look: the trigger matches the form's underlined inputs; the panel is a dark sheet with a real drop shadow.
export const triggerClass = (open: boolean) =>
  `w-full flex items-center justify-between gap-3 bg-transparent border-b pb-3 font-body text-lg text-left transition-colors rounded-none focus:outline-none focus-visible:border-flownex-pink ${
    open ? "border-flownex-pink" : "border-flownex-white/20 hover:border-flownex-white/40"
  }`;

export const panelClass =
  "absolute z-30 mt-3 rounded-xl border border-flownex-white/10 bg-flownex-card shadow-[0_24px_48px_-16px_rgba(0,0,0,0.85)] animate-popover-in";

// Scrolls only the list itself (never the page) so the active option is visible.
export function keepOptionVisible(list: HTMLElement | null, index: number) {
  const option = list?.children[index] as HTMLElement | undefined;
  if (!list || !option) return;
  if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop - 6;
  else if (option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight) {
    list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight + 6;
  }
}
