/** The list down the side: where you are, and a way to jump to any shoe. */
export function Rail({ items, now, go, label }: { items: { id: string; name: string }[]; now: number; go: (i: number) => void; label: string }) {
  return (
    <nav className="rail" aria-label={label} style={{ visibility: now < 0 ? 'hidden' : undefined }}>
      {items.map((m, i) => (
        <button key={m.id} onClick={() => go(i)} aria-current={i === now}>
          <span>{m.name}</span>
          <i aria-hidden="true" />
        </button>
      ))}
    </nav>
  );
}
