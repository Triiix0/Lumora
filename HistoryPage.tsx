import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, GitCompareArrows, Search, Trash2, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { api } from '@/lib/api';
import type { ScanHistoryItem, ScanReport } from '@/types';

export function HistoryPage() {
  const [scans, setScans] = useState<ScanHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const [comparison, setComparison] = useState<{
    baseline: ScanReport;
    current: ScanReport;
  } | null>(null);

  useEffect(() => {
    let active = true;
    api
      .listScans()
      .then((res) => {
        if (active) setScans(res.scans);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDelete = async (id: string) => {
    await api.deleteScan(id);
    setScans((prev) => prev.filter((item) => item.id !== id));
    setSelectedIds((prev) => prev.filter((item) => item !== id));
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleCompare = async () => {
    if (selectedIds.length !== 2) return;
    setComparing(true);
    try {
      const [first, second] = await Promise.all([
        api.getScan(selectedIds[0]),
        api.getScan(selectedIds[1]),
      ]);
      const ordered =
        new Date(first.report.scannedAt).getTime() <= new Date(second.report.scannedAt).getTime()
          ? { baseline: first.report, current: second.report }
          : { baseline: second.report, current: first.report };
      setComparison(ordered);
    } finally {
      setComparing(false);
    }
  };

  const filtered = scans.filter((s) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return s.target.toLowerCase().includes(q) || s.pageTitle.toLowerCase().includes(q);
  });

  const resolvedRules = comparison
    ? comparison.baseline.violations.filter(
        (v) => !comparison.current.violations.some((cur) => cur.id === v.id)
      )
    : [];
  const newRules = comparison
    ? comparison.current.violations.filter(
        (v) => !comparison.baseline.violations.some((base) => base.id === v.id)
      )
    : [];

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[24px] font-bold text-[#FAFAFA]">Scan History</h1>
            <p className="mt-1 text-[14px] text-[#A1A1AA]">
              Select any two scans to compare compliance progress or open full audit reports.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {selectedIds.length === 2 && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={handleCompare}
                disabled={comparing}
                className="inline-flex h-10 items-center gap-1.5 rounded border border-[#27272A] bg-[#111114] px-4 text-[13px] font-medium text-[#FAFAFA] hover:bg-[#18181B]"
              >
                <GitCompareArrows className="h-4 w-4 text-[#FACC15]" />
                {comparing ? 'Comparing...' : 'Compare Selected (2)'}
              </motion.button>
            )}
            <Link
              to="/workspace"
              className="inline-flex h-10 items-center rounded bg-[#FACC15] px-4 text-[14px] font-semibold text-[#09090B] hover:bg-[#EAB308]"
            >
              New Scan
            </Link>
          </div>
        </div>

        {comparison && (
          <section className="rounded border border-[#FACC15]/50 bg-[#111114] p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-[16px] font-semibold text-[#FAFAFA]">Audit Comparison</h2>
                <p className="text-[13px] text-[#A1A1AA] mt-0.5">
                  Baseline: {comparison.baseline.target} ({comparison.baseline.score}) vs Latest:{' '}
                  {comparison.current.target} ({comparison.current.score})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComparison(null)}
                aria-label="Close comparison"
                className="text-[#A1A1AA] hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid sm:grid-cols-4 border border-[#27272A] rounded divide-y sm:divide-y-0 sm:divide-x divide-[#27272A] bg-[#09090B]">
              <div className="p-4">
                <div className="text-[13px] text-[#A1A1AA]">Score Change</div>
                <div
                  className={`text-[24px] font-semibold tabular-nums mt-1 ${
                    comparison.current.score - comparison.baseline.score >= 0
                      ? 'text-[#FACC15]'
                      : 'text-[#F87171]'
                  }`}
                >
                  {comparison.current.score - comparison.baseline.score >= 0 ? '+' : ''}
                  {comparison.current.score - comparison.baseline.score}
                </div>
              </div>
              <div className="p-4">
                <div className="text-[13px] text-[#A1A1AA]">Issue Count Delta</div>
                <div className="text-[24px] font-semibold tabular-nums mt-1 text-[#FAFAFA]">
                  {comparison.current.summary.totalIssues - comparison.baseline.summary.totalIssues >= 0
                    ? '+'
                    : ''}
                  {comparison.current.summary.totalIssues - comparison.baseline.summary.totalIssues}
                </div>
              </div>
              <div className="p-4">
                <div className="text-[13px] text-[#A1A1AA]">Rules Resolved</div>
                <div className="text-[24px] font-semibold tabular-nums mt-1 text-[#FACC15]">
                  {resolvedRules.length}
                </div>
              </div>
              <div className="p-4">
                <div className="text-[13px] text-[#A1A1AA]">New Rules Flagged</div>
                <div className="text-[24px] font-semibold tabular-nums mt-1 text-[#FB923C]">
                  {newRules.length}
                </div>
              </div>
            </div>
          </section>
        )}

        <div className="relative max-w-[360px]">
          <Search className="h-4 w-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by domain or title..."
            aria-label="Filter scan history"
            className="w-full h-10 rounded border border-[#27272A] bg-[#111114] pl-9 pr-3 text-[14px] text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#FACC15] focus:outline-none"
          />
        </div>

        <section className="rounded border border-[#27272A] bg-[#111114] overflow-hidden">
          {loading ? (
            <div className="px-6 py-8 text-[14px] text-[#A1A1AA]">Loading saved scans...</div>
          ) : filtered.length === 0 ? (
            <div className="px-6 py-10 text-center space-y-2">
              <p className="text-[14px] text-[#A1A1AA]">
                {scans.length === 0
                  ? 'No scans saved yet. Run your first audit in the Scanner.'
                  : 'No scans match that filter.'}
              </p>
              {scans.length === 0 && (
                <Link
                  to="/workspace"
                  className="text-[13px] font-medium text-[#FACC15] hover:underline"
                >
                  Go to Scanner
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#27272A] text-[13px] text-[#A1A1AA]">
                    <th className="py-3 px-4 font-medium w-10">Diff</th>
                    <th className="py-3 px-4 font-medium">Target</th>
                    <th className="py-3 px-3 font-medium">Mode</th>
                    <th className="py-3 px-3 font-medium text-right">Score</th>
                    <th className="py-3 px-3 font-medium text-right">Critical</th>
                    <th className="py-3 px-3 font-medium text-right">Serious</th>
                    <th className="py-3 px-3 font-medium text-right">Date</th>
                    <th className="py-3 px-6 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272A] text-[13px]">
                  {filtered.map((scan) => {
                    const checked = selectedIds.includes(scan.id);
                    return (
                      <tr key={scan.id} className="hover:bg-[#18181B] transition-colors">
                        <td className="py-3.5 px-4">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelect(scan.id)}
                            aria-label={`Select ${scan.target} for comparison`}
                            className="h-4 w-4 accent-[#FACC15]"
                          />
                        </td>
                        <td className="py-3.5 px-4 max-w-[280px] truncate font-medium text-[#FAFAFA]">
                          {scan.target}
                        </td>
                        <td className="py-3.5 px-3 text-[13px] uppercase text-[#A1A1AA]">
                          {scan.mode}
                        </td>
                        <td className="py-3.5 px-3 text-right tabular-nums font-semibold text-[#FACC15]">
                          {scan.score}
                        </td>
                        <td className="py-3.5 px-3 text-right tabular-nums text-[#F87171]">
                          {scan.summary.critical}
                        </td>
                        <td className="py-3.5 px-3 text-right tabular-nums text-[#FB923C]">
                          {scan.summary.serious}
                        </td>
                        <td className="py-3.5 px-3 text-right text-[#A1A1AA] whitespace-nowrap">
                          {new Date(scan.scannedAt).toLocaleDateString()}
                        </td>
                        <td className="py-3.5 px-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <Link
                              to={`/report/${scan.id}`}
                              className="inline-flex items-center gap-1 text-[#FAFAFA] hover:text-[#FACC15] font-medium"
                            >
                              Open
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => void handleDelete(scan.id)}
                              aria-label={`Delete scan for ${scan.target}`}
                              className="text-[#71717A] hover:text-[#F87171] transition-colors"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
