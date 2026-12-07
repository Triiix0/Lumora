import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Code2, Globe, Layers, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import type { CrawlReport, ScanReport } from '@/types';

const SAMPLE_HTML = `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
</head>
<body style="background:#09090B;color:#3F3F46;">
  <div class="hero">
    <img src="banner.jpg">
    <h3>Welcome to the portal</h3>
    <form>
      <input type="email" placeholder="Work email">
      <button style="background:#18181B;color:#3F3F46;"></button>
    </form>
  </div>
</body>
</html>`;

interface ScanFormProps {
  onComplete: (report: ScanReport) => void;
  onCrawlComplete?: (crawl: CrawlReport) => void;
  allowCrawl?: boolean;
  compact?: boolean;
}

export function ScanForm({
  onComplete,
  onCrawlComplete,
  allowCrawl = false,
  compact = false,
}: ScanFormProps) {
  const [mode, setMode] = useState<'url' | 'crawl' | 'html'>('url');
  const [url, setUrl] = useState('https://example.com');
  const [html, setHtml] = useState('');
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if ((mode === 'url' || mode === 'crawl') && !url.trim()) {
      setError('Enter a website URL to audit.');
      return;
    }
    if (mode === 'html' && !html.trim()) {
      setError('Paste HTML markup to inspect.');
      return;
    }

    setScanning(true);
    try {
      if (mode === 'crawl') {
        const { crawl } = await api.runCrawl({ url, maxPages: 5 });
        if (onCrawlComplete) {
          onCrawlComplete(crawl);
        } else if (crawl.pages[0]) {
          const { report } = await api.getScan(crawl.pages[0].scanId);
          onComplete(report);
        }
      } else {
        const payload =
          mode === 'url' ? { mode: 'url' as const, url } : { mode: 'html' as const, html };
        const { report } = await api.runScan(payload);
        onComplete(report);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Scan failed. Check the target and try again.');
    } finally {
      setScanning(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Scan input mode"
          className="inline-flex flex-wrap rounded border border-[#27272A] bg-[#09090B] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'url'}
            onClick={() => {
              setMode('url');
              setError(null);
            }}
            className={`relative inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[13px] font-medium transition-colors ${
              mode === 'url' ? 'text-[#FAFAFA]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            {mode === 'url' && (
              <motion.span
                layoutId="scan-mode-tab"
                transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                className="absolute inset-0 rounded bg-[#18181B]"
              />
            )}
            <Globe className="h-3.5 w-3.5 relative z-10" strokeWidth={1.6} />
            <span className="relative z-10">Website URL</span>
          </button>

          {allowCrawl && (
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'crawl'}
              onClick={() => {
                setMode('crawl');
                setError(null);
              }}
              className={`relative inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[13px] font-medium transition-colors ${
                mode === 'crawl' ? 'text-[#FAFAFA]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              {mode === 'crawl' && (
                <motion.span
                  layoutId="scan-mode-tab"
                  transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                  className="absolute inset-0 rounded bg-[#18181B]"
                />
              )}
              <Layers className="h-3.5 w-3.5 relative z-10" strokeWidth={1.6} />
              <span className="relative z-10">Site Crawl (5 pages)</span>
            </button>
          )}

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'html'}
            onClick={() => {
              setMode('html');
              setError(null);
            }}
            className={`relative inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[13px] font-medium transition-colors ${
              mode === 'html' ? 'text-[#FAFAFA]' : 'text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            {mode === 'html' && (
              <motion.span
                layoutId="scan-mode-tab"
                transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                className="absolute inset-0 rounded bg-[#18181B]"
              />
            )}
            <Code2 className="h-3.5 w-3.5 relative z-10" strokeWidth={1.6} />
            <span className="relative z-10">HTML Snippet</span>
          </button>
        </div>

        {mode === 'html' && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => setHtml(SAMPLE_HTML)}
            className="text-[13px] font-medium text-[#FAFAFA] underline underline-offset-4 hover:text-[#FACC15]"
          >
            Load sample markup
          </motion.button>
        )}
      </div>

      {mode === 'url' || mode === 'crawl' ? (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <label htmlFor="lumora-url-input" className="sr-only">
              Target website URL
            </label>
            <input
              id="lumora-url-input"
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://your-site.com"
              disabled={scanning}
              className="w-full sm:flex-1 h-12 rounded border border-[#27272A] bg-[#09090B] px-4 text-[16px] text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#FACC15] focus:outline-none disabled:opacity-60"
            />
            <motion.button
              type="submit"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              disabled={scanning}
              className="h-12 inline-flex items-center justify-center gap-2 rounded bg-[#FACC15] px-6 text-[16px] font-semibold text-[#09090B] hover:bg-[#EAB308] transition-colors disabled:opacity-60 shrink-0"
            >
              {scanning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {mode === 'crawl' ? 'Crawling...' : 'Scanning...'}
                </>
              ) : (
                <>
                  {mode === 'crawl' ? 'Crawl Site' : 'Run Audit'}
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </>
              )}
            </motion.button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#A1A1AA]">
            <span>Presets:</span>
            {[
              { label: 'example.com', url: 'https://example.com' },
              { label: 'W3C Demo Site', url: 'https://www.w3.org/WAI/demos/bad/before/home.html' },
            ].map((preset) => (
              <motion.button
                key={preset.url}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => setUrl(preset.url)}
                className="rounded bg-[#18181B] px-2.5 py-1 text-[13px] text-[#E4E4E7] hover:bg-[#27272A] transition-colors"
              >
                {preset.label}
              </motion.button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <label htmlFor="lumora-html-input" className="sr-only">
            HTML source snippet
          </label>
          <textarea
            id="lumora-html-input"
            rows={compact ? 4 : 7}
            value={html}
            onChange={(e) => setHtml(e.target.value)}
            placeholder="<!doctype html><html>...</html>"
            disabled={scanning}
            className="w-full rounded border border-[#27272A] bg-[#09090B] p-3 font-mono text-[13px] text-[#FAFAFA] placeholder:text-[#71717A] focus:border-[#FACC15] focus:outline-none disabled:opacity-60"
          />
          <div className="flex justify-end">
            <motion.button
              type="submit"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              disabled={scanning}
              className="h-12 inline-flex items-center justify-center gap-2 rounded bg-[#FACC15] px-6 text-[16px] font-semibold text-[#09090B] hover:bg-[#EAB308] transition-colors disabled:opacity-60"
            >
              {scanning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  Inspect HTML
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </>
              )}
            </motion.button>
          </div>
        </div>
      )}

      {scanning && (
        <p className="text-[13px] text-[#A1A1AA]">
          {mode === 'crawl'
            ? 'LUMORA Inspection Engine is crawling internal pages and running full viewport, contrast, and keyboard audits.'
            : 'LUMORA Inspection Engine is evaluating WCAG 2.1 rules, color contrast, keyboard order, viewports, and headers.'}
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="rounded border border-[#F87171]/40 bg-[#F87171]/10 px-4 py-3 text-[13px] text-[#FCA5A5]"
        >
          {error}
        </div>
      )}
    </form>
  );
}
