import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  CircleDollarSign,
  LockKeyhole,
  Menu,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  WalletCards,
} from 'lucide-react';

const logoAsset = '/d8097ef5-0cbb-448f-8136-bdf22686a6bf copy.jpeg';

const journey = [
  { number: '01', title: 'Stars', text: 'Small wins make money feel tangible.', image: '/first-savvy-kids-preview.webp', color: 'bg-[#e8f4f5]' },
  { number: '02', title: 'Money', text: 'Real-world habits grow with them.', image: '/first-savvy-money-preview.webp', color: 'bg-[#edf1f5]' },
  { number: '03', title: 'Legacy', text: 'A complete financial life, all in one place.', image: '/first-savvy-dashboard-preview.webp', color: 'bg-[#f0eee8]' },
];

const features = [
  { icon: Star, title: 'Learn through action', text: 'Tasks, stars, and rewards give kids a practical first step.' },
  { icon: WalletCards, title: 'See the full picture', text: 'Accounts, spending, budgets, and net worth without the noise.' },
  { icon: Users, title: 'Grow as a family', text: 'The right view for every person, with privacy where it matters.' },
  { icon: BarChart3, title: 'Make progress visible', text: 'Turn everyday decisions into a clear path forward.' },
];

function BrandLogo({ dark = false, className = '' }) {
  return (
    <Link to="/" aria-label="First Savvy home" className={`block overflow-hidden ${className}`}>
      <span
        aria-hidden="true"
        className="block h-full w-full bg-no-repeat"
        style={{
          backgroundImage: `url("${logoAsset}")`,
          backgroundPosition: dark ? 'center bottom' : 'center top',
          backgroundSize: '185% auto',
        }}
      />
    </Link>
  );
}

function PhonePreview({ image, className = '' }) {
  return (
    <div className={`relative w-[214px] rounded-[31px] border-[6px] border-[#26384d] bg-[#26384d] p-[3px] shadow-[0_25px_50px_-22px_rgba(20,40,60,0.7)] sm:w-[238px] ${className}`}>
      <div className="absolute left-1/2 top-0 z-10 h-4 w-20 -translate-x-1/2 rounded-b-xl bg-[#26384d]" />
      <div className="overflow-hidden rounded-[23px] bg-white"><img src={image} alt="First Savvy app preview" className="aspect-[0.62] w-full object-cover" /></div>
    </div>
  );
}

function ProductWindow() {
  return (
    <div className="relative rounded-[22px] border border-white/10 bg-[#f8fafb] p-2 shadow-[0_35px_80px_-30px_rgba(0,0,0,0.65)] sm:p-3">
      <div className="flex items-center gap-1.5 rounded-t-[15px] bg-[#eef2f4] px-3 py-2"><span className="h-2 w-2 rounded-full bg-[#d5a49c]" /><span className="h-2 w-2 rounded-full bg-[#d8c18a]" /><span className="h-2 w-2 rounded-full bg-[#8ab5a2]" /><span className="ml-3 h-2 w-24 rounded-full bg-[#d9e0e3]" /></div>
      <div className="grid grid-cols-[72px_1fr] gap-2 rounded-b-[15px] bg-white p-2 sm:grid-cols-[102px_1fr] sm:gap-3 sm:p-3">
        <div className="space-y-2 rounded-lg bg-[#26384d] p-2"><div className="mb-5 h-3 w-10 rounded bg-[#78bad4]" />{[1, 2, 3, 4, 5].map((item) => <div key={item} className={`h-2 rounded ${item === 1 ? 'bg-[#78bad4]' : 'bg-white/20'}`} />)}</div>
        <div className="space-y-2.5"><div className="flex items-center justify-between"><div><div className="h-2 w-20 rounded bg-[#8d9aa4]" /><div className="mt-2 h-5 w-28 rounded bg-[#26384d]" /></div><div className="h-6 w-6 rounded-full bg-[#e3f0f0]" /></div><div className="grid grid-cols-3 gap-2">{['$128k', '$6.2k', '84%'].map((value) => <div key={value} className="rounded-lg border border-[#e6ecee] p-2"><div className="text-[9px] font-bold text-[#26384d]">{value}</div><div className="mt-2 h-1 w-full rounded bg-[#b9dbe0]" /></div>)}</div><div className="rounded-lg border border-[#e6ecee] p-2"><div className="mb-3 flex justify-between"><div className="h-2 w-20 rounded bg-[#26384d]" /><div className="h-2 w-10 rounded bg-[#b9dbe0]" /></div><div className="flex h-20 items-end gap-1.5">{[25, 42, 35, 55, 48, 70, 63, 82, 76, 92].map((height, index) => <div key={index} className="flex-1 rounded-t bg-[#78bad4]" style={{ height: `${height}%` }} />)}</div></div></div>
      </div>
    </div>
  );
}

function HomeRoute() {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen bg-[#f5f1e9]" />;
  return user ? <Navigate to="/Dashboard" replace /> : <Landing />;
}

export { HomeRoute };

export default function Landing() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#f5f1e9] text-[#26384d] selection:bg-[#b9dbe0]">
      <section className="bg-[#f5f1e9]">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-10"><BrandLogo className="h-[70px] w-[128px]" /><div className="hidden items-center gap-8 text-sm font-semibold text-[#52616f] md:flex"><a href="#journey" className="transition hover:text-[#4babc8]">How it works</a><a href="#features" className="transition hover:text-[#4babc8]">For families</a><Link to="/privacy" className="transition hover:text-[#4babc8]">Privacy</Link></div><div className="flex items-center gap-2"><Link to="/login" className="hidden px-4 py-2 text-sm font-bold text-[#52616f] hover:text-[#26384d] sm:inline-flex">Sign in</Link><Link to="/login?signup=1" className="inline-flex items-center gap-2 rounded-md bg-[#26384d] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#4babc8]">Get started <ArrowRight className="h-4 w-4" /></Link><button className="ml-1 rounded-md p-2 text-[#26384d] md:hidden" aria-label="Open menu"><Menu className="h-5 w-5" /></button></div></nav>

        <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 pb-20 pt-10 lg:grid-cols-[0.9fr_1.1fr] lg:px-10 lg:pb-28 lg:pt-16">
          <div className="max-w-xl"><div className="mb-7 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#4babc8]"><span className="h-px w-7 bg-[#4babc8]" /> Family finance, reimagined</div><h1 className="text-[clamp(3.8rem,7.6vw,7rem)] font-semibold leading-[0.92] tracking-[-0.065em] text-[#26384d]">From stars<br /><span className="text-[#4babc8]">to legacy.</span></h1><p className="mt-8 max-w-lg text-lg leading-8 text-[#52616f]">A family money experience that begins with a child’s first star, grows into real financial confidence, and stays with them for life.</p><div className="mt-9 flex flex-col gap-3 sm:flex-row"><Link to="/login?signup=1" className="inline-flex items-center justify-center gap-2 rounded-md bg-[#4babc8] px-6 py-3.5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-[#368eab]">Start your family journey <ArrowRight className="h-4 w-4" /></Link><a href="#journey" className="inline-flex items-center justify-center gap-2 rounded-md border border-[#c7c8c2] px-6 py-3.5 text-sm font-bold text-[#52616f] transition hover:border-[#4babc8] hover:text-[#26384d]">See the path <ChevronDown className="h-4 w-4" /></a></div><div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-[#71808a]"><span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-[#4babc8]" /> No starting over</span><span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-[#4babc8]" /> Built for real families</span></div></div>
          <div className="relative min-h-[440px] lg:min-h-[570px]"><div className="absolute -right-24 top-8 h-[390px] w-[390px] rounded-full bg-[#d9eaeb] blur-3xl lg:h-[520px] lg:w-[520px]" /><div className="absolute left-0 top-10 z-20 hidden w-[87%] lg:block"><ProductWindow /></div><PhonePreview image="/first-savvy-dashboard-preview.webp" className="absolute bottom-0 right-3 z-30 rotate-[7deg] sm:right-12" /><div className="absolute bottom-4 left-0 z-40 rounded-md border border-[#dfe6e7] bg-white px-4 py-3 shadow-lg sm:left-4"><div className="flex items-center gap-2 text-sm font-bold text-[#26384d]"><ShieldCheck className="h-4 w-4 text-[#4babc8]" /> Private by design</div><div className="mt-1 text-xs text-[#71808a]">The right view for every age.</div></div></div>
        </div>
      </section>

      <section className="border-y border-[#43586c] bg-[#26384d] px-6 py-20 text-white lg:px-10 lg:py-28"><div className="mx-auto max-w-7xl"><div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-end"><div><p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-[#78c2d9]">The idea behind First Savvy</p><h2 className="max-w-xl text-4xl font-semibold leading-tight tracking-[-0.05em] sm:text-6xl">One path.<br />Every chapter.</h2></div><p className="max-w-lg text-lg leading-8 text-[#c7d4dc]">Your child does not need a different money app every few years. First Savvy meets them where they are and grows with who they become.</p></div><div id="journey" className="mt-16 grid gap-8 md:grid-cols-3">{journey.map((item, index) => <div key={item.number} className="relative"><div className="mb-5 flex items-center justify-between"><span className="text-xs font-bold tracking-[0.2em] text-[#78c2d9]">{item.number}</span>{index < 2 && <span className="hidden h-px w-24 bg-[#536a7d] md:block" />}</div><div className={`${item.color} flex h-[285px] items-end justify-center overflow-hidden rounded-2xl`}><PhonePreview image={item.image} className="w-[170px] translate-y-8" /></div><h3 className="mt-6 text-2xl font-semibold">{item.title}</h3><p className="mt-2 max-w-xs leading-7 text-[#b5c4cd]">{item.text}</p></div>)}</div></div></section>

      <section id="features" className="mx-auto max-w-7xl px-6 py-20 lg:px-10 lg:py-28"><div className="grid gap-14 lg:grid-cols-[0.8fr_1.2fr]"><div><p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-[#4babc8]">More than a dashboard</p><h2 className="max-w-md text-4xl font-semibold leading-tight tracking-[-0.05em] sm:text-5xl">Money skills that feel like family life.</h2><p className="mt-6 max-w-md text-lg leading-8 text-[#52616f]">The best financial habits are built in context. First Savvy gives your family a shared place to practice them.</p></div><div className="grid gap-x-8 gap-y-10 sm:grid-cols-2">{features.map(({ icon: Icon, title, text }) => <div key={title} className="border-t border-[#c7c8c2] pt-5"><Icon className="h-6 w-6 text-[#4babc8]" /><h3 className="mt-5 text-lg font-bold text-[#26384d]">{title}</h3><p className="mt-2 text-sm leading-6 text-[#71808a]">{text}</p></div>)}</div></div></section>

      <section className="px-6 pb-20 lg:px-10 lg:pb-28"><div className="mx-auto grid max-w-7xl overflow-hidden rounded-2xl bg-[#d9eaeb] lg:grid-cols-[1fr_0.9fr]"><div className="p-8 sm:p-14 lg:p-20"><div className="mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#4babc8]"><Sparkles className="h-5 w-5" /></div><h2 className="max-w-lg text-4xl font-semibold leading-tight tracking-[-0.05em] text-[#26384d] sm:text-5xl">The first step is the one that changes everything.</h2><p className="mt-6 max-w-md text-lg leading-8 text-[#52616f]">Start where your family is today. Build toward where you want to be.</p><Link to="/login?signup=1" className="mt-8 inline-flex items-center gap-2 rounded-md bg-[#26384d] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#4babc8]">Create your family account <ArrowRight className="h-4 w-4" /></Link></div><div className="relative flex min-h-[350px] items-end justify-center overflow-hidden bg-[#c3dfe1] pt-12 sm:min-h-[420px]"><PhonePreview image="/first-savvy-kids-preview.webp" className="z-10 -ml-14 -rotate-[7deg] w-[185px]" /><PhonePreview image="/first-savvy-dashboard-preview.webp" className="z-20 -ml-5 rotate-[7deg] w-[205px]" /></div></div></section>

      <footer className="bg-[#26384d] px-6 py-8 lg:px-10"><div className="mx-auto flex max-w-7xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between"><BrandLogo dark className="h-[78px] w-[145px]" /><div className="flex flex-wrap items-center gap-5 text-sm text-[#c7d4dc]"><span className="inline-flex items-center gap-2"><LockKeyhole className="h-4 w-4 text-[#78c2d9]" /> Your family’s data stays yours</span><Link to="/privacy" className="font-semibold hover:text-white">Privacy policy</Link><Link to="/login" className="font-semibold hover:text-white">Sign in</Link></div></div></footer>
    </main>
  );
}
