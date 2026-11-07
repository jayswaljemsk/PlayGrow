import {
  ArrowRight,
  Ear,
  HandHeart,
  Headphones,
  Home,
  MoonStar,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Timer,
  Users,
} from 'lucide-react';
import { Link } from 'react-router';
import { DemoBanner } from '../app/chrome';
import { useFamily } from '../app/family';
import { AreaArt } from '../components/AreaArt';
import { ShareAppButton } from '../components/ShareApp';
import { AreaChip, Card, EvidenceStars, evidenceText, LinkButton, Logo } from '../components/ui';
import { AREA_INFO } from '../content/areas';
import { AREAS } from '../content/types';

const FAQ = [
  {
    q: 'Who is PlayGrow for?',
    a: 'Parents and caregivers of children aged 2 to 5 (24–71 months). The pilot has four age groups, and each child gets games made for their age. Siblings each get their own level of the same game, so you can play together.',
  },
  {
    q: 'Does my child use the phone?',
    a: 'No. The app is for you. Read or listen to today’s game in about a minute, then put the phone down. Phone-Down Mode dims the screen and plays a soft chime when time is up.',
  },
  {
    q: 'Do I need to buy anything?',
    a: 'No. Every game uses things most homes already have: katoris, spoons, atta, a dupatta, old newspaper. Each week we send a short “keep aside” list.',
  },
  {
    q: 'What if we miss a day?',
    a: 'That’s completely fine. You never lose a game: the next one waits for you. There are no streaks to break. One new game opens per day, and you can replay old ones any time.',
  },
  {
    q: 'Is it really free?',
    a: 'Yes. The 20-day pilot is free, with no card and no payment details. What families tell us during the pilot decides what PlayGrow becomes.',
  },
  {
    q: 'Will it make my child smarter?',
    a: 'We don’t make that kind of promise. What research does show is that warm, back-and-forth play with a caring adult supports how young children learn to talk, think, move and handle feelings. Each game shows how strong its evidence is.',
  },
];

export function Landing() {
  const { account } = useFamily();
  return (
    <div className="min-h-dvh">
      <DemoBanner />
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Logo />
        {account ? (
          <LinkButton to="/today" size="sm">
            Open app
          </LinkButton>
        ) : (
          <Link
            to="/auth"
            className="rounded-full px-4 py-2 text-sm font-semibold text-neel hover:bg-neel-soft"
          >
            Sign in
          </Link>
        )}
      </header>

      {/* Hero */}
      <section className="bg-print">
        <div className="mx-auto grid max-w-5xl items-center gap-10 px-5 pt-8 pb-16 md:grid-cols-[1.1fr_0.9fr] md:pt-16">
          <div className="animate-rise space-y-6">
            <p className="inline-flex items-center gap-2 rounded-full bg-haldi-soft px-3 py-1.5 text-xs font-semibold text-ink-2">
              <Sparkles className="size-3.5 text-haldi" /> Free 20-day community pilot · Ages 2–5
            </p>
            <h1 className="text-[42px] leading-[1.02] font-semibold text-ink sm:text-6xl">
              One small game a day.{' '}
              <span className="text-neel italic" style={{ fontVariationSettings: "'SOFT' 100, 'WONK' 1" }}>
                You
              </span>{' '}
              become your child’s favourite toy.
            </h1>
            <p className="max-w-lg text-lg leading-relaxed text-ink-2">
              Short, screen-free games with things already in your home. Read it in a minute or listen to a
              voice note in Hinglish or English, then put the phone down and play.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <LinkButton to={account ? '/today' : '/auth?mode=signup'} size="lg" className="sm:w-auto">
                Join the free pilot <ArrowRight className="size-5" />
              </LinkButton>
              <a
                href="#how"
                className="inline-flex h-14 items-center justify-center rounded-full px-6 font-semibold text-ink-2 hover:bg-paper-2"
              >
                How it works
              </a>
            </div>
            <p className="text-sm text-ink-3">No card. No ads. Your child never needs the screen.</p>
          </div>
          <SampleGameCard />
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-5xl scroll-mt-6 px-5 py-16">
        <h2 className="text-3xl font-semibold sm:text-4xl">Ten minutes, three steps</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            {
              icon: Headphones,
              t: 'Open today’s game',
              d: 'What you need, what to say, and a 40-second voice note. One minute to get ready.',
            },
            {
              icon: Smartphone,
              t: 'Phone down, play together',
              d: 'Phone-Down Mode dims the screen and chimes softly when it’s time to wrap up.',
            },
            {
              icon: HandHeart,
              t: 'Three taps',
              d: 'Did you play? Did your child enjoy it? Was it too easy or too hard? Next time we suggest the right way to play.',
            },
          ].map(({ icon: Icon, t, d }, i) => (
            <Card key={t} className="p-6">
              <div className="mb-4 flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-2xl bg-neel-soft text-neel">
                  <Icon className="size-5" />
                </span>
                <span className="font-display text-sm text-ink-3">Step {i + 1}</span>
              </div>
              <h3 className="text-xl font-semibold">{t}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{d}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Built for real homes */}
      <section className="bg-paper-2">
        <div className="mx-auto grid max-w-5xl gap-10 px-5 py-16 md:grid-cols-2">
          <div>
            <h2 className="text-3xl font-semibold sm:text-4xl">Made for real Indian homes</h2>
            <p className="mt-4 text-lg leading-relaxed text-ink-2">
              Katori shuffles, atta clay, Chhupan Chhupai, Saanp-Seedhi. Games families already know, shaped
              by child-development research.
            </p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: Home, t: 'Nothing to buy', d: 'Spoons, katoris, a dupatta, old newspaper.' },
              {
                icon: Users,
                t: 'Anyone can play',
                d: 'Mummy, Papa, Dadi, Nani, Didi. Share today’s game on WhatsApp.',
              },
              {
                icon: Timer,
                t: 'Busy Parent SOS',
                d: 'Cooking or on a call? A 1-minute setup your child plays near you, in sight.',
              },
              { icon: MoonStar, t: 'Calm Corner', d: 'Balloon breath and feelings words for hard moments.' },
            ].map(({ icon: Icon, t, d }) => (
              <li key={t} className="rounded-3xl bg-card p-5 shadow-card">
                <Icon className="size-5 text-terra" />
                <h3 className="mt-3 text-lg font-semibold">{t}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-2">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Growth areas */}
      <section className="mx-auto max-w-5xl px-5 py-16">
        <h2 className="text-3xl font-semibold sm:text-4xl">Six growth areas, one bond</h2>
        <p className="mt-3 max-w-2xl text-lg text-ink-2">
          Every week touches all six areas. The seventh, the bond between you and your child, runs through
          every game.
        </p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {AREAS.map((a) => (
            <div key={a} className="overflow-hidden rounded-3xl border border-line bg-card">
              <AreaArt area={a} className="h-28" />
              <div className="p-5">
                <AreaChip area={a} />
                <p className="mt-3 text-sm text-ink-3 italic">{AREA_INFO[a].hindi}</p>
                <p className="mt-1 text-[15px] leading-relaxed text-ink-2">{AREA_INFO[a].blurb}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Honesty */}
      <section className="bg-neel text-on-neel">
        <div className="mx-auto grid max-w-5xl gap-10 px-5 py-16 md:grid-cols-2">
          <div>
            <ShieldCheck className="size-8 text-haldi" />
            <h2 className="mt-4 text-3xl font-semibold sm:text-4xl">Honest by design</h2>
            <p className="mt-4 text-lg leading-relaxed opacity-90">
              Every game shows how strong the research behind it is. Where the evidence is early, we say so.
            </p>
            <ul className="mt-6 space-y-3">
              {([3, 2, 1] as const).map((n) => (
                <li key={n} className="flex items-start gap-3 rounded-2xl bg-white/10 px-4 py-3">
                  <span className="mt-0.5 shrink-0 text-haldi">{'★'.repeat(n)}</span>
                  <span className="text-sm leading-relaxed">{evidenceText(n)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[2rem] bg-white/10 p-6">
            <h3 className="text-xl font-semibold">What we will never do</h3>
            <ul className="mt-4 space-y-3 text-[15px] leading-relaxed opacity-95">
              <li>Promise a “smarter baby” or a higher IQ.</li>
              <li>Compare your child with other children.</li>
              <li>Shame you for a missed day or a broken streak.</li>
              <li>Show ads, sell data, or use ad trackers.</li>
              <li>Put your child in front of a screen.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-5 py-16">
        <h2 className="text-3xl font-semibold sm:text-4xl">Questions parents ask</h2>
        <div className="mt-6 divide-y divide-line rounded-3xl border border-line bg-card">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-semibold">
                {q}
                <span className="text-xl text-ink-3 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-16">
        <div className="rounded-[2rem] bg-haldi-soft px-6 py-10 text-center">
          <Ear className="mx-auto size-7 text-terra" />
          <h2 className="mt-3 text-3xl font-semibold">Help us build PlayGrow</h2>
          <p className="mx-auto mt-3 max-w-xl text-ink-2">
            Twenty days, one game a day, and your honest feedback. That’s all the pilot asks.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <LinkButton to={account ? '/today' : '/auth?mode=signup'}>
              Join the free pilot <ArrowRight className="size-4" />
            </LinkButton>
            <ShareAppButton />
          </div>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-5 py-8 text-sm text-ink-3 sm:flex-row sm:items-center sm:justify-between">
          <Logo className="opacity-80" />
          <nav className="flex gap-5">
            <Link to="/privacy" className="tap hover:text-ink">
              Privacy
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

function SampleGameCard() {
  return (
    <div className="relative mx-auto w-full max-w-sm">
      <div className="absolute -top-4 -right-3 size-24 rounded-full bg-haldi/60 blur-2xl" aria-hidden />
      <div className="absolute -bottom-6 -left-4 size-28 rounded-full bg-terra/30 blur-2xl" aria-hidden />
      <Card className="relative rotate-[1.5deg] overflow-hidden">
        <AreaArt area="think" className="h-36" />
        <div className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-[0.14em] text-ink-3 uppercase">
              Day 5 · Age 3–4
            </span>
            <EvidenceStars level={1} />
          </div>
          <h3 className="mt-3 text-3xl font-semibold">Katori Shuffle</h3>
          <p className="text-ink-3 italic">Katori Ka Jaadu</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <AreaChip area="think" />
            <span className="rounded-full bg-paper-2 px-2.5 py-1 text-xs font-semibold text-ink-2">
              5–8 min
            </span>
          </div>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-2">
            Hide a toy under one katori while your child watches. Shuffle slowly… where did it go?
          </p>
          <div className="mt-5 flex items-center gap-3 rounded-2xl bg-neel-soft px-4 py-3">
            <span className="grid size-9 place-items-center rounded-full bg-neel text-on-neel">
              <Headphones className="size-4" />
            </span>
            <div className="text-sm">
              <p className="font-semibold">Voice note · 40 sec</p>
              <p className="text-ink-3">Hinglish · English</p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
