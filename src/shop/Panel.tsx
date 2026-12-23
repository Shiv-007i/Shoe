import { ReactNode, useEffect, useRef } from 'react';
import { set } from '../store';

/** A native dialog: the browser handles focus, Escape and the page behind. */
export function Panel({ open, label, className, children }: { open: boolean; label: string; className: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const close = () => set({ panel: null });
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={label}
      data-lenis-prevent
      onClose={() => open && close()}
      onClick={(e) => e.target === ref.current && close()}
    >
      <div className="sheet">
        <button className="close" onClick={close} aria-label={`Close ${label.toLowerCase()}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5 20 19M19 4 5 20" /></svg>
        </button>
        {open && children}
      </div>
    </dialog>
  );
}
