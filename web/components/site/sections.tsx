import type { ReactNode } from 'react';
import { Bath, DropletOff, Droplets, Flame, type LucideIcon, Toilet, Waves } from 'lucide-react';

// The times, fee and safety advice match what the AI says. See agent/src/agent.py

interface Service {
  icon: LucideIcon;
  name: string;
  detail: string;
}

const URGENT: Service[] = [
  { icon: Droplets, name: 'Active leaks', detail: 'Burst pipes, leaking heaters, wet ceilings' },
  { icon: DropletOff, name: 'No water', detail: 'Nothing from the taps, or almost nothing' },
  { icon: Waves, name: 'Sewage backups', detail: 'Drains that push water back up' },
];

const EVERYDAY: Service[] = [
  { icon: Flame, name: 'Water heaters', detail: 'Lukewarm water, noise or a new heater' },
  { icon: Bath, name: 'Slow drains', detail: 'Kitchen, bath and laundry clogs' },
  {
    icon: Toilet,
    name: 'Faucets and toilets',
    detail: 'Drips, running tanks and new fixtures',
  },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-4">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
        <h2 id={`${id}-title`} className="max-w-2xl text-3xl font-bold text-balance md:text-4xl">
          {title}
        </h2>
        {children}
      </div>
    </section>
  );
}

function ServiceList({ when, note, items }: { when: string; note: string; items: Service[] }) {
  return (
    <div>
      <h3 className="text-xl font-bold">{when}</h3>
      <p className="text-muted-foreground mt-1">{note}</p>
      <ul className="mt-5 divide-y border-y">
        {items.map(({ icon: Icon, name, detail }) => (
          <li key={name} className="flex items-center gap-4 py-4">
            <span className="bg-brand text-brand-foreground grid size-12 shrink-0 place-items-center rounded-lg">
              <Icon aria-hidden className="size-6" />
            </span>
            <div>
              <p className="font-semibold">{name}</p>
              <p className="text-muted-foreground">{detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Services() {
  return (
    <Section id="services" title="What we fix, and how soon">
      <div className="mt-10 grid gap-12 md:grid-cols-2">
        <ServiceList when="Urgent: today" note="Visits at 2 PM and 4 PM" items={URGENT} />
        <ServiceList when="Everyday: tomorrow" note="Visits at 9 AM and 1 PM" items={EVERYDAY} />
      </div>
    </Section>
  );
}

const STEPS = [
  {
    title: 'Say what’s wrong',
    detail: 'Our AI receptionist answers and asks if it’s urgent. Use your own words.',
  },
  {
    title: 'Pick a time',
    detail: 'You hear the open visits and choose the one that suits you.',
  },
  {
    title: 'Check the details',
    detail: 'It reads back your name, address and phone number, and books after you say yes.',
  },
];

export function Booking() {
  return (
    <div className="bg-muted">
      <Section id="booking" title="Book a visit in one short call">
        <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
          {STEPS.map(({ title, detail }, index) => (
            <li key={title} className="flex gap-4 md:block">
              <span
                aria-hidden
                className="bg-primary text-primary-foreground grid size-10 shrink-0 place-items-center rounded-full text-lg font-bold"
              >
                {index + 1}
              </span>
              <div>
                <h3 className="text-xl font-bold md:mt-4">{title}</h3>
                <p className="text-muted-foreground mt-1">{detail}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-10 max-w-2xl text-lg">
          Curious how the AI does it? During the call, this page shows it listening, thinking and
          answering, live.
        </p>
      </Section>
    </div>
  );
}

export function Fees() {
  return (
    <Section id="fees" title="One clear fee, and safety first">
      <div className="mt-10 grid gap-10 md:grid-cols-[2fr_3fr] md:gap-16">
        <div>
          <p className="text-primary text-7xl leading-none font-bold tabular-nums">$89</p>
          <p className="mt-3 text-xl font-bold">for the visit</p>
          <p className="text-muted-foreground mt-1">
            The plumber gives you the repair price after seeing the problem.
          </p>
        </div>
        <dl className="divide-y border-y">
          <div className="py-5">
            <dt className="text-xl font-bold">If you smell gas</dt>
            <dd className="text-muted-foreground mt-1">
              Leave the building now. Then call 911 or your gas company from outside.
            </dd>
          </div>
          <div className="py-5">
            <dt className="text-xl font-bold">If water is leaking</dt>
            <dd className="text-muted-foreground mt-1">
              Turn off the water supply valve, but only if you can reach it safely.
            </dd>
          </div>
        </dl>
      </div>
    </Section>
  );
}
