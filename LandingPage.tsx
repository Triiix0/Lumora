import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Hero3DCanvas } from '@/components/Hero3DCanvas';
import { HeroPointCloud } from '@/components/HeroPointCloud';
import { LumoraFilmModal } from '@/components/LumoraFilmModal';
import { LumoraLogo } from '@/components/LumoraLogo';
import { ScanForm } from '@/components/ScanForm';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

const MODULE_PREVIEWS = {
  contrast: {
    title: 'Color Contrast Diagnostics',
    subtitle: 'Measured sRGB luminance pairs across visible DOM text',
    rows: [
      { target: 'button.submit-btn', detail: '3.21:1 vs 4.5:1 min', fix: '#FAFAFA', pass: false },
      { target: 'nav a.nav-link', detail: '14.8:1 vs 4.5:1 min', fix: '#E4E4E7', pass: true },
      { target: 'footer .legal-note', detail: '3.95:1 vs 4.5:1 min', fix: '#A1A1AA', pass: false },
    ],
    codeBefore: 'color: #52525B; /* 2.74:1 on #111114 */',
    codeAfter: 'color: #FAFAFA; /* 18.2:1 on #111114 */',
  },
  keyboard: {
    title: 'Keyboard & Focus Order',
    subtitle: 'Tab stops, skip navigation, and focus outline verification',
    rows: [
      { target: 'a.skip-main', detail: 'Stop 1 · tabindex 0', fix: 'Outline visible', pass: true },
      { target: 'button#menu-toggle', detail: 'Stop 2 · tabindex 0', fix: 'Outline visible', pass: true },
      { target: 'div.custom-card', detail: 'Stop 3 · tabindex 4', fix: 'Remove positive index', pass: false },
    ],
    codeBefore: '<div role="button" tabindex="4">Open filter</div>',
    codeAfter: '<button type="button">Open filter</button>',
  },
  viewports: {
    title: 'Cross-Viewport Verification',
    subtitle: 'Evaluated at 1440px Desktop, 768px Tablet, and 390px Mobile',
    rows: [
      { target: 'Desktop 1440 x 900', detail: 'scrollWidth 1440px', fix: '0 overflow', pass: true },
      { target: 'Tablet 768 x 1024', detail: 'scrollWidth 768px', fix: '0 small targets', pass: true },
      { target: 'Mobile 390 x 844', detail: 'scrollWidth 418px', fix: 'Fix 28px overflow', pass: false },
    ],
    codeBefore: '.pricing-strip { min-width: 418px; }',
    codeAfter: '.pricing-strip { width: 100%; max-width: 418px; }',
  },
  performance: {
    title: 'Performance & Security Signals',
    subtitle: 'Navigation timing, blocking scripts, and transport headers',
    rows: [
      { target: 'Time to First Byte', detail: '142 ms response', fix: 'Within target', pass: true },
      { target: 'Content-Security-Policy', detail: 'Header missing', fix: 'Add CSP policy', pass: false },
      { target: 'Head Blocking Scripts', detail: '0 synchronous scripts', fix: 'All deferred', pass: true },
    ],
    codeBefore: '<script src="/analytics.js"></script>',
    codeAfter: '<script src="/analytics.js" defer></script>',
  },
} as const;

const STAGES = [
  {
    name: 'Render DOM',
    heading: 'Render the live\nbrowser tree',
    detail:
      'Headless Chromium executes client scripts and loads computed styles so hidden ARIA states and contrast pairs are measured accurately.',
    snippetTitle: 'Browser Session · 1440 x 900',
    snippetCode: 'status: 200 OK\ndomNodes: 418\ncomputedStyles: active\nscriptEvaluation: complete',
  },
  {
    name: 'Contrast & Keys',
    heading: 'Measure contrast\nand tab order',
    detail:
      'Every text node is checked against sRGB luminance thresholds while interactive controls are walked in real DOM focus sequence.',
    snippetTitle: 'Luminance & Focus Pass',
    snippetCode: 'contrastPairs: 16 checked\nadjustedHex: #FAFAFA\nfocusableControls: 24\npositiveTabindex: 0',
  },
  {
    name: 'Verify Viewports',
    heading: 'Test Desktop\ndown to phone',
    detail:
      'The rendered document resizes across 1440px, 768px, and 390px frames to catch horizontal scroll overflow and cramped tap targets.',
    snippetTitle: 'Viewport Geometry',
    snippetCode: 'Desktop 1440px: 0 overflow\nTablet 768px: 0 overflow\nMobile 390px: 0 overflow\nsmallTapTargets: 0',
  },
  {
    name: 'Export Patches',
    heading: 'Ship verified\ncode patches',
    detail:
      'Inspect selector-bound diffs, compare saved scans over time, and export Markdown fix checklists, HTML reports, or raw JSON.',
    snippetTitle: 'Exports Ready',
    snippetCode: 'lumora-report.json\nlumora-fix-plan.md\nlumora-report.html\ncomparison: enabled',
  },
] as const;

const FAQS = [
  {
    q: 'How does LUMORA scan live websites?',
    a: 'LUMORA launches a headless Chromium session, loads your target URL or pasted HTML, waits for rendered styles, and evaluates WCAG 2.1 rules, contrast ratios, tab focus order, viewport overflow, and HTTP security headers.',
  },
  {
    q: 'Are any features gated behind paid plans?',
    a: 'No. Every account receives full access to single-page scans, 5-page site crawls, contrast hex suggestions, keyboard order tracing, scan comparison, and JSON, Markdown, and HTML exports.',
  },
  {
    q: 'Can I audit an entire site instead of one URL?',
    a: 'Yes. Inside your workspace scanner, switch to Site Crawl to discover and audit up to five internal pages from the same origin in a single pass.',
  },
  {
    q: 'How does LUMORA compute suggested contrast colors?',
    a: 'When a foreground and background pair falls below 4.5:1 for normal text or 3:1 for large text, LUMORA adjusts luminance along the foreground color channel until it meets the WCAG threshold.',
  },
  {
    q: 'Can I compare two scans after fixing issues?',
    a: 'Yes. Open Scan History in your workspace, select any two saved audits, and compare score deltas, resolved rules, and newly introduced violations side by side.',
  },
  {
    q: 'Does scanning require browser extensions?',
    a: 'No extensions or client scripts are needed. Everything runs in the LUMORA backend service and saves straight to your workspace history.',
  },
] as const;

type ModuleKey = keyof typeof MODULE_PREVIEWS;

const EASE_EXPO = [0.16, 1, 0.3, 1] as const;

function TiltConsoleCard({ children }: { children: React.ReactNode }) {
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [5, -5]), { stiffness: 240, damping: 28 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-6, 6]), { stiffness: 240, damping: 28 });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / Math.max(1, r.width) - 0.5);
    my.set((e.clientY - r.top) / Math.max(1, r.height) - 0.5);
  };

  const handleLeave = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <div style={{ perspective: 1100 }} onPointerMove={handleMove} onPointerLeave={handleLeave}>
      <motion.div style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }}>
        {children}
      </motion.div>
    </div>
  );
}

export function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [filmOpen, setFilmOpen] = useState(false);
  const [middlePatched, setMiddlePatched] = useState(false);
  const [activeModule, setActiveModule] = useState<ModuleKey>('contrast');
  const [stageIndex, setStageIndex] = useState(0);

  const [ctaUrl, setCtaUrl] = useState('');
  const [ctaLoading, setCtaLoading] = useState(false);
  const [ctaError, setCtaError] = useState<string | null>(null);

  const heroRef = useRef<HTMLElement | null>(null);
  const scrollStageRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: pageProgress } = useScroll();
  const smoothPageProgress = useSpring(pageProgress, { stiffness: 220, damping: 32, restDelta: 0.001 });

  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroScale = useTransform(heroScroll, [0, 1], [1, 0.94]);
  const heroY = useTransform(heroScroll, [0, 1], [0, -48]);
  const heroOpacity = useTransform(heroScroll, [0, 0.85, 1], [1, 0.55, 0.25]);

  const { scrollYProgress } = useScroll({
    target: scrollStageRef,
    offset: ['start end', 'center center'],
  });
  const stageRotateX = useTransform(scrollYProgress, [0, 1], [6, 0]);
  const stageScale = useTransform(scrollYProgress, [0, 1], [0.95, 1]);
  const stageOpacity = useTransform(scrollYProgress, [0, 0.35, 1], [0.6, 0.92, 1]);
  const stageY = useTransform(scrollYProgress, [0, 1], [40, 0]);

  const modulePreview = MODULE_PREVIEWS[activeModule];
  const stage = STAGES[stageIndex] ?? STAGES[0];

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (id === 'scanner') {
      window.setTimeout(() => {
        const input = el.querySelector('input[type="url"], input[type="text"], input') as HTMLInputElement | null;
        input?.focus({ preventScroll: true });
      }, 420);
    }
  };

  const handleCtaSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCtaError(null);
    if (!ctaUrl.trim()) {
      setCtaError('Enter a website URL to inspect.');
      return;
    }
    setCtaLoading(true);
    try {
      const { report } = await api.runScan({ mode: 'url', url: ctaUrl });
      navigate(`/report/${report.id}`, { state: { report } });
    } catch (err) {
      setCtaError(err instanceof Error ? err.message : 'Unable to scan that URL.');
    } finally {
      setCtaLoading(false);
    }
  };

  return (
    <div className="relative min-h-[100svh] overflow-x-clip bg-[#09090B] text-[#FAFAFA]">
      {/* Fixed 3D cursor- and scroll-reactive spatial background */}
      <HeroPointCloud fixed />

      {/* Top scroll progress indicator */}
      <motion.div
        aria-hidden="true"
        className="fixed top-0 inset-x-0 z-40 h-[2px] origin-left bg-[#FACC15]"
        style={{ scaleX: smoothPageProgress }}
      />

      <header className="relative z-20">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8 h-20 flex items-center justify-between gap-4">
          <Link to="/" aria-label="LUMORA home">
            <LumoraLogo />
          </Link>

          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-7 text-[15px] text-[#E4E4E7]"
          >
            <a href="#scanner" className="hover:text-[#FACC15] transition-colors">
              Scanner
            </a>
            <a href="#lifecycle" className="hover:text-[#FACC15] transition-colors">
              Lifecycle
            </a>
            <a href="#modules" className="hover:text-[#FACC15] transition-colors">
              Modules
            </a>
            <a href="#workflow" className="hover:text-[#FACC15] transition-colors">
              Workflow
            </a>
            <a href="#questions" className="hover:text-[#FACC15] transition-colors">
              Questions
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={user ? '/workspace' : '/auth'}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-[#27272A] bg-[#09090B]/90 px-4 text-[14px] font-medium text-[#FAFAFA] hover:border-[#FACC15]/70 hover:bg-[#111114] transition-colors whitespace-nowrap"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#FACC15]" aria-hidden="true" />
              <span>{user ? 'Open Workspace' : 'Sign in'}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* Full-viewport centered Hero matching reference layout */}
        <section
          ref={heroRef}
          className="relative min-h-[calc(100svh-80px)] flex flex-col justify-between overflow-hidden px-4 sm:px-8 pt-10 pb-8"
        >
          <motion.div
            style={{ scale: heroScale, y: heroY, opacity: heroOpacity }}
            className="relative z-10 mx-auto my-auto flex w-full max-w-[820px] flex-col items-center text-center py-8"
          >
            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: EASE_EXPO }}
              className="font-display text-[44px] sm:text-[64px] lg:text-[76px] font-bold tracking-[-0.035em] leading-[1.03] text-[#FAFAFA]"
            >
              Audit live sites.
            </motion.h1>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.08, ease: EASE_EXPO }}
              className="mt-8 flex flex-wrap items-center justify-center gap-3"
            >
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                transition={{ duration: 0.14 }}
                onClick={() => scrollToSection('scanner')}
                className="inline-flex h-12 items-center gap-2.5 rounded-full bg-[#FACC15] px-6 text-[15px] font-semibold text-[#09090B] hover:bg-[#EAB308] transition-colors cursor-pointer"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#09090B]" aria-hidden="true" />
                <span>Audit Site</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                transition={{ duration: 0.14 }}
                onClick={() => scrollToSection('modules')}
                className="inline-flex h-12 items-center gap-2.5 rounded-full border border-[#27272A] bg-[#09090B]/85 px-6 text-[15px] font-medium text-[#FAFAFA] hover:border-[#FACC15]/70 hover:bg-[#111114] transition-colors cursor-pointer"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#FACC15]" aria-hidden="true" />
                <span>Explore Features</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                transition={{ duration: 0.14 }}
                onClick={() => setFilmOpen(true)}
                className="inline-flex h-12 items-center gap-2.5 rounded-full border border-[#27272A] bg-[#09090B]/85 px-6 text-[15px] font-medium text-[#FAFAFA] hover:border-[#FACC15]/70 hover:bg-[#111114] transition-colors cursor-pointer"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#E4E4E7]" aria-hidden="true" />
                <span>Watch the film · 40 s</span>
              </motion.button>
            </motion.div>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.16, ease: EASE_EXPO }}
              className="mt-6 max-w-[54ch] text-[15px] sm:text-[16px] leading-[1.6] text-[#A1A1AA]"
            >
              Inspect WCAG 2.1 compliance, color contrast, keyboard order, and viewports in headless Chromium.
            </motion.p>
          </motion.div>

          <div className="relative z-10 mx-auto w-full max-w-[1200px] flex flex-wrap items-end justify-between gap-4 pt-4">
            <div className="text-[13px] text-[#71717A] leading-snug">
              <div>Headless Chromium accessibility engine</div>
              <div className="text-[#A1A1AA]">LUMORA LIVE AUDIT PLATFORM</div>
            </div>

            <div className="flex items-center gap-2" aria-label="Section quick jump">
              {[
                { id: 'scanner', label: 'Scanner', active: true },
                { id: 'lifecycle', label: 'Lifecycle', active: false },
                { id: 'modules', label: 'Modules', active: false },
                { id: 'workflow', label: 'Workflow', active: false },
                { id: 'questions', label: 'Questions', active: false },
                { id: 'cta', label: 'Launch', active: false },
              ].map((dot) => (
                <button
                  key={dot.id}
                  type="button"
                  aria-label={`Jump to ${dot.label}`}
                  onClick={() => scrollToSection(dot.id)}
                  className={`h-[3px] transition-colors cursor-pointer ${
                    dot.active
                      ? 'w-5 bg-[#FACC15]'
                      : 'w-4 bg-[#27272A] hover:bg-[#A1A1AA]'
                  }`}
                />
              ))}
            </div>
          </div>
        </section>

        {/* Scroll-interactive Stage: Live Audit Scanner + Interactive 3D Inspector */}
        <section id="scanner" ref={scrollStageRef} className="pt-8 pb-24 sm:pt-12 sm:pb-24">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-8" style={{ perspective: 1200 }}>
            <motion.div
              style={{
                rotateX: stageRotateX,
                scale: stageScale,
                opacity: stageOpacity,
                y: stageY,
                transformStyle: 'preserve-3d',
              }}
              className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-start"
            >
              <div className="lg:col-span-6 min-w-0 space-y-6">
                <div className="space-y-3">
                  <h2 className="font-display text-[32px] sm:text-[40px] font-bold tracking-[-0.025em] leading-[1.1] text-[#FAFAFA]">
                    Run an immediate scan
                  </h2>
                  <p className="text-[16px] leading-[1.6] text-[#A1A1AA] max-w-[50ch]">
                    Paste any live URL or raw HTML snippet to inspect real computed contrast pairs, keyboard tab sequence, and mobile overflow.
                  </p>
                </div>

                <div data-ui="true">
                  <div className="ui-panel p-4 sm:p-6">
                    <ScanForm
                      compact
                      onComplete={(report) => navigate(`/report/${report.id}`, { state: { report } })}
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 min-w-0">
                <Hero3DCanvas />
              </div>
            </motion.div>
          </div>
        </section>

        {/* Section 1: Showcase — Three states */}
        <section id="lifecycle" className="bg-[#111114]/80 py-20 sm:py-24">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-8 space-y-12">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.6, ease: EASE_EXPO }}
              className="lg:ml-[25%]"
            >
              <h2 className="text-[32px] lg:text-[40px] font-bold tracking-[-0.025em] leading-[1.12] text-[#FAFAFA]">
                Every issue, start to patch
              </h2>
            </motion.div>

            <div data-ui="true" className="space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.55, ease: EASE_EXPO }}
                className="grid lg:grid-cols-12 gap-4 items-center"
              >
                <div className="lg:col-span-3 min-w-0 lg:text-right text-[20px] font-medium text-[#A1A1AA]">
                  Detected
                </div>
                <div className="lg:col-span-7 min-w-0">
                  <div className="ui-panel p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-[16px] font-semibold text-[#FAFAFA]">
                        Primary CTA button below 4.5:1 contrast
                      </div>
                      <div className="text-[13px] text-[#A1A1AA] mt-1">
                        <code>button.checkout-cta</code> measured 2.74:1 on #111114
                      </div>
                    </div>
                    <span className="rounded px-2.5 py-1 text-[13px] font-semibold bg-[#F87171]/15 text-[#F87171]">
                      Critical
                    </span>
                  </div>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.55, delay: 0.08, ease: EASE_EXPO }}
                className="grid lg:grid-cols-12 gap-4 items-center"
              >
                <div className="lg:col-span-3 min-w-0 lg:text-right text-[20px] font-medium text-[#FACC15]">
                  Interactive
                </div>
                <div className="lg:col-span-7 min-w-0">
                  <div className="ui-panel p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-[16px] font-semibold text-[#FAFAFA]">
                        {middlePatched
                          ? 'Contrast patch verified at 18.2:1'
                          : 'Inspecting foreground #52525B on #111114'}
                      </div>
                      <div className="text-[13px] text-[#A1A1AA] mt-1">
                        <code>{middlePatched ? 'color: #FAFAFA;' : 'color: #52525B;'}</code>
                      </div>
                    </div>
                    <motion.button
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setMiddlePatched((p) => !p)}
                      className={`h-10 px-4 rounded text-[13px] font-semibold transition-colors ${
                        middlePatched
                          ? 'bg-[#18181B] text-[#FAFAFA] border border-[#27272A]'
                          : 'bg-[#FACC15] text-[#09090B] hover:bg-[#EAB308]'
                      }`}
                    >
                      {middlePatched ? 'Reset Demo' : 'Apply Patch'}
                    </motion.button>
                  </div>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.55, delay: 0.16, ease: EASE_EXPO }}
                className="grid lg:grid-cols-12 gap-4 items-center"
              >
                <div className="lg:col-span-3 min-w-0 lg:text-right text-[20px] font-medium text-[#A1A1AA]">
                  Verified
                </div>
                <div className="lg:col-span-7 min-w-0">
                  <div className="ui-panel p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-[16px] font-semibold text-[#FAFAFA]">
                        WCAG 1.4.3 passed across Desktop and Mobile
                      </div>
                      <div className="text-[13px] text-[#A1A1AA] mt-1">
                        Saved in audit history for before-and-after comparison
                      </div>
                    </div>
                    <span className="rounded px-2.5 py-1 text-[13px] font-semibold bg-[#18181B] text-[#FACC15]">
                      18.2:1 Pass
                    </span>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Section 2: Features — 3D-tilted Sticky Console + Live Controls */}
        <section id="modules" className="bg-[#09090B]/65 py-20 sm:py-24">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-8 grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-6 min-w-0 lg:sticky lg:top-16" data-ui="true">
              <TiltConsoleCard>
                <div className="ui-panel p-6 space-y-6">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeModule}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.22, ease: EASE_EXPO }}
                      className="space-y-6"
                    >
                      <div className="pb-4 ui-bottom-divider">
                        <h3 className="text-[20px] font-semibold text-[#FAFAFA]">
                          {modulePreview.title}
                        </h3>
                        <p className="text-[13px] text-[#A1A1AA] mt-1">
                          {modulePreview.subtitle}
                        </p>
                      </div>

                      <div className="ui-row-divider">
                        {modulePreview.rows.map((row) => (
                          <div
                            key={row.target}
                            className="py-3 flex flex-wrap items-center justify-between gap-3 text-[13px]"
                          >
                            <div>
                              <div className="font-medium text-[#FAFAFA]">{row.target}</div>
                              <div className="text-[#A1A1AA]">{row.detail}</div>
                            </div>
                            <span
                              className={`font-semibold ${
                                row.pass ? 'text-[#FACC15]' : 'text-[#FB923C]'
                              }`}
                            >
                              {row.fix}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="ui-panel-deep p-4 space-y-2 min-w-0">
                        <pre className="font-mono text-[13px] text-[#A1A1AA] overflow-x-auto whitespace-pre">
                          <code>{modulePreview.codeBefore}</code>
                        </pre>
                        <pre className="font-mono text-[13px] text-[#FACC15] overflow-x-auto whitespace-pre">
                          <code>{modulePreview.codeAfter}</code>
                        </pre>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </TiltConsoleCard>
            </div>

            <div className="lg:col-span-6 min-w-0 space-y-12">
              <h2 className="text-[32px] lg:text-[40px] font-bold tracking-[-0.025em] leading-[1.1] text-[#FAFAFA]">
                Four live audit modules
              </h2>

              {[
                {
                  key: 'contrast' as const,
                  title: 'Color contrast with hex suggestions',
                  body: 'LUMORA inspects rendered text luminance against background layers and computes the closest passing color hex automatically.',
                  cta: 'Inspect contrast',
                },
                {
                  key: 'keyboard' as const,
                  title: 'Keyboard focus and tab sequence',
                  body: 'Walk interactive controls in DOM order to expose skip-link omissions, positive tabindex traps, and missing focus outlines.',
                  cta: 'Inspect focus trace',
                },
                {
                  key: 'viewports' as const,
                  title: 'Desktop, tablet, and phone checks',
                  body: 'Verify horizontal overflow and tap target sizes across 1440px, 768px, and 390px viewports in one scan pass.',
                  cta: 'Inspect viewports',
                },
                {
                  key: 'performance' as const,
                  title: 'Performance and security headers',
                  body: 'Capture TTFB timing, render-blocking scripts, missing image dimensions, HTTPS status, CSP, and HSTS headers.',
                  cta: 'Inspect telemetry',
                },
              ].map((block) => {
                const selected = activeModule === block.key;
                return (
                  <motion.div
                    key={block.key}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.5, ease: EASE_EXPO }}
                    className="space-y-3"
                  >
                    <h3 className="text-[20px] font-semibold text-[#FAFAFA]">{block.title}</h3>
                    <p className="text-[16px] leading-[1.6] text-[#E4E4E7] max-w-[44ch]">
                      {block.body}
                    </p>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setActiveModule(block.key)}
                      className={`h-10 px-4 rounded text-[14px] font-medium transition-colors ${
                        selected
                          ? 'bg-[#FAFAFA] text-[#09090B]'
                          : 'bg-[#18181B] text-[#E4E4E7] hover:bg-[#27272A]'
                      }`}
                    >
                      {selected ? 'Active in console' : block.cta}
                    </motion.button>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 3: How it works — 4-Stop Interactive Stage Slider */}
        <section id="workflow" className="bg-[#111114]/80">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-8 py-20 sm:py-24 space-y-12">
            <div className="grid lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 min-w-0 space-y-4">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={stage.name}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.22, ease: EASE_EXPO }}
                    className="space-y-4"
                  >
                    <h2 className="text-[32px] lg:text-[40px] font-bold tracking-[-0.025em] leading-[1.1] text-[#FAFAFA] whitespace-pre-line">
                      {stage.heading}
                    </h2>
                    <p className="text-[16px] leading-[1.6] text-[#E4E4E7] max-w-[46ch]">
                      {stage.detail}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="lg:col-span-6 min-w-0" data-ui="true">
                <TiltConsoleCard>
                  <div className="ui-panel p-6 bg-[#18181B] min-h-[224px] flex flex-col justify-between space-y-4">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-semibold text-[#FAFAFA]">{stage.snippetTitle}</span>
                      <span className="text-[#FACC15] font-medium tabular-nums">
                        Stage {stageIndex + 1} of {STAGES.length}
                      </span>
                    </div>
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={stage.name}
                        initial={{ opacity: 0, rotateX: 8, y: 6 }}
                        animate={{ opacity: 1, rotateX: 0, y: 0 }}
                        exit={{ opacity: 0, rotateX: -8, y: -6 }}
                        transition={{ duration: 0.22, ease: EASE_EXPO }}
                        className="ui-panel-deep p-4 min-w-0"
                      >
                        <pre className="font-mono text-[13px] text-[#FAFAFA] overflow-x-auto whitespace-pre">
                          <code>{stage.snippetCode}</code>
                        </pre>
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </TiltConsoleCard>
              </div>
            </div>

            <div className="space-y-4 pt-4">
              <label htmlFor="lumora-stage-slider" className="sr-only">
                Inspect workflow stage
              </label>
              <input
                id="lumora-stage-slider"
                type="range"
                min={0}
                max={STAGES.length - 1}
                step={1}
                value={stageIndex}
                onChange={(e) => setStageIndex(Number(e.target.value))}
                className="lumora-range"
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {STAGES.map((item, idx) => (
                  <motion.button
                    key={item.name}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setStageIndex(idx)}
                    className={`text-left text-[16px] font-medium transition-colors ${
                      idx === stageIndex
                        ? 'text-[#FACC15]'
                        : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
                    }`}
                  >
                    {item.name}
                  </motion.button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: FAQ */}
        <section id="questions" className="bg-[#09090B]/65 py-20 sm:py-24">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-8 grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-4 min-w-0 lg:sticky lg:top-24">
              <h2 className="text-[32px] lg:text-[40px] font-bold tracking-[-0.025em] leading-[1.1] text-[#FAFAFA]">
                Questions on the audit
              </h2>
            </div>

            <div className="lg:col-span-8 min-w-0 space-y-2">
              {FAQS.map((item, idx) => (
                <details
                  key={item.q}
                  name="lumora-faq"
                  open={idx === 0}
                  className="faq-tile rounded bg-[#111114] text-[#FAFAFA] transition-colors"
                >
                  <summary className="px-6 py-5 flex items-center justify-between gap-4 cursor-pointer text-[18px] sm:text-[20px] font-semibold">
                    <span>{item.q}</span>
                    <span className="relative h-4 w-4 shrink-0" aria-hidden="true">
                      <span className="faq-plus-h absolute left-0 top-1/2 -translate-y-1/2 h-[2px] w-4" />
                      <span className="faq-plus-v absolute top-0 left-1/2 -translate-x-1/2 w-[2px] h-4" />
                    </span>
                  </summary>
                  <div className="faq-answer px-6 pb-5 text-[16px] leading-[1.6] text-[#E4E4E7] max-w-[54ch]">
                    {item.a}
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Section 5: Bottom Audit CTA — One main yellow button */}
        <section id="cta" className="bg-[#111114]/80 py-20 sm:py-24">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-8 space-y-6">
            <h2 className="text-[32px] lg:text-[40px] font-bold tracking-[-0.025em] leading-[1.15] text-[#FAFAFA]">
              Run a full audit now
            </h2>

            <form
              onSubmit={handleCtaSubmit}
              className="flex flex-col sm:flex-row sm:items-center gap-3 max-w-[720px]"
            >
              <label htmlFor="cta-url-field" className="sr-only">
                Website URL to audit
              </label>
              <input
                id="cta-url-field"
                type="text"
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="https://your-product.com"
                disabled={ctaLoading}
                className="w-full sm:flex-1 h-12 rounded border border-[#27272A] bg-[#09090B] px-4 text-[16px] text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#FACC15] focus:outline-none"
              />
              <motion.button
                type="submit"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                disabled={ctaLoading}
                className="h-12 inline-flex items-center justify-center gap-2 rounded bg-[#FACC15] px-6 text-[16px] font-semibold text-[#09090B] hover:bg-[#EAB308] transition-colors shrink-0 disabled:opacity-60"
              >
                {ctaLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                {ctaLoading ? 'Scanning...' : 'Inspect site'}
              </motion.button>
            </form>

            {ctaError ? (
              <p role="alert" className="text-[13px] text-[#FCA5A5]">
                {ctaError}
              </p>
            ) : (
              <p className="text-[16px] text-[#A1A1AA]">
                Opens a live WCAG 2.1, contrast, keyboard, viewport, and security report in seconds.
              </p>
            )}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 bg-[#09090B]/80 py-8">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-8 space-y-2">
          <div className="grid grid-cols-2 md:grid-cols-12 gap-2">
            <div className="col-span-2 md:col-span-5 rounded bg-[#111114] p-6 flex flex-col justify-between gap-4 md:min-h-[168px]">
              <p className="text-[20px] font-semibold text-[#FAFAFA]">
                See clearly. Build access.
              </p>
              <p className="text-[13px] text-[#A1A1AA]">
                LUMORA Accessibility Intelligence Platform
              </p>
            </div>

            <div className="col-span-1 md:col-span-3 rounded bg-[#111114] p-6 flex flex-col justify-between gap-4 md:min-h-[168px]">
              <span className="text-[13px] text-[#A1A1AA]">Navigation</span>
              <div className="flex flex-col gap-2 text-[16px] text-[#FAFAFA]">
                <a href="#lifecycle" className="hover:text-[#FACC15]">
                  Lifecycle
                </a>
                <a href="#modules" className="hover:text-[#FACC15]">
                  Modules
                </a>
                <a href="#workflow" className="hover:text-[#FACC15]">
                  Workflow
                </a>
              </div>
            </div>

            <div className="col-span-1 md:col-span-4 rounded bg-[#111114] p-6 flex flex-col justify-between gap-4 md:min-h-[168px]">
              <span className="text-[13px] text-[#A1A1AA]">Workspace</span>
              <div className="flex flex-col gap-2 text-[16px] text-[#FAFAFA]">
                <Link to="/auth" className="hover:text-[#FACC15]">
                  Sign in
                </Link>
                <Link to="/auth?mode=register" className="hover:text-[#FACC15]">
                  Create workspace
                </Link>
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-12 gap-2">
            <div className="md:col-span-8 rounded bg-[#111114] p-6 sm:p-8 flex items-center">
              <span className="font-display text-[44px] sm:text-[56px] lg:text-[64px] font-bold tracking-[0.08em] leading-none text-[#FAFAFA]">
                LUMORA
              </span>
            </div>

            <Link
              to={user ? '/workspace' : '/auth?mode=register'}
              className="md:col-span-4 rounded bg-[#FACC15] text-[#09090B] p-6 sm:p-8 flex flex-col justify-between min-h-[144px] hover:bg-[#EAB308] transition-colors"
            >
              <span className="text-[20px] font-semibold leading-tight">
                {user ? 'Open your workspace' : 'Launch your workspace'}
              </span>
              <span className="inline-flex justify-end">
                <ArrowRight className="h-7 w-7" strokeWidth={2.2} />
              </span>
            </Link>
          </div>
        </div>
      </footer>

      <LumoraFilmModal open={filmOpen} onClose={() => setFilmOpen(false)} />
    </div>
  );
}
