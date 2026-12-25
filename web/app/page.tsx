import { App } from '@/components/app/app';
import { Booking, Fees, Services } from '@/components/site/sections';
import { SiteFooter } from '@/components/site/site-footer';
import { SiteHeader } from '@/components/site/site-header';

export default function Page() {
  return (
    <div id="top">
      <SiteHeader />
      <main>
        <App />
        <Services />
        <Booking />
        <Fees />
      </main>
      <SiteFooter />
    </div>
  );
}
