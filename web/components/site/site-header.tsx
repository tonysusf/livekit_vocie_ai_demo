import { Logo } from '@/components/site/logo';
import { Button } from '@/components/ui/button';

export const SECTIONS = [
  { href: '#services', label: 'Services' },
  { href: '#booking', label: 'How booking works' },
  { href: '#fees', label: 'Fees and safety' },
];

export function SiteHeader() {
  return (
    <header className="bg-background">
      <div className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <a
          href="#top"
          className="flex min-h-11 items-center"
          aria-label="Next Door Plumbing, top of page"
        >
          <Logo />
        </a>
        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
          {SECTIONS.map(({ href, label }) => (
            <a key={href} href={href} className="py-3 font-medium hover:underline">
              {label}
            </a>
          ))}
        </nav>
        <Button asChild className="hidden h-11 rounded-full px-6 text-base sm:inline-flex">
          <a href="#call">Book a visit</a>
        </Button>
      </div>
    </header>
  );
}
