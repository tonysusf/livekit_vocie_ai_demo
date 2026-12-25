import { cn } from '@/lib/shadcn/utils';

/** A house with a water drop for a door. Also used for the browser tab: app/icon.svg */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 40 40" aria-hidden className="size-9 shrink-0">
        <rect width="40" height="40" rx="9" className="fill-brand" />
        <path d="M20 7 34 18.5V33H6V18.5Z" fill="#fff" />
        <path
          d="M20 15.5c3.6 4.3 5.4 7.2 5.4 9.6a5.4 5.4 0 0 1-10.8 0c0-2.4 1.8-5.3 5.4-9.6Z"
          fill="#c2532a"
        />
      </svg>
      <span className="text-lg leading-none font-bold tracking-tight">Next Door Plumbing</span>
    </span>
  );
}
