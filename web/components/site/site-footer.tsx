import { Logo } from '@/components/site/logo';
import { SECTIONS } from '@/components/site/site-header';

const LINKS = [
  { href: 'https://im996.com', label: 'im996.com' },
  { href: 'https://aisolutionsjust4u.com/', label: 'aisolutionsjust4u.com' },
];

export function SiteFooter() {
  return (
    <footer className="bg-brand-deep text-brand-foreground">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 sm:grid-cols-2 md:grid-cols-[2fr_1fr_1fr]">
          <div className="sm:col-span-2 md:col-span-1">
            <Logo />
            <p className="mt-4 max-w-sm text-white/80">
              Next Door Plumbing is a demo business. Its services and bookings aren’t real, so
              please call a local plumber if you need one.
            </p>
          </div>
          <nav aria-label="Footer">
            <h2 className="font-bold">On this page</h2>
            <ul className="mt-2">
              {SECTIONS.map(({ href, label }) => (
                <li key={href}>
                  <a
                    href={href}
                    className="inline-flex min-h-11 items-center text-white/80 hover:underline"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <h2 className="font-bold">Links</h2>
            <ul className="mt-2">
              {LINKS.map(({ href, label }) => (
                <li key={href}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center text-white/80 underline underline-offset-4 hover:text-white"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
