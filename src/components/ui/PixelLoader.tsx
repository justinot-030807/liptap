export function PixelLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex min-h-24 items-center justify-center gap-3 px-4 font-game text-teal">
      <span
        aria-hidden="true"
        className="size-3 bg-teal shadow-[4px_4px_0_var(--primary)] motion-safe:animate-pulse"
      />
      <span>{label}</span>
    </div>
  );
}
