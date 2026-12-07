import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Clock } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { ScanForm } from '@/components/ScanForm';
import { api } from '@/lib/api';
import type { CrawlReport, ScanHistoryItem } from '@/types';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function WorkspacePage() {
  const navigate = useNavigate();
  const [recentScans, setRecentScans] = useState<ScanHistoryItem[]>([]);
  const [loadingScans, setLoadingScans] = useState(true);
  const [crawlResult, setCrawlResult] = useState<CrawlReport | null>(null);

  const loadRecent = () => {
    api
      .listScans()
      .then((res) => setRecentScans(res.scans.slice(0, 8)))
      .catch(() => setRecentScans([]))
      .finally(() => setLoadingScans(false));
  };

  useEffect(() => {
    loadRecent();
  }, []);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h1 className="text-[24px] font-bold text-[#FAFAFA]">Accessibility Scanner</h1>
            <p className="mt-1 text-[14px] text-[#A1A1AA]">
              Run single-page audits, 5-page site crawls, or HTML inspections with contrast, keyboard, performance, and viewport checks.
            </p>
          </div>
          <Link
            to="/history"
            className="text-[13px] font-medium text-[#FAFAFA] underline underline-offset-4 hover:text-[#FACC15]"
          >
            View all history
          </Link>
        </div>

        <section className="rounded border border-[#27272A] bg-[#111114] p-4 sm:p-6">
          <ScanForm
            allowCrawl
            onComplete={(report) => navigate(`/report/${report.id}`, { state: { report } })}
            onCrawlComplete={(crawl) => {
              setCrawlResult(crawl);
              loadRecent();
            }}
          />
        </section>

        {crawlResult && (
          <section className="rounded border border-[#FACC15]/50 bg-[#111114] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#27272A] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-[#FAFAFA]">
                  Site Crawl Summary: {crawlResult.startUrl}
                </h2>
                <p className="text-[13px] text-[#A1A1AA]">
                  {crawlResult.pagesScanned} pages crawled · Average score {crawlResult.averageScore}/100 · {crawlResult.totalIssues} total issues
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCrawlResult(null)}
                className="text-[13px] text-[#A1A1AA] hover:text-[#FAFAFA]"
              >
                Dismiss
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#27272A] text-[13px] text-[#A1A1AA]">
                    <th className="py-3 px-6 font-medium">Page URL</th>
                    <th className="py-3 px-3 font-medium text-right">Score</th>
                    <th className="py-3 px-3 font-medium text-right">Critical</th>
                    <th className="py-3 px-3 font-medium text-right">Issues</th>
                    <th className="py-3 px-6 font-medium text-right">Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272A] text-[13px]">
                  {crawlResult.pages.map((p) => (
                    <tr key={p.scanId} className="hover:bg-[#18181B] transition-colors">
                      <td className="py-3 px-6 max-w-[360px] truncate text-[#FAFAFA] font-medium">
                        {p.url}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums font-semibold text-[#FACC15]">
                        {p.score}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-[#F87171]">
                        {p.critical}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-[#E4E4E7]">
                        {p.totalIssues}
                      </td>
                      <td className="py-3 px-6 text-right">
                        <Link
                          to={`/report/${p.scanId}`}
                          className="inline-flex items-center gap-1 text-[#FAFAFA] hover:text-[#FACC15] font-medium"
                        >
                          Inspect
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="rounded border border-[#27272A] bg-[#111114] overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#27272A]">
            <h2 className="text-[16px] font-semibold text-[#FAFAFA]">Recent Audits</h2>
            <span className="text-[13px] text-[#A1A1AA]">Saved in workspace</span>
          </div>

          {loadingScans ? (
            <div className="px-6 py-8 text-[14px] text-[#A1A1AA]">Loading scan history...</div>
          ) : recentScans.length === 0 ? (
            <div className="px-6 py-10 text-center space-y-2">
              <Clock className="h-5 w-5 text-[#71717A] mx-auto" strokeWidth={1.6} />
              <p className="text-[14px] text-[#A1A1AA]">
                No scans saved in this workspace yet. Run an audit above to generate your first report.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#27272A] text-[13px] text-[#A1A1AA]">
                    <th className="py-3 px-6 font-medium">Target</th>
                    <th className="py-3 px-3 font-medium">Mode</th>
                    <th className="py-3 px-3 font-medium text-right">Score</th>
                    <th className="py-3 px-3 font-medium text-right">Issues</th>
                    <th className="py-3 px-3 font-medium text-right">Scanned</th>
                    <th className="py-3 px-6 font-medium text-right">Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272A] text-[13px]">
                  {recentScans.map((scan) => (
                    <tr key={scan.id} className="hover:bg-[#18181B] transition-colors">
                      <td className="py-3 px-6 max-w-[320px] truncate font-medium text-[#FAFAFA]">
                        {scan.target}
                      </td>
                      <td className="py-3 px-3 text-[13px] uppercase text-[#A1A1AA]">{scan.mode}</td>
                      <td className="py-3 px-3 text-right tabular-nums font-semibold text-[#FACC15]">
                        {scan.score}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-[#E4E4E7]">
                        {scan.summary.totalIssues}
                      </td>
                      <td className="py-3 px-3 text-right text-[#A1A1AA] whitespace-nowrap">
                        {formatDate(scan.scannedAt)}
                      </td>
                      <td className="py-3 px-6 text-right">
                        <Link
                          to={`/report/${scan.id}`}
                          className="inline-flex items-center gap-1 text-[13px] font-medium text-[#FAFAFA] hover:text-[#FACC15]"
                        >
                          Inspect
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
