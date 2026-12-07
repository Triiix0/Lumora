import { db } from './db.js';
import type { CategoryScores, ScanHistoryItem, ScanReport, ScanSummary } from './types.js';

interface ScanRow {
  id: string;
  user_id: string | null;
  mode: 'url' | 'html';
  target: string;
  page_title: string;
  scanned_at: string;
  duration_ms: number;
  score: number;
  summary_json: string;
  category_scores_json: string;
  report_json: string;
}

export function saveScanReport(report: ScanReport): void {
  db.prepare(
    `INSERT INTO scans (
      id, user_id, mode, target, page_title, scanned_at, duration_ms,
      score, summary_json, category_scores_json, report_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    report.id,
    report.userId,
    report.mode,
    report.target,
    report.pageTitle,
    report.scannedAt,
    report.durationMs,
    report.score,
    JSON.stringify(report.summary),
    JSON.stringify(report.categoryScores),
    JSON.stringify(report)
  );
}

export function listScansForUser(userId: string, limit = 50): ScanHistoryItem[] {
  const rows = db
    .prepare(
      `SELECT id, mode, target, page_title, scanned_at, duration_ms, score, summary_json, category_scores_json
       FROM scans
       WHERE user_id = ?
       ORDER BY scanned_at DESC
       LIMIT ?`
    )
    .all(userId, limit) as unknown as ScanRow[];

  return rows.map((row) => ({
    id: row.id,
    mode: row.mode,
    target: row.target,
    pageTitle: row.page_title,
    scannedAt: row.scanned_at,
    durationMs: row.duration_ms,
    score: row.score,
    summary: JSON.parse(row.summary_json) as ScanSummary,
    categoryScores: JSON.parse(row.category_scores_json) as CategoryScores,
  }));
}

export function getScanById(scanId: string, userId: string | null): ScanReport | null {
  const row = db
    .prepare('SELECT user_id, report_json FROM scans WHERE id = ?')
    .get(scanId) as { user_id: string | null; report_json: string } | undefined;

  if (!row) return null;
  if (row.user_id && row.user_id !== userId) {
    return null;
  }
  return JSON.parse(row.report_json) as ScanReport;
}

export function deleteScanById(scanId: string, userId: string): boolean {
  const result = db
    .prepare('DELETE FROM scans WHERE id = ? AND user_id = ?')
    .run(scanId, userId);
  return result.changes > 0;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildMarkdownFixPlan(report: ScanReport): string {
  const lines: string[] = [
    `# LUMORA Remediation Plan`,
    ``,
    `- **Target:** ${report.target}`,
    `- **Score:** ${report.score} / 100`,
    `- **Scanned:** ${new Date(report.scannedAt).toUTCString()}`,
    `- **DOM Elements:** ${report.domNodes}`,
    `- **Issues:** ${report.summary.critical} critical, ${report.summary.serious} serious, ${report.summary.moderate} moderate, ${report.summary.minor} minor`,
    ``,
    `## Category Scores`,
    ``,
    `| Category | Score |`,
    `| --- | ---: |`,
    `| Accessibility | ${report.categoryScores.accessibility} |`,
    `| Structure | ${report.categoryScores.structure} |`,
    `| Responsive | ${report.categoryScores.responsive} |`,
    `| Security | ${report.categoryScores.security} |`,
    `| Performance | ${report.categoryScores.performance ?? 100} |`,
    ``,
    `## Violations & Code Patches`,
    ``,
  ];

  if (report.violations.length === 0) {
    lines.push(`No WCAG rule violations found in this audit.`);
  } else {
    for (const v of report.violations) {
      lines.push(`### [${v.impact.toUpperCase()}] ${v.title} (\`${v.id}\`, WCAG ${v.wcagLevel})`);
      lines.push(``);
      lines.push(v.description);
      lines.push(``);
      for (const node of v.nodes.slice(0, 8)) {
        lines.push(`- **Selector:** \`${node.target}\``);
        lines.push(`- **Fix:** ${node.fix.summary}`);
        lines.push(``);
        lines.push('```html');
        lines.push(`<!-- Before -->\n${node.fix.before}\n\n<!-- Recommended -->\n${node.fix.after}`);
        lines.push('```');
        lines.push(``);
      }
    }
  }

  return lines.join('\n');
}

export function buildHtmlReport(report: ScanReport): string {
  const issueBlocks = report.violations
    .map((v) => {
      const nodeBlocks = v.nodes
        .slice(0, 6)
        .map(
          (n) => `
          <div class="node">
            <div class="selector">Selector: <code>${escapeHtml(n.target)}</code></div>
            <p class="fix-summary">${escapeHtml(n.fix.summary)}</p>
            <div class="diff-grid">
              <div>
                <div class="diff-label">Current</div>
                <pre><code>${escapeHtml(n.fix.before)}</code></pre>
              </div>
              <div>
                <div class="diff-label after">Recommended</div>
                <pre><code>${escapeHtml(n.fix.after)}</code></pre>
              </div>
            </div>
          </div>`
        )
        .join('');

      return `
      <section class="issue">
        <div class="issue-head">
          <span class="badge ${escapeHtml(v.impact)}">${escapeHtml(v.impact.toUpperCase())}</span>
          <span class="wcag">${escapeHtml(v.wcagLevel)}</span>
          <h3>${escapeHtml(v.title)}</h3>
        </div>
        <p class="desc">${escapeHtml(v.description)}</p>
        ${nodeBlocks}
      </section>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>LUMORA Report - ${escapeHtml(report.target)}</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #0B1220; color: #F1F5F9; margin: 0; padding: 32px; line-height: 1.5; }
    .wrap { max-width: 980px; margin: 0 auto; }
    header { border-bottom: 1px solid #1E2D4D; padding-bottom: 20px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: baseline; }
    .brand { color: #52E0CA; font-weight: 700; letter-spacing: 0.08em; font-size: 13px; }
    h1 { margin: 6px 0 4px; font-size: 24px; }
    .meta { color: #94A3B8; font-size: 14px; }
    .score { font-size: 36px; font-weight: 700; color: #52E0CA; font-variant-numeric: tabular-nums; }
    .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 28px; }
    .stat { background: #101A2E; border: 1px solid #1E2D4D; border-radius: 8px; padding: 14px; }
    .stat-label { color: #94A3B8; font-size: 12px; }
    .stat-val { font-size: 22px; font-weight: 600; margin-top: 4px; }
    .issue { background: #101A2E; border: 1px solid #1E2D4D; border-radius: 8px; padding: 18px; margin-bottom: 16px; }
    .issue-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .issue-head h3 { margin: 0; font-size: 16px; }
    .badge { font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 4px; }
    .critical { background: rgba(248,113,113,0.16); color: #F87171; }
    .serious { background: rgba(251,146,60,0.16); color: #FB923C; }
    .moderate { background: rgba(251,191,36,0.16); color: #FBBF24; }
    .minor { background: rgba(96,165,250,0.16); color: #60A5FA; }
    .wcag { font-size: 12px; color: #6575F5; border: 1px solid rgba(101,117,245,0.4); padding: 1px 8px; border-radius: 4px; }
    .desc { color: #94A3B8; font-size: 14px; margin: 10px 0 14px; }
    .node { border-top: 1px solid #1E2D4D; padding-top: 12px; margin-top: 12px; }
    .selector { font-size: 13px; color: #CBD5E1; margin-bottom: 6px; }
    .fix-summary { font-size: 13px; color: #52E0CA; margin: 0 0 10px; }
    .diff-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .diff-label { font-size: 11px; color: #94A3B8; margin-bottom: 4px; }
    .diff-label.after { color: #52E0CA; }
    pre { background: #070C17; border: 1px solid #1E2D4D; border-radius: 6px; padding: 10px; overflow-x: auto; margin: 0; font-size: 12px; }
    @media print { body { background: #fff; color: #0B1220; } .stat, .issue, pre { background: #f8fafc; border-color: #cbd5e1; color: #0f172a; } }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <div class="brand">LUMORA ACCESSIBILITY INTELLIGENCE</div>
        <h1>${escapeHtml(report.target)}</h1>
        <div class="meta">Scanned ${escapeHtml(new Date(report.scannedAt).toUTCString())} | ${report.domNodes} DOM nodes | ${report.durationMs} ms</div>
      </div>
      <div class="score">${report.score}/100</div>
    </header>
    <div class="stats">
      <div class="stat"><div class="stat-label">Critical</div><div class="stat-val">${report.summary.critical}</div></div>
      <div class="stat"><div class="stat-label">Serious</div><div class="stat-val">${report.summary.serious}</div></div>
      <div class="stat"><div class="stat-label">Moderate</div><div class="stat-val">${report.summary.moderate}</div></div>
      <div class="stat"><div class="stat-label">Passed Rules</div><div class="stat-val">${report.summary.passedRules}</div></div>
    </div>
    ${issueBlocks || '<p>No WCAG violations detected in this scan.</p>'}
  </div>
</body>
</html>`;
}
