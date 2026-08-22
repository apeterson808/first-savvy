import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  Check,
  ChevronRight,
  CircleDollarSign,
  CreditCard,
  Goal,
  LayoutDashboard,
  LockKeyhole,
  Sparkles,
  Star,
  Users,
  WalletCards,
} from 'lucide-react';

const steps = [
  {
    number: '01',
    eyebrow: 'Start small',
    title: 'Earn stars',
    description: 'Kids build confidence through everyday tasks, rewards, and their first money habits.',
    image: '/first-savvy-kids-preview.webp',
    tone: 'bg-[#eaf7fb]',
  },
  {
    number: '02',
    eyebrow: 'Grow forward',
    title: 'Graduate to money',
    description: 'As they grow, stars become real-world money skills, accounts, and independence.',
    image: '/first-savvy-money-preview.webp',
    tone: 'bg-[#eef7f1]',
  },
  {
    number: '03',
    eyebrow: 'Keep going',
    title: 'Take it with them',
    description: 'The full toolkit stays with them through budgets, investing, planning, and every next chapter.',
    image: '/first-savvy-dashboard-preview.webp',
    tone: 'bg-[#f8f4eb]',
  },
];

const features = [
  { icon: WalletCards, title: 'See everything', text: 'Accounts, transactions, and net worth in one calm, clear view.' },
  { icon: BarChart3, title: 'Budget together', text: 'Flexible planning that adapts as family life changes.' },
  { icon: CircleDollarSign, title: 'Invest with purpose', text: 'Keep long-term goals and growing investments in sight.' },
  { icon: Star, title: 'Learn by doing', text: 'Tasks, stars, and rewards make money lessons memorable.' },
  { icon: CalendarDays, title: 'Plan what matters', text: 'Goals, routines, and future milestones stay connected.' },
  { icon: Users, title: 'Built for families', text: 'Share the right things while keeping personal details private.' },
];

function Logo() {
  return (
    <Link to="/" className="inline-flex flex-col leading-none" aria-label="First Savvy home">
      <span className="text-[9px] font-medium tracking-[0.28em] text-slate-500">FIRST</span>
      <span className="text-[25px] font-black tracking-[-0.07em] text-slate-950">SAVVY</span>
    </Link>
  );
}

function PhonePreview({ image, className = '' }) {
  return (
    <div className={`relative mx-auto w-[210px] rounded-[34px] border-[7px] border-slate-900 bg-slate-900 p-[3px] shadow-[0_30px_70px_-24px_rgba(15,23,42,0.5)] sm:w-[240px] ${className}`}>
      <div className="absolute left-1/2 top-0 z-10 h-5 w-20 -translate-x-1/2 rounded-b-2xl bg-slate-900" />
      <div className="overflow-hidden rounded-[26px] bg-white">
        <img src={image} alt="First Savvy app preview" className="aspect-[0.62] w-full object-cover" />
      </div>
    </div>
  );
}

function HomeRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="min-h-screen bg-[#fbfaf7]" />;
  }

  return user ? <Navigate to="/Dashboard" replace /> : <Landing />;
}

export { HomeRoute };

export default function Landing() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#fbfaf7] text-slate-950 selection:bg-teal-100">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-10">
        <Logo />
        <div className="flex items-center gap-3">
          <Link to="/login" className="hidden rounded-full px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-white sm:inline-flex">Sign in</Link>
          <Link to="/login?signup=1" className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-teal-700">Get started <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </nav>

      <section className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 pb-20 pt-12 lg:grid-cols-[0.9fr_1.1fr] lg:px-10 lg:pb-32 lg:pt-20">
        <div className="relative z-10 max-w-xl">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
            <Sparkles className="h-3.5 w-3.5" /> Money skills for every age
          </div>
          <h1 className="max-w-2xl text-[clamp(3.6rem,8vw,7.2rem)] font-black leading-[0.88] tracking-[-0.075em] text-slate-950">From stars<br /><span className="text-teal-700">to legacy.</span></h1>
          <p className="mt-8 max-w-lg text-lg leading-8 text-slate-600 sm:text-xl">Kids start with stars. They graduate to real money. Then they grow into the full financial toolkit and take it with them.</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link to="/login?signup=1" className="inline-flex items-center justify-center gap-2 rounded-full bg-teal-700 px-6 py-3.5 text-sm font-bold text-white shadow-[0_12px_30px_-12px_rgba(15,118,110,0.8)] transition hover:-translate-y-1 hover:bg-teal-800">Build your family’s future <ArrowRight className="h-4 w-4" /></Link>
            <a href="#journey" className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-300 bg-white/70 px-6 py-3.5 text-sm font-bold text-slate-700 transition hover:border-teal-300 hover:text-teal-800">See how it grows <ChevronRight className="h-4 w-4" /></a>
          </div>
          <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium text-slate-500">
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-teal-700" /> Family-first by design</span>
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-teal-700" /> Privacy built in</span>
          </div>
        </div>

        <div className="relative flex min-h-[500px] items-center justify-center lg:min-h-[620px]">
          <div className="absolute h-[420px] w-[420px] rounded-full bg-[#dcefe8] blur-3xl sm:h-[540px] sm:w-[540px]" />
          <div className="absolute right-4 top-10 hidden rounded-2xl border border-white/80 bg-white/85 p-4 shadow-xl backdrop-blur sm:block">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-500"><BarChart3 className="h-3.5 w-3.5 text-teal-700" /> Your whole picture</div>
            <div className="text-2xl font-black tracking-tight text-slate-950">$128,420</div>
            <div className="mt-1 text-xs font-semibold text-teal-700">+12.4% this year</div>
          </div>
          <PhonePreview image="/first-savvy-dashboard-preview.webp" className="relative z-10 rotate-[5deg]" />
          <div className="absolute bottom-8 left-3 z-20 rounded-2xl border border-white/80 bg-white/90 p-4 shadow-xl backdrop-blur sm:left-8">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900"><Star className="h-4 w-4 fill-amber-400 text-amber-500" /> Growing together</div>
            <div className="mt-1 text-xs text-slate-500">One app. Every chapter.</div>
          </div>
        </div>
      </section>

      <section id="journey" className="bg-slate-950 px-6 py-24 text-white lg:px-10 lg:py-32">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="mb-4 text-sm font-bold uppercase tracking-[0.18em] text-teal-300">The First Savvy journey</p>
            <h2 className="text-4xl font-black tracking-[-0.05em] sm:text-6xl">The only money app that grows with your kids.</h2>
            <p className="mt-6 text-lg leading-8 text-slate-300">Start with the smallest step, build real confidence, and keep every milestone connected.</p>
          </div>
          <div className="mt-16 grid gap-12 md:grid-cols-3 md:gap-6">
            {steps.map((step, index) => (
              <div key={step.number} className="relative">
                {index < steps.length - 1 && <div className="absolute left-[calc(50%+115px)] top-[225px] hidden h-px w-[calc(100%-170px)] bg-slate-700 md:block" />}
                <div className="mb-7 flex items-center justify-between px-3"><span className="text-sm font-black tracking-widest text-teal-300">{step.number}</span><span className="text-xs font-bold uppercase tracking-widest text-slate-500">{step.eyebrow}</span></div>
                <div className={`${step.tone} mx-auto flex min-h-[330px] items-end justify-center overflow-hidden rounded-[32px] pb-0`}><PhonePreview image={step.image} className="w-[185px] translate-y-5 sm:w-[200px]" /></div>
                <h3 className="mt-7 text-2xl font-black tracking-tight">{step.title}</h3>
                <p className="mt-3 max-w-xs leading-7 text-slate-400">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-24 lg:px-10 lg:py-32">
        <div className="grid gap-14 lg:grid-cols-[0.75fr_1.25fr] lg:items-end">
          <div><p className="mb-4 text-sm font-bold uppercase tracking-[0.18em] text-teal-700">One calm place</p><h2 className="text-4xl font-black tracking-[-0.05em] sm:text-5xl">Everything your family needs to move forward.</h2><p className="mt-6 max-w-md text-lg leading-8 text-slate-600">A clear view for adults. A safe starting point for kids. A foundation that never needs to be replaced.</p></div>
          <div className="grid gap-3 sm:grid-cols-2">
            {features.map(({ icon: Icon, title, text }) => <div key={title} className="group rounded-3xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:border-teal-200 hover:shadow-xl hover:shadow-teal-950/5"><div className="mb-10 flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 transition group-hover:bg-teal-700 group-hover:text-white"><Icon className="h-5 w-5" /></div><h3 className="text-lg font-extrabold text-slate-900">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-500">{text}</p></div>)}
          </div>
        </div>
      </section>

      <section className="px-6 pb-24 lg:px-10 lg:pb-32"><div className="mx-auto grid max-w-7xl overflow-hidden rounded-[40px] bg-[#dff2f0] lg:grid-cols-[1fr_1fr]"><div className="p-8 sm:p-14 lg:p-20"><p className="mb-4 text-sm font-bold uppercase tracking-[0.18em] text-teal-800">Made for the long view</p><h2 className="max-w-lg text-4xl font-black tracking-[-0.05em] text-slate-950 sm:text-5xl">Their first money lesson can become their life’s foundation.</h2><p className="mt-6 max-w-md text-lg leading-8 text-slate-700">Give every generation room to learn, grow, and make confident decisions without starting over.</p><Link to="/login?signup=1" className="mt-8 inline-flex items-center gap-2 rounded-full bg-slate-950 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-teal-800">Start with your family <ArrowRight className="h-4 w-4" /></Link></div><div className="relative flex min-h-[360px] items-end justify-center overflow-hidden bg-[#c4e6e1] pt-10 sm:min-h-[430px]"><PhonePreview image="/first-savvy-kids-preview.webp" className="z-10 -ml-16 -rotate-[8deg] w-[190px]" /><PhonePreview image="/first-savvy-dashboard-preview.webp" className="z-20 -ml-8 rotate-[8deg] w-[210px]" /></div></div></section>

      <footer className="border-t border-slate-200 px-6 py-8 lg:px-10"><div className="mx-auto flex max-w-7xl flex-col gap-5 sm:flex-row sm:items-center sm:justify-between"><Logo /><div className="flex flex-wrap items-center gap-5 text-sm text-slate-500"><span className="inline-flex items-center gap-2"><LockKeyhole className="h-4 w-4 text-teal-700" /> Private by design</span><Link to="/privacy" className="font-semibold transition hover:text-teal-700">Privacy policy</Link><Link to="/login" className="font-semibold transition hover:text-teal-700">Sign in</Link></div></div></footer>
    </main>
  );
}
