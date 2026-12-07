export type ImpactLevel = 'critical' | 'serious' | 'moderate' | 'minor';

export interface CodeFix {
  summary: string;
  before: string;
  after: string;
}

export interface ViolationNode {
  target: string;
  html: string;
  failureSummary: string;
  fix: CodeFix;
}

export interface ViolationItem {
  id: string;
  impact: ImpactLevel;
  title: string;
  description: string;
  referenceUrl?: string;
  wcagTags: string[];
  wcagLevel: 'A' | 'AA' | 'AAA' | 'Best Practice';
  nodes: ViolationNode[];
}

export interface PassedRuleItem {
  id: string;
  description: string;
  wcagTags: string[];
  nodesCount: number;
}

export interface IncompleteRuleItem {
  id: string;
  impact: string;
  description: string;
  referenceUrl?: string;
  nodesCount: number;
}

export interface ViewportCheck {
  name: 'Desktop' | 'Tablet' | 'Mobile';
  width: number;
  height: number;
  overflowX: boolean;
  scrollWidth: number;
  smallTapTargets: number;
  status: 'pass' | 'warn' | 'fail';
  notes: string[];
}

export interface AuditCheck {
  name: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface PerformanceMetrics {
  ttfbMs: number;
  domContentLoadedMs: number;
  loadMs: number;
  totalRequests: number;
  scriptCount: number;
  stylesheetCount: number;
  imagesMissingSize: number;
  renderBlockingScripts: number;
}

export interface ContrastSample {
  selector: string;
  text: string;
  fg: string;
  bg: string;
  ratio: number;
  required: number;
  passes: boolean;
  suggestedFg: string;
}

export interface TabOrderItem {
  index: number;
  tag: string;
  role: string;
  label: string;
  selector: string;
  tabIndex: number;
  hasFocusStyle: boolean;
}

export interface KeyboardAudit {
  hasSkipLink: boolean;
  positiveTabindexCount: number;
  missingFocusIndicatorCount: number;
  focusableCount: number;
  tabOrder: TabOrderItem[];
}

export interface ScanSummary {
  critical: number;
  serious: number;
  moderate: number;
  minor: number;
  totalIssues: number;
  totalNodes: number;
  passedRules: number;
  incompleteRules: number;
}

export interface CategoryScores {
  accessibility: number;
  structure: number;
  responsive: number;
  security: number;
  performance?: number;
}

export interface ScanReport {
  id: string;
  userId: string | null;
  mode: 'url' | 'html';
  target: string;
  pageTitle: string;
  scannedAt: string;
  durationMs: number;
  domNodes: number;
  score: number;
  summary: ScanSummary;
  categoryScores: CategoryScores;
  violations: ViolationItem[];
  passes: PassedRuleItem[];
  incomplete: IncompleteRuleItem[];
  viewports: ViewportCheck[];
  securityChecks: AuditCheck[];
  structureChecks: AuditCheck[];
  performanceChecks?: AuditCheck[];
  performanceMetrics?: PerformanceMetrics;
  contrastChecks?: ContrastSample[];
  keyboardAudit?: KeyboardAudit;
}

export interface CrawlPageSummary {
  scanId: string;
  url: string;
  pageTitle: string;
  score: number;
  totalIssues: number;
  critical: number;
  serious: number;
  durationMs: number;
}

export interface CrawlReport {
  startUrl: string;
  crawledAt: string;
  pagesScanned: number;
  averageScore: number;
  totalIssues: number;
  pages: CrawlPageSummary[];
}

export interface UserPublic {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface ScanHistoryItem {
  id: string;
  mode: 'url' | 'html';
  target: string;
  pageTitle: string;
  scannedAt: string;
  durationMs: number;
  score: number;
  summary: ScanSummary;
  categoryScores: CategoryScores;
}
