import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  XCircle,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { LumoraLogo } from '@/components/LumoraLogo';
import { ScoreRing } from '@/components/ScoreRing';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import type { AuditCheck, ImpactLevel, ScanReport } from '@/types';

type ReportTab = 'issues' | 'contrast' | 'keyboard' | 'viewports' | 'checks' | 'passed';
type ImpactFilter = 'all' | ImpactLevel;

const IMPACT_STYLES: Record<ImpactLevel, string> = {
  critical: 'bg-[#F87171]/15 text-[#F87171]',
  serious: 'bg-[#FB923C]/15 text-[#FB923C]',
  moderate: 'bg-[#FACC15]/15 text-[#FACC15]',
  minor: 'bg-[#E4E4E7]/15 text-[#E4E4E7]',
};

function StatusBadge({ status }: { status: AuditCheck['status'] }) {
  if (status === 'pass') {
    return (
      <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#FACC15]">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Pass
      </span>
    );
  }
  if (status === 'warn') {
    return (
      <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#FB923C]">
        <AlertTriangle className="h-3.5 w-3.5" />
        Warning
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#F87171]">
      <XCircle className="h-3.5 w-3.5" />
      Fail
    </span>
  );
}

function CopyButton({ text, label = 'Copy patch' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard write unavailable in non-secure contexts
    }
  };

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      onClick={handleCopy}
      className="inline-flex items-center gap-1 text-[13px] font-medium text-[#FAFAFA] hover:text-[#FACC15]"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-[#FACC15]" />
          Copied
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          {label}
        </>
      )}
    </motion.button>
  );
}

export function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const { user } = useAuth();
  const stateReport = (location.state as { report?: ScanReport } | null)?.report;

  const [report, setReport] = useState<ScanReport | null>(
    stateReport && stateReport.id === id ? stateReport : null
  );
  const [loading, setLoading] = useState(!report);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ReportTab>('issues');
  const [impactFilter, setImpactFilter] = useState<ImpactFilter>('all');

  useEffect(() => {
    if (!id) return;
    if (report && report.id === id) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    api
      .getScan(id)
      .then((res) => {
        if (active) {
          setReport(res.report);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load scan report.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, report]);

  const wrapLayout = (content: ReactNode) => {
    if (user) {
      return <AppShell>{content}</AppShell>;
    }
    return (
      <div className="min-h-[100svh] bg-[#09090B] text-[#FAFAFA]">
        <header className="border-b border-[#27272A]">
          <div className="mx-auto max-w-[1220px] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
            <Link to="/" aria-label="LUMORA home">
              <LumoraLogo />
            </Link>
            <div className="flex items-center gap-4">
              <Link to="/" className="text-[14px] text-[#A1A1AA] hover:text-[#FAFAFA]">
                New scan
              </Link>
              <Link
                to="/auth"
                className="inline-flex h-10 items-center rounded bg-[#FACC15] px-4 text-[14px] font-semibold text-[#09090B] hover:bg-[#EAB308]"
              >
                Sign in to save history
              </Link>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1220px] px-4 sm:px-8 py-6 sm:py-8">{content}</main>
      </div>
    );
  };

  if (loading) {
    return wrapLayout(
      <div className="rounded border border-[#27272A] bg-[#111114] p-8 text-[14px] text-[#A1A1AA]">
        Loading audit report...
      </div>
    );
  }

  if (error || !report) {
    return wrapLayout(
      <div className="rounded border border-[#27272A] bg-[#111114] p-8 space-y-4">
        <h1 className="text-[20px] font-semibold text-[#FAFAFA]">Report unavailable</h1>
        <p className="text-[14px] text-[#A1A1AA]">{error ?? 'Scan report could not be found.'}</p>
        <Link
          to={user ? '/workspace' : '/'}
          className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#FACC15] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Return to scanner
        </Link>
      </div>
    );
  }

  const filteredViolations =
    impactFilter === 'all'
      ? report.violations
      : report.violations.filter((v) => v.impact === impactFilter);

  const findingText =
    report.summary.totalIssues === 0
      ? `0 WCAG violations detected across ${report.domNodes} DOM nodes.`
      : `${report.summary.critical} critical and ${report.summary.serious} serious rules across ${report.summary.totalNodes} elements need remediation.`;

  const contrastSamples = report.contrastChecks ?? [];
  const performanceChecks = report.performanceChecks ?? [];
  const keyboardAudit = report.keyboardAudit;

  return wrapLayout(
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          <Link
            to={user ? '/workspace' : '/'}
            className="inline-flex items-center gap-1.5 text-[13px] text-[#A1A1AA] hover:text-[#FAFAFA]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {user ? 'Back to Scanner' : 'Run another scan'}
          </Link>
          <h1 className="text-[24px] font-bold text-[#FAFAFA] break-all">{report.target}</h1>
          <p className="text-[13px] text-[#A1A1AA]">
            {findingText} Scanned {new Date(report.scannedAt).toLocaleString()} (
            <span className="tabular-nums">{report.durationMs} ms</span>)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={`/api/scans/${encodeURIComponent(report.id)}/export?format=json`}
            className="inline-flex h-10 items-center gap-1.5 rounded border border-[#27272A] bg-[#111114] px-3.5 text-[13px] font-medium text-[#FAFAFA] hover:bg-[#18181B] transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </a>
          <a
            href={`/api/scans/${encodeURIComponent(report.id)}/export?format=md`}
            className="inline-flex h-10 items-center gap-1.5 rounded border border-[#27272A] bg-[#111114] px-3.5 text-[13px] font-medium text-[#FAFAFA] hover:bg-[#18181B] transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Fix Plan (.md)
          </a>
          <motion.a
            whileTap={{ scale: 0.97 }}
            href={`/api/scans/${encodeURIComponent(report.id)}/export?format=html`}
            className="inline-flex h-10 items-center gap-1.5 rounded bg-[#FACC15] px-4 text-[13px] font-semibold text-[#09090B] hover:bg-[#EAB308] transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Export HTML
          </motion.a>
        </div>
      </div>

      <section className="grid lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-5 rounded border border-[#27272A] bg-[#111114] p-6 flex items-center gap-6">
          <ScoreRing score={report.score} size={96} label="Overall audit score" />
          <div className="flex-1 space-y-2 text-[13px]">
            {[
              { label: 'Accessibility', value: report.categoryScores.accessibility },
              { label: 'Structure', value: report.categoryScores.structure },
              { label: 'Responsive', value: report.categoryScores.responsive },
              { label: 'Security', value: report.categoryScores.security },
              { label: 'Performance', value: report.categoryScores.performance ?? 100 },
            ].map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[#A1A1AA]">{item.label}</span>
                  <span className="font-medium text-[#FAFAFA] tabular-nums">{item.value}</span>
                </div>
                <div className="h-1.5 bg-[#09090B] overflow-hidden">
                  <div
                    className="h-full bg-[#FACC15]"
                    style={{ width: `${item.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 rounded border border-[#27272A] bg-[#111114] grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#27272A] overflow-hidden">
          {[
            { key: 'all' as const, label: 'All Issues', value: report.summary.totalIssues, color: '#FAFAFA' },
            { key: 'critical' as const, label: 'Critical', value: report.summary.critical, color: '#F87171' },
            { key: 'serious' as const, label: 'Serious', value: report.summary.serious, color: '#FB923C' },
            { key: 'moderate' as const, label: 'Moderate', value: report.summary.moderate, color: '#FACC15' },
            { key: 'minor' as const, label: 'Minor', value: report.summary.minor, color: '#E4E4E7' },
          ].map((item) => {
            const active = impactFilter === item.key && activeTab === 'issues';
            return (
              <motion.button
                key={item.key}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  setActiveTab('issues');
                  setImpactFilter(item.key);
                }}
                className={`p-4 text-left flex flex-col justify-between transition-colors ${
                  active ? 'bg-[#18181B]' : 'hover:bg-[#18181B]/60'
                }`}
              >
                <span className="text-[13px] text-[#A1A1AA]">{item.label}</span>
                <span
                  className="text-[28px] font-semibold tabular-nums mt-2"
                  style={{ color: item.color }}
                >
                  {item.value}
                </span>
              </motion.button>
            );
          })}
        </div>
      </section>

      <div className="border-b border-[#27272A] flex items-center gap-6 overflow-x-auto">
        {[
          { key: 'issues' as const, label: `Issues & Code Fixes (${report.summary.totalIssues})` },
          { key: 'contrast' as const, label: `Color Contrast (${contrastSamples.length})` },
          { key: 'keyboard' as const, label: 'Keyboard & Focus' },
          { key: 'viewports' as const, label: `Viewports (${report.viewports.length})` },
          { key: 'checks' as const, label: 'Performance & Security' },
          { key: 'passed' as const, label: `Passed Rules (${report.summary.passedRules})` },
        ].map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`relative pb-3 text-[14px] whitespace-nowrap transition-colors ${
                active ? 'text-[#FAFAFA] font-medium' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              {tab.label}
              {active && (
                <motion.span
                  layoutId="report-tab-indicator"
                  transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                  className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#FACC15]"
                />
              )}
            </button>
          );
        })}
      </div>

      {activeTab === 'issues' && (
        <section className="space-y-4">
          {filteredViolations.length === 0 ? (
            <div className="rounded border border-[#27272A] bg-[#111114] p-8 text-center space-y-2">
              <CheckCircle2 className="h-6 w-6 text-[#FACC15] mx-auto" />
              <h2 className="text-[16px] font-semibold text-[#FAFAFA]">
                No violations in this severity filter
              </h2>
              <p className="text-[14px] text-[#A1A1AA]">
                {impactFilter === 'all'
                  ? 'All evaluated automated WCAG checks passed on this target.'
                  : 'Switch the severity filter above to inspect other rule findings.'}
              </p>
            </div>
          ) : (
            filteredViolations.map((violation) => (
              <article
                key={violation.id}
                className="rounded border border-[#27272A] bg-[#111114] overflow-hidden"
              >
                <div className="p-6 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[12px] font-semibold ${
                          IMPACT_STYLES[violation.impact]
                        }`}
                      >
                        {violation.impact}
                      </span>
                      <span className="rounded border border-[#27272A] px-2 py-0.5 text-[12px] font-medium text-[#E4E4E7]">
                        WCAG {violation.wcagLevel}
                      </span>
                      <code className="font-mono text-[13px] text-[#A1A1AA]">{violation.id}</code>
                    </div>

                    <a
                      href={violation.referenceUrl || 'https://www.w3.org/WAI/WCAG21/quickref/'}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[13px] text-[#A1A1AA] hover:text-[#FACC15]"
                    >
                      WCAG spec
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>

                  <h2 className="text-[16px] font-semibold text-[#FAFAFA]">{violation.title}</h2>
                  <p className="text-[14px] text-[#A1A1AA]">{violation.description}</p>
                </div>

                <div className="divide-y divide-[#27272A] border-t border-[#27272A]">
                  {violation.nodes.map((node, index) => (
                    <div key={`${violation.id}-${index}`} className="p-6 space-y-3 bg-[#0D0D10]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[13px] text-[#E4E4E7] break-all">
                          Selector:{' '}
                          <code className="font-mono text-[#FACC15]">{node.target}</code>
                        </div>
                        <CopyButton text={node.fix.after} />
                      </div>

                      <p className="text-[13px] text-[#A1A1AA]">{node.fix.summary}</p>

                      <div className="grid md:grid-cols-2 gap-3">
                        <div className="min-w-0 rounded border border-[#27272A] bg-[#050507] p-3">
                          <div className="text-[12px] text-[#A1A1AA] mb-1.5">Current markup</div>
                          <pre className="font-mono text-[13px] text-[#E4E4E7] overflow-x-auto whitespace-pre">
                            <code>{node.fix.before}</code>
                          </pre>
                        </div>
                        <div className="min-w-0 rounded border border-[#FACC15]/40 bg-[#050507] p-3">
                          <div className="text-[12px] text-[#FACC15] mb-1.5">
                            Recommended patch
                          </div>
                          <pre className="font-mono text-[13px] text-[#FAFAFA] overflow-x-auto whitespace-pre">
                            <code>{node.fix.after}</code>
                          </pre>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {activeTab === 'contrast' && (
        <section className="rounded border border-[#27272A] bg-[#111114] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#27272A] flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-[#FAFAFA]">
              Measured Foreground vs Background Contrast
            </h2>
            <span className="text-[13px] text-[#A1A1AA]">
              {contrastSamples.filter((c) => !c.passes).length} failing pairs detected
            </span>
          </div>

          {contrastSamples.length === 0 ? (
            <div className="p-6 text-[14px] text-[#A1A1AA]">
              No text color pairs sampled on this scan.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#27272A] text-[13px] text-[#A1A1AA]">
                    <th className="py-3 px-6 font-medium">Element &amp; Text</th>
                    <th className="py-3 px-3 font-medium">Foreground / Background</th>
                    <th className="py-3 px-3 font-medium text-right">Measured</th>
                    <th className="py-3 px-3 font-medium">Suggested Fix</th>
                    <th className="py-3 px-6 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272A] text-[13px]">
                  {contrastSamples.map((sample, i) => (
                    <tr key={`${sample.selector}-${i}`} className="hover:bg-[#18181B]">
                      <td className="py-3 px-6 max-w-[260px]">
                        <div className="truncate text-[#FAFAFA] font-medium">{sample.text}</div>
                        <code className="font-mono text-[12px] text-[#A1A1AA]">
                          {sample.selector}
                        </code>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-block h-4 w-4 rounded border border-[#27272A]"
                            style={{ backgroundColor: sample.fg }}
                            title={sample.fg}
                          />
                          <code className="font-mono text-[13px] text-[#E4E4E7]">{sample.fg}</code>
                          <span className="text-[#71717A]">on</span>
                          <span
                            className="inline-block h-4 w-4 rounded border border-[#27272A]"
                            style={{ backgroundColor: sample.bg }}
                            title={sample.bg}
                          />
                          <code className="font-mono text-[13px] text-[#E4E4E7]">{sample.bg}</code>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-[#FAFAFA]">
                        {sample.ratio}:1
                        <span className="text-[12px] text-[#A1A1AA] ml-1">
                          (min {sample.required}:1)
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        {sample.passes ? (
                          <span className="text-[#71717A]">Meets threshold</span>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <span
                              className="inline-block h-4 w-4 rounded border border-[#27272A]"
                              style={{ backgroundColor: sample.suggestedFg }}
                            />
                            <code className="font-mono text-[13px] text-[#FACC15]">
                              {sample.suggestedFg}
                            </code>
                            <CopyButton text={sample.suggestedFg} label="Copy hex" />
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-6 text-right">
                        <StatusBadge status={sample.passes ? 'pass' : 'fail'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === 'keyboard' && (
        <section className="space-y-5">
          {!keyboardAudit ? (
            <div className="rounded border border-[#27272A] bg-[#111114] p-6 text-[14px] text-[#A1A1AA]">
              Keyboard telemetry unavailable for this archived scan. Re-run the scan to inspect focus order.
            </div>
          ) : (
            <>
              <div className="grid sm:grid-cols-4 border border-[#27272A] rounded divide-y sm:divide-y-0 sm:divide-x divide-[#27272A] bg-[#111114]">
                <div className="p-4">
                  <div className="text-[13px] text-[#A1A1AA]">Focusable Controls</div>
                  <div className="text-[24px] font-semibold tabular-nums mt-1 text-[#FAFAFA]">
                    {keyboardAudit.focusableCount}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[13px] text-[#A1A1AA]">Skip Navigation Link</div>
                  <div
                    className={`text-[18px] font-semibold mt-1 ${
                      keyboardAudit.hasSkipLink ? 'text-[#FACC15]' : 'text-[#FB923C]'
                    }`}
                  >
                    {keyboardAudit.hasSkipLink ? 'Present' : 'Not detected'}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[13px] text-[#A1A1AA]">Positive Tabindex Traps</div>
                  <div
                    className={`text-[24px] font-semibold tabular-nums mt-1 ${
                      keyboardAudit.positiveTabindexCount === 0 ? 'text-[#FACC15]' : 'text-[#F87171]'
                    }`}
                  >
                    {keyboardAudit.positiveTabindexCount}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[13px] text-[#A1A1AA]">Missing Focus Outline</div>
                  <div className="text-[24px] font-semibold tabular-nums mt-1 text-[#FB923C]">
                    {keyboardAudit.missingFocusIndicatorCount}
                  </div>
                </div>
              </div>

              <div className="rounded border border-[#27272A] bg-[#111114] overflow-hidden">
                <div className="px-6 py-4 border-b border-[#27272A]">
                  <h2 className="text-[16px] font-semibold text-[#FAFAFA]">
                    DOM Tab Order Sequence (first {keyboardAudit.tabOrder.length} elements)
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#27272A] text-[13px] text-[#A1A1AA]">
                        <th className="py-3 px-6 font-medium">Stop</th>
                        <th className="py-3 px-3 font-medium">Element</th>
                        <th className="py-3 px-3 font-medium">Accessible Label</th>
                        <th className="py-3 px-3 font-medium text-right">tabindex</th>
                        <th className="py-3 px-6 font-medium text-right">Focus Style</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#27272A] text-[13px]">
                      {keyboardAudit.tabOrder.map((item) => (
                        <tr key={`${item.index}-${item.selector}`} className="hover:bg-[#18181B]">
                          <td className="py-2.5 px-6 tabular-nums font-semibold text-[#FACC15]">
                            {item.index}
                          </td>
                          <td className="py-2.5 px-3">
                            <code className="font-mono text-[13px] text-[#FAFAFA]">
                              {item.selector}
                            </code>
                          </td>
                          <td className="py-2.5 px-3 text-[#E4E4E7] max-w-[280px] truncate">
                            {item.label}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-[#E4E4E7]">
                            {item.tabIndex}
                          </td>
                          <td className="py-2.5 px-6 text-right">
                            <StatusBadge status={item.hasFocusStyle ? 'pass' : 'warn'} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {activeTab === 'viewports' && (
        <section className="grid md:grid-cols-3 gap-4">
          {report.viewports.map((vp) => (
            <div
              key={vp.name}
              className="rounded border border-[#27272A] bg-[#111114] p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[16px] font-semibold text-[#FAFAFA]">{vp.name}</h2>
                  <p className="text-[13px] text-[#A1A1AA] tabular-nums">
                    {vp.width} x {vp.height} px
                  </p>
                </div>
                <StatusBadge status={vp.status} />
              </div>

              <div className="border-t border-[#27272A] pt-3 space-y-2 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[#A1A1AA]">Measured width</span>
                  <span className="tabular-nums text-[#FAFAFA]">{vp.scrollWidth} px</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#A1A1AA]">Horizontal overflow</span>
                  <span className="text-[#FAFAFA]">{vp.overflowX ? 'Detected' : 'None'}</span>
                </div>
                {vp.name !== 'Desktop' && (
                  <div className="flex justify-between">
                    <span className="text-[#A1A1AA]">Small tap targets (&lt;24px)</span>
                    <span className="tabular-nums text-[#FAFAFA]">{vp.smallTapTargets}</span>
                  </div>
                )}
              </div>

              <ul className="space-y-1 text-[13px] text-[#A1A1AA]">
                {vp.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {activeTab === 'checks' && (
        <section className="space-y-4">
          {report.performanceMetrics && (
            <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#27272A] rounded divide-y sm:divide-y-0 sm:divide-x divide-[#27272A] bg-[#111114]">
              <div className="p-4">
                <div className="text-[13px] text-[#A1A1AA]">TTFB</div>
                <div className="text-[20px] font-semibold tabular-nums mt-1 text-[#FACC15]">
                  {report.performanceMetrics.ttfbMs} ms
                </div>
              </div>
              <div className="p-4">
                <div className="text-[13px] text-[#A1A1AA]">DOM Content Loaded</div>
                <div className="text-[20px] font-semibold tabular-nums mt-1 text-[#FAFAFA]">
                  {report.performanceMetrics.domContentLoadedMs} ms
                </div>
              </div>
              <div className="p-4">
                <div className="text-[13px] text-[#A1A1AA]">Full Page Load</div>
                <div className="text-[20px] font-semibold tabular-nums mt-1 text-[#FAFAFA]">
                  {report.performanceMetrics.loadMs} ms
                </div>
              </div>
              <div className="p-4">
                <div className="text-[13px] text-[#A1A1AA]">Total Requests</div>
                <div className="text-[20px] font-semibold tabular-nums mt-1 text-[#FAFAFA]">
                  {report.performanceMetrics.totalRequests}
                </div>
              </div>
            </div>
          )}

          <div className="grid md:grid-cols-3 gap-4">
            <div className="rounded border border-[#27272A] bg-[#111114] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#27272A]">
                <h2 className="text-[16px] font-semibold text-[#FAFAFA]">Document Structure</h2>
              </div>
              <div className="divide-y divide-[#27272A]">
                {report.structureChecks.map((check) => (
                  <div key={check.name} className="px-6 py-4 flex items-start justify-between gap-4">
                    <div>
                      <div className="text-[14px] font-medium text-[#FAFAFA]">{check.name}</div>
                      <div className="text-[13px] text-[#A1A1AA] mt-0.5">{check.detail}</div>
                    </div>
                    <StatusBadge status={check.status} />
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded border border-[#27272A] bg-[#111114] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#27272A]">
                <h2 className="text-[16px] font-semibold text-[#FAFAFA]">Security Headers</h2>
              </div>
              <div className="divide-y divide-[#27272A]">
                {report.securityChecks.map((check) => (
                  <div key={check.name} className="px-6 py-4 flex items-start justify-between gap-4">
                    <div>
                      <div className="text-[14px] font-medium text-[#FAFAFA]">{check.name}</div>
                      <div className="text-[13px] text-[#A1A1AA] mt-0.5">{check.detail}</div>
                    </div>
                    <StatusBadge status={check.status} />
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded border border-[#27272A] bg-[#111114] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#27272A]">
                <h2 className="text-[16px] font-semibold text-[#FAFAFA]">Performance Signals</h2>
              </div>
              <div className="divide-y divide-[#27272A]">
                {performanceChecks.length === 0 ? (
                  <div className="px-6 py-4 text-[13px] text-[#A1A1AA]">
                    Re-scan to capture performance telemetry.
                  </div>
                ) : (
                  performanceChecks.map((check) => (
                    <div key={check.name} className="px-6 py-4 flex items-start justify-between gap-4">
                      <div>
                        <div className="text-[14px] font-medium text-[#FAFAFA]">{check.name}</div>
                        <div className="text-[13px] text-[#A1A1AA] mt-0.5">{check.detail}</div>
                      </div>
                      <StatusBadge status={check.status} />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'passed' && (
        <section className="space-y-6">
          <div className="rounded border border-[#27272A] bg-[#111114] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#27272A]">
              <h2 className="text-[16px] font-semibold text-[#FAFAFA]">
                Passed Rules ({report.passes.length})
              </h2>
            </div>
            <div className="divide-y divide-[#27272A]">
              {report.passes.map((rule) => (
                <div
                  key={rule.id}
                  className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px]"
                >
                  <div>
                    <code className="font-mono text-[#FACC15] mr-3">{rule.id}</code>
                    <span className="text-[#E4E4E7]">{rule.description}</span>
                  </div>
                  <span className="text-[13px] text-[#A1A1AA] tabular-nums">
                    {rule.nodesCount} elements
                  </span>
                </div>
              ))}
            </div>
          </div>

          {report.incomplete.length > 0 && (
            <div className="rounded border border-[#27272A] bg-[#111114] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#27272A]">
                <h2 className="text-[16px] font-semibold text-[#FAFAFA]">
                  Needs Manual Review ({report.incomplete.length})
                </h2>
              </div>
              <div className="divide-y divide-[#27272A]">
                {report.incomplete.map((rule) => (
                  <div
                    key={rule.id}
                    className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px]"
                  >
                    <div>
                      <code className="font-mono text-[#FB923C] mr-3">{rule.id}</code>
                      <span className="text-[#E4E4E7]">{rule.description}</span>
                    </div>
                    <a
                      href={rule.referenceUrl || 'https://www.w3.org/WAI/WCAG21/quickref/'}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[13px] text-[#FACC15] hover:underline"
                    >
                      {rule.nodesCount} elements
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
