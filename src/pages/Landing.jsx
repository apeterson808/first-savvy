import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import {
  ArrowRight,
  ArrowUpRight,
  Baby,
  Check,
  ChevronDown,
  CircleDollarSign,
  CreditCard,
  LayoutDashboard,
  LockKeyhole,
  PiggyBank,
  Plus,
  ShieldCheck,
  Star,
  Target,
  TrendingUp,
  Users,
  Wallet,
  WalletCards,
} from 'lucide-react';
import dashboardShot from '@/components/dashboard/image.png';
import accountsShot from '@/components/ui/image.png';
import bankingShot from '@/components/banking/image.png';

const logoAsset = '/d8097ef5-0cbb-448f-8136-bdf22686a6bf copy.jpeg';

const stats = [
  { value: '$0.0M+', label: 'Household Wealth Tracked' },
  { value: '0+', label: 'Chores & Stars Earned' },
  { value: '0.0%', label: 'Plaid Bank Encryption' },
  { value: '0%', label: 'COPPA Child Safe' },
];

const pillars = [
  { icon: Star, title: 'Learn It', text: 'Learn real money skills through earning, saving, responsibility, and working toward goals.' },
  { icon: Wallet, title: 'Manage It', text: 'Manage accounts, transactions, budgets, and recurring financial activity in one place.' },
  { icon: TrendingUp, title: 'Grow It', text: 'Grow your understanding of net worth and the bigger financial picture as life changes.' },
];

const personalTabs = ['Accounts', 'Transactions', 'Budgets', 'Recurring Activity', 'Net Worth'];
const familyTabs = ['Tasks', 'Stars and Rewards', 'Allowances', 'Goals'];

const faqs = [
  {
    q: 'What is First Savvy?',
    a: 'First Savvy connects household routines with real financial management in a single platform. Parents manage real-world accounts, budgets, bills, and net worth in their private dashboard, while assigning supervised chores, stars, allowances, and savings goals to kids in a dedicated, age-appropriate Kid Space.',
  },
  { q: 'Is my financial data secure?', a: 'Yes. Adult banking data is encrypted and never shared with child profiles. Each household is isolated, and access is controlled through role-based permissions.' },
  { q: 'How does the kids experience work?', a: 'Children get a simpler experience centered on tasks, stars, rewards, and goals. They never see adult banking, transactions, or net worth unless a parent explicitly grants access.' },
  { q: 'Can I use First Savvy for just myself?', a: 'Absolutely. The personal finance tools work independently of the family features. You can start solo and add family members whenever you are ready.' },
];

const steps = [
  { step: 1, title: 'Create your Household', text: 'Set up your household workspace, preferred currency, and timezone in under 2 minutes.', detail: 'Unified umbrella for your entire family, supporting multiple profiles with custom access permissions.' },
  { step: 2, title: 'Connect your Accounts', text: 'Link your bank accounts or add them manually to bring balances and transactions into one view.', detail: 'Supports Plaid connections and manual entry for complete financial visibility.' },
  { step: 3, title: 'Set up Kid Space', text: 'Create child profiles with tasks, star rewards, allowances, and savings goals.', detail: 'Age-appropriate experience with parental consent workflow and COPPA compliance.' },
  { step: 4, title: 'Budget and Plan', text: 'Create budgets, track spending, and use the financial calendar to see what is coming.', detail: 'Recurring activity detection helps you anticipate bills before they arrive.' },
  { step: 5, title: 'Grow your picture', text: 'Track net worth, review progress, and watch your financial position change over time.', detail: 'From first stars to lifelong financial clarity — one connected experience.' },
];

function BrandLogo({ className = '' }) {
  return (
    <Link to="/" aria-label="First Savvy home" className={`flex items-center gap-3 ${className}`}>
      <img src={logoAsset} alt="First Savvy crest" className="h-10 w-10 rounded-lg object-cover" />
      <div className="flex flex-col leading-none">
        <span className="text-lg font-bold tracking-tight text-[#26384d]">First Savvy</span>
        <span className="text-[10px] font-medium tracking-wide text-[#5a7a8a]">Stars To Legacy</span>
      </div>
    </Link>
  );
}

function ProductShot({ image, label, className = '' }) {
  return (
    <figure className={`overflow-hidden rounded-xl border border-[#d8e0e4] bg-white shadow-[0_24px_60px_-35px_rgba(38,56,77,0.65)] ${className}`}>
      <div className="flex h-7 items-center gap-1.5 border-b border-[#e5eaec] bg-[#f5f7f7] px-3">
        <span className="h-2 w-2 rounded-full bg-[#dfb2aa]" />
        <span className="h-2 w-2 rounded-full bg-[#dfcd9b]" />
        <span className="h-2 w-2 rounded-full bg-[#a7c6b0]" />
      </div>
      <img src={image} alt={label} className="block h-auto w-full" />
    </figure>
  );
}

function HomeRoute() {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen bg-[#f7f5f0]" />;
  return user ? <Navigate to="/Dashboard" replace /> : <Landing />;
}

export { HomeRoute };

export default function Landing() {
  const [openFaq, setOpenFaq] = useState(0);
  const [activeStep, setActiveStep] = useState(1);

  return (
    <main className="min-h-screen bg-[#f7f5f0] text-[#26384d] selection:bg-[#b8dce5]">
      {/* Nav */}
      <nav className="sticky top-0 z-50 border-b border-[#e0ddd5] bg-[#f7f5f0]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5 lg:px-8">
          <BrandLogo />
          <div className="hidden items-center gap-7 text-sm font-semibold text-[#60717d] md:flex">
            <a href="#how-it-works" className="transition hover:text-[#2f9fc0]">How It Works</a>
            <a href="#personal" className="transition hover:text-[#2f9fc0]">Personal Finance</a>
            <a href="#family" className="transition hover:text-[#2f9fc0]">Family</a>
            <Link to="/privacy" className="transition hover:text-[#2f9fc0]">Privacy</Link>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-sm font-bold text-[#60717d] transition hover:text-[#26384d]">Log In</Link>
            <Link to="/login?signup=1" className="rounded-lg bg-[#26384d] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#2f9fc0]">Get Started for Free</Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-6xl px-6 pt-16 pb-12 lg:px-8 lg:pt-24 lg:pb-16">
          <div className="max-w-3xl">
            <h1 className="text-[clamp(2.8rem,7vw,5.5rem)] font-bold leading-[0.95] tracking-[-0.06em] text-[#26384d]">
              Your family.<br />
              Your money.<br />
              <span className="text-[#2f9fc0]">From stars to legacy.</span>
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-[#60717d]">
              First Savvy brings family money management and personal finance into one connected experience. See your accounts, budgets, transactions, bills, and net worth in one place, while giving your kids a practical way to learn earning, saving, responsibility, and progress.
            </p>
            <p className="mt-4 max-w-xl text-base leading-7 text-[#8a9aa3]">
              As life becomes more complex, First Savvy is designed to grow with you.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/login?signup=1" className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2f9fc0] px-6 py-3.5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-[#2385a4]">
                Get Started for Free <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#how-it-works" className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#c7ced0] px-6 py-3.5 text-sm font-bold text-[#60717d] transition hover:border-[#2f9fc0] hover:text-[#26384d]">
                See How It Works <ChevronDown className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Live Demo Dashboard Preview */}
      <section className="bg-[#26384d] px-6 py-16 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-6xl">
          <div className="mb-8 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-[#7bc7dc]">
                <span className="flex h-2 w-2"><span className="h-full w-full animate-ping rounded-full bg-[#7bc7dc] opacity-75" /></span>
                <span className="ml-1">Live Demo Sync</span>
              </div>
              <h2 className="mt-2 text-2xl font-bold text-white">The Miller Family</h2>
            </div>
            <span className="rounded-full border border-[#43586c] px-3 py-1 text-xs font-semibold text-[#a0bcc8]">Demo Data</span>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {/* Net Worth Card */}
            <div className="rounded-xl border border-[#3a526a] bg-[#30485d] p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#a0bcc8]"><TrendingUp className="h-4 w-4 text-[#7bc7dc]" /> Total Net Worth</div>
              <div className="mt-4 text-3xl font-bold text-white">$487,200</div>
              <div className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[#7bc7dc]"><ArrowUpRight className="h-3.5 w-3.5" /> +3.2% this month</div>
            </div>
            {/* Budget Card */}
            <div className="rounded-xl border border-[#3a526a] bg-[#30485d] p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#a0bcc8]"><Wallet className="h-4 w-4 text-[#7bc7dc]" /> August Spending</div>
              <div className="mt-4 text-3xl font-bold text-white">$2,450.00</div>
              <div className="mt-2 text-sm font-semibold text-[#a0bcc8]">budget left</div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#3a526a]"><div className="h-full w-[62%] rounded-full bg-[#7bc7dc]" /></div>
            </div>
            {/* Accounts Card */}
            <div className="rounded-xl border border-[#3a526a] bg-[#30485d] p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#a0bcc8]"><CreditCard className="h-4 w-4 text-[#7bc7dc]" /> Connected Accounts</div>
              <div className="mt-4 text-3xl font-bold text-white">7 Active</div>
              <div className="mt-2 text-sm font-semibold text-[#a0bcc8]">Plaid & Manual</div>
            </div>
          </div>

          {/* Recent Activity + Kid Space */}
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-[#3a526a] bg-[#30485d] p-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-sm font-bold text-white">Recent Household Activity</span>
                <span className="text-xs font-semibold text-[#7bc7dc]">View Banking →</span>
              </div>
              <div className="space-y-3">
                {[
                  { name: 'Acme Corp Bi-Weekly Salary', cat: 'Income', date: 'Today', amount: '+$4,750.00', positive: true },
                  { name: 'Whole Foods Market', cat: 'Groceries', date: 'Yesterday', amount: '-$164.50', positive: false },
                  { name: 'Rocket Mortgage Escrow', cat: 'Housing', date: 'Aug 18', amount: '-$2,450.00', positive: false },
                ].map((tx) => (
                  <div key={tx.name} className="flex items-center justify-between border-b border-[#3a526a] pb-3 last:border-0 last:pb-0">
                    <div>
                      <div className="text-sm font-semibold text-white">{tx.name}</div>
                      <div className="text-xs text-[#a0bcc8]">{tx.cat} • {tx.date}</div>
                    </div>
                    <div className={`text-sm font-bold ${tx.positive ? 'text-[#7bc7dc]' : 'text-[#dfb2aa]'}`}>{tx.amount}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#3a526a] bg-[#30485d] p-5">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#7bc7dc] text-sm font-bold text-[#26384d]">L</div>
                <div>
                  <div className="text-sm font-bold text-white">Leo's Kid Space</div>
                  <div className="text-xs text-[#a0bcc8]">Supervised Learning</div>
                </div>
                <div className="ml-auto flex items-center gap-1 text-lg font-bold text-[#fbbf24]"><Star className="h-4 w-4 fill-current" /> 42</div>
              </div>
              <div className="space-y-2.5">
                {[
                  { task: "Feed & Walk Dog", stars: 3 },
                  { task: "Math Homework", stars: 4 },
                ].map((item) => (
                  <div key={item.task} className="flex items-center justify-between rounded-lg bg-[#26384d] px-3 py-2.5">
                    <span className="text-sm text-white">{item.task}</span>
                    <span className="text-sm font-semibold text-[#fbbf24]">+{item.stars} ⭐</span>
                  </div>
                ))}
                <div className="rounded-lg bg-[#26384d] px-3 py-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-white">Goal: Mountain Bike</span>
                    <span className="text-[#a0bcc8]">42 / 80 ⭐</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#3a526a]"><div className="h-full w-[52%] rounded-full bg-[#fbbf24]" /></div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-[#3a526a] bg-[#30485d] p-5 text-center">
            <p className="text-sm font-semibold text-[#a0bcc8]">Separate Access. Same Family.</p>
            <p className="mt-1 text-sm text-[#7a96a3]">Kids see their tasks and goals. Adult banking, transactions, and net worth remain strictly protected.</p>
          </div>
        </div>
      </section>

      {/* Stats Bar */}
      <section className="border-b border-[#e0ddd5] bg-[#f7f5f0] px-6 py-12 lg:px-8">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="text-center">
              <div className="text-3xl font-bold text-[#26384d] lg:text-4xl">{s.value}</div>
              <div className="mt-1.5 text-xs font-semibold uppercase tracking-wide text-[#8a9aa3]">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Connected Money */}
      <section className="px-6 py-20 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-4xl text-center">
          <p className="mb-4 text-sm font-bold uppercase tracking-[0.18em] text-[#2f9fc0]">Money is connected</p>
          <h2 className="text-3xl font-bold leading-tight tracking-[-0.05em] text-[#26384d] sm:text-5xl">
            Your financial tools should be too.
          </h2>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-[#60717d]">
            A task completed by your child, an allowance earned, a bill coming due, a balance growing, and a financial goal getting closer may look like separate moments. First Savvy brings them into a more connected financial experience.
          </p>
        </div>
      </section>

      {/* Learn / Manage / Grow */}
      <section className="bg-[#26384d] px-6 py-20 text-white lg:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mb-14 text-center">
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-[#7bc7dc]">The First Savvy Way</p>
            <h2 className="text-3xl font-bold leading-tight tracking-[-0.05em] sm:text-5xl">
              More than tracking money.<br />Learn it. Manage it. Grow it.
            </h2>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {pillars.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-[#3a526a] bg-[#30485d] p-7">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#7bc7dc] text-[#26384d]"><Icon className="h-6 w-6" /></div>
                <h3 className="mt-6 text-xl font-bold">{title}</h3>
                <p className="mt-3 text-sm leading-7 text-[#b9c8d1]">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Personal Finance */}
      <section id="personal" className="px-6 py-20 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-center">
            <div>
              <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-[#2f9fc0]">Personal Finance</p>
              <h2 className="text-3xl font-bold leading-tight tracking-[-0.05em] text-[#26384d] sm:text-4xl">
                Now look at the bigger picture. Know what your money is doing.
              </h2>
              <p className="mt-5 text-lg leading-8 text-[#60717d]">
                First Savvy brings accounts, transactions, budgets, recurring activity, and net worth into one organized view, helping you understand what came in, what went out, what is coming next, and how your overall financial position is changing.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {personalTabs.map((tab) => (
                  <span key={tab} className="rounded-full border border-[#c7ced0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#60717d]">{tab}</span>
                ))}
              </div>
              <Link to="/login?signup=1" className="mt-8 inline-flex items-center gap-2 text-sm font-bold text-[#2f9fc0] transition hover:text-[#2385a4]">
                Explore Personal Finance <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <ProductShot image={dashboardShot} label="First Savvy personal finance dashboard" className="w-full" />
          </div>
        </div>
      </section>

      {/* One View */}
      <section className="bg-[#eef4f5] px-6 py-20 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:items-center">
            <ProductShot image={accountsShot} label="First Savvy accounts view showing all balances in one place" className="order-2 w-full lg:order-1" />
            <div className="order-1 lg:order-2">
              <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-[#2f9fc0]">Your Money, in One View</p>
              <h2 className="text-3xl font-bold leading-tight tracking-[-0.05em] text-[#26384d] sm:text-4xl">
                Stop checking five places to understand one financial picture. See where you stand.
              </h2>
              <p className="mt-5 text-lg leading-8 text-[#60717d]">
                Bring connected and manually managed accounts into one financial view. Review balances, organize transactions, identify recurring activity, and reduce repetitive financial organization without piecing everything together across different apps and spreadsheets.
              </p>
              <Link to="/login?signup=1" className="mt-8 inline-flex items-center gap-2 rounded-lg bg-[#26384d] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#2f9fc0]">
                See Your Financial Picture <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Built for Parents */}
      <section className="px-6 py-20 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-4xl text-center">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-[#2f9fc0]">Built for Parents Too</p>
          <h2 className="text-3xl font-bold leading-tight tracking-[-0.05em] text-[#26384d] sm:text-5xl">
            Their independence. Your visibility.
          </h2>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-[#60717d]">
            Children get a simpler financial experience designed around what matters to them, without gaining access to the parent's broader financial environment. Parents keep the visibility and control needed to guide the experience. Different access. Same family.
          </p>
          <div className="mt-8 inline-flex items-center gap-2 rounded-full border border-[#c7ced0] bg-white px-4 py-2 text-sm font-semibold text-[#60717d]">
            <ShieldCheck className="h-4 w-4 text-[#2f9fc0]" />
            COPPA-compliant parental consent workflow with audit trails and isolated permissions
          </div>
        </div>
      </section>

      {/* Family Experience */}
      <section id="family" className="bg-[#26384d] px-6 py-20 text-white lg:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-center">
            <div>
              <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-[#7bc7dc]">Family Experience</p>
              <h2 className="text-3xl font-bold leading-tight tracking-[-0.05em] sm:text-4xl">
                Money habits start before the first paycheck. Let kids learn by doing.
              </h2>
              <p className="mt-5 text-lg leading-8 text-[#c9d5dc]">
                First Savvy gives children a supervised way to build real money skills through everyday responsibility. It starts with stars. Kids complete tasks, earn rewards, receive allowances, save toward goals, and gradually begin understanding the relationship between responsibility and money. Parents stay connected with control over profiles, tasks, allowances, rewards, permissions, and approvals.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {familyTabs.map((tab) => (
                  <span key={tab} className="rounded-full border border-[#43586c] bg-[#30485d] px-3.5 py-1.5 text-xs font-semibold text-[#a0bcc8]">{tab}</span>
                ))}
              </div>
              <Link to="/login?signup=1" className="mt-8 inline-flex items-center gap-2 text-sm font-bold text-[#7bc7dc] transition hover:text-[#a0d8e8]">
                Explore Family <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <ProductShot image={bankingShot} label="First Savvy family account setup and management" className="w-full" />
          </div>
        </div>
      </section>

      {/* See More Than a Balance */}
      <section className="px-6 py-20 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-4xl text-center">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-[#2f9fc0]">See More Than a Balance</p>
          <h2 className="text-3xl font-bold leading-tight tracking-[-0.05em] text-[#26384d] sm:text-5xl">
            Your balance is not your financial position. See the number behind the numbers.
          </h2>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-[#60717d]">
            First Savvy brings assets and liabilities together so you can understand your net worth and follow how your financial position changes over time. Budgeting adds context by showing how what you planned compares with what actually happened. Your financial calendar helps you see recurring bills, income, and important dates before they arrive.
          </p>
          <p className="mt-6 text-lg font-semibold text-[#26384d]">Know where you stand. See what comes next.</p>
        </div>
      </section>

      {/* Built to Grow */}
      <section className="bg-[#eef4f5] px-6 py-20 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-4xl text-center">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-[#2f9fc0]">Built to Grow With You</p>
          <h2 className="text-3xl font-bold leading-tight tracking-[-0.05em] text-[#26384d] sm:text-5xl">
            Your financial life evolves. First Savvy is designed to grow with it.
          </h2>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-[#60717d]">
            What begins with a child earning their first stars can grow into a deeper understanding of money, greater clarity around personal finances, increasingly complex financial lives, and eventually the decisions surrounding what you build and leave behind.
          </p>
          <p className="mt-6 text-xl font-bold text-[#2f9fc0]">From stars to legacy.</p>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="px-6 py-20 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mb-14 text-center">
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-[#2f9fc0]">How First Savvy Works</p>
            <h2 className="text-3xl font-bold leading-tight tracking-[-0.05em] text-[#26384d] sm:text-5xl">
              From first stars to lifelong financial clarity
            </h2>
            <p className="mt-4 text-base text-[#8a9aa3]">A seamless 5-step journey that brings your family money habits and personal financial management into one place.</p>
          </div>

          {/* Step indicators */}
          <div className="mb-10 flex items-center justify-center gap-2">
            {steps.map((s) => (
              <button
                key={s.step}
                onClick={() => setActiveStep(s.step)}
                className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold transition ${
                  activeStep === s.step ? 'bg-[#2f9fc0] text-white' : 'bg-[#e0ddd5] text-[#8a9aa3] hover:bg-[#d0dcd]'
                }`}
              >
                {s.step}
              </button>
            ))}
          </div>

          <div className="mx-auto max-w-2xl rounded-2xl border border-[#e0ddd5] bg-white p-8 lg:p-10">
            <div className="mb-2 text-xs font-bold uppercase tracking-wide text-[#2f9fc0]">Step {activeStep} of 5 • Ready in minutes</div>
            {steps.filter((s) => s.step === activeStep).map((s) => (
              <div key={s.step}>
                <h3 className="text-2xl font-bold text-[#26384d]">{s.title}</h3>
                <p className="mt-3 text-base leading-7 text-[#60717d]">{s.text}</p>
                <p className="mt-3 text-sm leading-6 text-[#8a9aa3]">{s.detail}</p>
              </div>
            ))}
            <div className="mt-6 flex justify-between">
              <button
                onClick={() => setActiveStep(Math.max(1, activeStep - 1))}
                disabled={activeStep === 1}
                className="rounded-lg border border-[#c7ced0] px-4 py-2 text-sm font-semibold text-[#60717d] transition hover:border-[#2f9fc0] disabled:opacity-40"
              >
                Previous
              </button>
              <button
                onClick={() => setActiveStep(Math.min(5, activeStep + 1))}
                disabled={activeStep === 5}
                className="rounded-lg bg-[#26384d] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#2f9fc0] disabled:opacity-40"
              >
                Next Step
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-[#eef4f5] px-6 py-20 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-3xl">
          <div className="mb-12 text-center">
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-[#2f9fc0]">Platform FAQs</p>
            <h2 className="text-3xl font-bold tracking-[-0.05em] text-[#26384d] sm:text-4xl">Frequently Asked Questions</h2>
          </div>
          <div className="space-y-3">
            {faqs.map((faq, i) => (
              <div key={i} className="overflow-hidden rounded-xl border border-[#d8e0e4] bg-white">
                <button
                  onClick={() => setOpenFaq(openFaq === i ? -1 : i)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left"
                >
                  <span className="text-base font-bold text-[#26384d]">{faq.q}</span>
                  <ChevronDown className={`h-5 w-5 shrink-0 text-[#2f9fc0] transition ${openFaq === i ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === i && (
                  <div className="px-5 pb-5 text-sm leading-7 text-[#60717d]">{faq.a}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Early Access CTA */}
      <section className="px-6 py-20 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-4xl rounded-3xl bg-[#26384d] px-8 py-14 text-center text-white lg:px-16 lg:py-20">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-[#7bc7dc]">Early Access</p>
          <h2 className="text-3xl font-bold leading-tight tracking-[-0.05em] sm:text-4xl">
            First Savvy is entering its first chapter. Be early enough to help shape the next one.
          </h2>
          <p className="mt-5 max-w-2xl text-base leading-7 text-[#c9d5dc]">
            We're opening First Savvy to an initial group of users as we refine the experience around real families and real financial lives. How early users experience the platform, what they return to, and the feedback they share will help guide how First Savvy continues to evolve.
          </p>
          <Link to="/login?signup=1" className="mt-8 inline-flex items-center gap-2 rounded-lg bg-[#2f9fc0] px-6 py-3.5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-[#2385a4]">
            Get Started for Free <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#3a526a] bg-[#26384d] px-6 py-10 lg:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <img src={logoAsset} alt="First Savvy crest" className="h-10 w-10 rounded-lg object-cover" />
            <div className="flex flex-col leading-none">
              <span className="text-lg font-bold text-white">First Savvy</span>
              <span className="text-[10px] font-medium tracking-wide text-[#7a96a3]">Stars To Legacy</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-sm text-[#a0bcc8]">
            <span className="inline-flex items-center gap-2"><LockKeyhole className="h-4 w-4 text-[#7bc7dc]" /> Your family's data stays yours</span>
            <Link to="/privacy" className="font-semibold transition hover:text-white">Privacy Policy</Link>
            <Link to="/login" className="font-semibold transition hover:text-white">Log In</Link>
            <Link to="/login?signup=1" className="font-semibold transition hover:text-white">Get Started</Link>
          </div>
        </div>
        <div className="mx-auto mt-6 max-w-6xl text-xs text-[#5a7a8a]">
          © {new Date().getFullYear()} First Savvy. All rights reserved.
        </div>
      </footer>
    </main>
  );
}


export { HomeRoute }