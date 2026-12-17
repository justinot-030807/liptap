export function PixelLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex min-h-20 items-center justify-center gap-2.5 px-4 font-game font-bold text-ink">
      <span aria-hidden="true" className="inline-flex items-center gap-1">
        <span className="size-2.5 rounded-[2px] border border-ink bg-primary motion-safe:animate-bounce" />
        <span className="size-2.5 rounded-[2px] border border-ink bg-[#148f82] motion-safe:animate-bounce [animation-delay:120ms]" />
        <span className="size-2.5 rounded-[2px] border border-ink bg-[#e64545] motion-safe:animate-bounce [animation-delay:240ms]" />
      </span>
      <span className="text-sm">{label}</span>
    </div>
  );
}
