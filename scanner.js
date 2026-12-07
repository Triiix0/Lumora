import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { buildCodeFix } from './fixes.js';
const require = createRequire(import.meta.url);
const engineScriptPath = require.resolve('axe-core/axe.min.js');
const engineSource = fs.readFileSync(engineScriptPath, 'utf8');
const BROWSER_CANDIDATES = [
    process.env.LUMORA_BROWSER_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter((p) => Boolean(p));
const WCAG_UNDERSTANDING_SLUGS = {
    'wcag111': 'non-text-content',
    'wcag131': 'info-and-relationships',
    'wcag132': 'meaningful-sequence',
    'wcag141': 'use-of-color',
    'wcag143': 'contrast-minimum',
    'wcag144': 'resize-text',
    'wcag1411': 'non-text-contrast',
    'wcag211': 'keyboard',
    'wcag212': 'no-keyboard-trap',
    'wcag241': 'bypass-blocks',
    'wcag242': 'page-titled',
    'wcag243': 'focus-order',
    'wcag244': 'link-purpose-in-context',
    'wcag246': 'headings-and-labels',
    'wcag247': 'focus-visible',
    'wcag258': 'target-size-minimum',
    'wcag311': 'language-of-page',
    'wcag312': 'language-of-parts',
    'wcag332': 'labels-or-instructions',
    'wcag411': 'parsing',
    'wcag412': 'name-role-value',
};
function getWcagReferenceUrl(tags) {
    for (const tag of tags) {
        const slug = WCAG_UNDERSTANDING_SLUGS[tag.toLowerCase()];
        if (slug) {
            return `https://www.w3.org/WAI/WCAG21/Understanding/${slug}.html`;
        }
    }
    return 'https://www.w3.org/WAI/WCAG21/quickref/';
}
function resolveBrowserPath() {
    for (const candidate of BROWSER_CANDIDATES) {
        if (fs.existsSync(candidate)) {
            return candidate;
        }
    }
    throw new Error('No Chrome or Edge executable found. Set LUMORA_BROWSER_PATH to a Chromium browser binary.');
}
let sharedBrowser = null;
async function getBrowser() {
    if (sharedBrowser && sharedBrowser.isConnected()) {
        return sharedBrowser;
    }
    const executablePath = resolveBrowserPath();
    sharedBrowser = await chromium.launch({
        executablePath,
        headless: true,
        args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });
    sharedBrowser.on('disconnected', () => {
        sharedBrowser = null;
    });
    return sharedBrowser;
}
export function normalizeAndValidateUrl(rawUrl) {
    const trimmed = rawUrl.trim();
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    let parsed;
    try {
        parsed = new URL(withProtocol);
    }
    catch {
        throw new Error('Enter a valid http:// or https:// website URL.');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('Only http:// and https:// URLs are supported.');
    }
    const host = parsed.hostname.toLowerCase();
    if (host === '169.254.169.254' ||
        host.startsWith('169.254.') ||
        host === 'metadata.google.internal' ||
        host === '0.0.0.0') {
        throw new Error('That host address cannot be scanned.');
    }
    return parsed.toString();
}
function classifyWcagLevel(tags) {
    if (tags.some((t) => /^wcag2\d?a$/.test(t)))
        return 'A';
    if (tags.some((t) => /^wcag2\d?aa$/.test(t)))
        return 'AA';
    if (tags.some((t) => /^wcag2\d?aaa$/.test(t)))
        return 'AAA';
    return 'Best Practice';
}
function formatTargetSelector(target) {
    return target
        .map((item) => (Array.isArray(item) ? item.join(' > ') : item))
        .join(' ');
}
function evaluateSecurityChecks(mode, targetUrl, headers) {
    if (mode === 'html') {
        return [
            {
                name: 'Transport & Headers',
                status: 'warn',
                detail: 'HTML snippet mode skips live HTTP header inspection. Scan a deployed URL for header checks.',
            },
        ];
    }
    const isHttps = targetUrl.startsWith('https://');
    return [
        {
            name: 'HTTPS Transport',
            status: isHttps ? 'pass' : 'fail',
            detail: isHttps
                ? 'Site served over encrypted HTTPS.'
                : 'Page loaded over unencrypted HTTP.',
        },
        {
            name: 'Content-Security-Policy',
            status: headers['content-security-policy'] ? 'pass' : 'warn',
            detail: headers['content-security-policy']
                ? 'CSP header is present.'
                : 'No Content-Security-Policy header returned.',
        },
        {
            name: 'Strict-Transport-Security',
            status: headers['strict-transport-security'] ? 'pass' : 'warn',
            detail: headers['strict-transport-security']
                ? 'HSTS header configured.'
                : 'No Strict-Transport-Security header detected.',
        },
        {
            name: 'X-Content-Type-Options',
            status: headers['x-content-type-options']?.toLowerCase() === 'nosniff' ? 'pass' : 'warn',
            detail: headers['x-content-type-options']
                ? `Header value: ${headers['x-content-type-options']}`
                : 'Missing X-Content-Type-Options: nosniff header.',
        },
        {
            name: 'Clickjacking Protection',
            status: headers['x-frame-options'] ||
                headers['content-security-policy']?.includes('frame-ancestors')
                ? 'pass'
                : 'warn',
            detail: headers['x-frame-options']
                ? `X-Frame-Options: ${headers['x-frame-options']}`
                : headers['content-security-policy']?.includes('frame-ancestors')
                    ? 'Protected via CSP frame-ancestors.'
                    : 'Neither X-Frame-Options nor CSP frame-ancestors header found.',
        },
    ];
}
function evaluateStructureChecks(dom) {
    const viewportBlocksZoom = dom.viewportMeta !== null &&
        (/user-scalable\s*=\s*(no|0)/i.test(dom.viewportMeta) ||
            /maximum-scale\s*=\s*1(\.0+)?\b/i.test(dom.viewportMeta));
    return [
        {
            name: 'Document Language',
            status: dom.lang ? 'pass' : 'fail',
            detail: dom.lang ? `Declared lang="${dom.lang}".` : 'Missing lang attribute on <html>.',
        },
        {
            name: 'Page Title',
            status: dom.title.trim().length > 0 ? 'pass' : 'fail',
            detail: dom.title.trim() ? `"${dom.title.trim()}"` : 'Document <title> is missing or empty.',
        },
        {
            name: 'Primary Heading (H1)',
            status: dom.h1Count === 1 ? 'pass' : dom.h1Count === 0 ? 'fail' : 'warn',
            detail: dom.h1Count === 1
                ? 'Exactly one <h1> found.'
                : dom.h1Count === 0
                    ? 'No <h1> heading found on the page.'
                    : `${dom.h1Count} <h1> headings found; prefer one primary heading.`,
        },
        {
            name: 'Heading Hierarchy',
            status: dom.headingJumps.length === 0 ? 'pass' : 'warn',
            detail: dom.headingJumps.length === 0
                ? 'Heading levels descend sequentially.'
                : `Skipped heading levels: ${dom.headingJumps.join(', ')}.`,
        },
        {
            name: 'Semantic Landmarks',
            status: dom.hasMainLandmark ? 'pass' : 'warn',
            detail: dom.hasMainLandmark
                ? `Main landmark present${dom.hasNavLandmark ? ' with navigation landmark.' : '.'}`
                : 'Missing <main> landmark element.',
        },
        {
            name: 'Viewport Zooming',
            status: viewportBlocksZoom ? 'fail' : 'pass',
            detail: viewportBlocksZoom
                ? 'Viewport meta restricts pinch-to-zoom.'
                : dom.viewportMeta
                    ? 'Viewport allows user zoom.'
                    : 'No viewport meta tag present.',
        },
    ];
}
function evaluatePerformanceChecks(metrics, domNodes) {
    return [
        {
            name: 'Time to First Byte',
            status: metrics.ttfbMs <= 400 ? 'pass' : metrics.ttfbMs <= 900 ? 'warn' : 'fail',
            detail: `${metrics.ttfbMs} ms initial document response.`,
        },
        {
            name: 'DOM Complexity',
            status: domNodes <= 1200 ? 'pass' : domNodes <= 2200 ? 'warn' : 'fail',
            detail: `${domNodes} rendered DOM nodes on page.`,
        },
        {
            name: 'Render-Blocking Head Scripts',
            status: metrics.renderBlockingScripts === 0
                ? 'pass'
                : metrics.renderBlockingScripts <= 2
                    ? 'warn'
                    : 'fail',
            detail: metrics.renderBlockingScripts === 0
                ? 'No synchronous blocking scripts in <head>.'
                : `${metrics.renderBlockingScripts} script(s) in <head> omit async or defer.`,
        },
        {
            name: 'Image Layout Dimensions',
            status: metrics.imagesMissingSize === 0 ? 'pass' : 'warn',
            detail: metrics.imagesMissingSize === 0
                ? 'All checked images declare width and height or CSS aspect sizing.'
                : `${metrics.imagesMissingSize} <img> element(s) lack explicit width and height attributes.`,
        },
    ];
}
function computeScores(summary, structureChecks, viewports, securityChecks, performanceChecks, mode) {
    const penalty = summary.critical * 14 +
        summary.serious * 8 +
        summary.moderate * 4 +
        summary.minor * 1.5;
    const totalChecked = summary.passedRules + summary.totalIssues;
    const passBoost = totalChecked > 0 ? (summary.passedRules / totalChecked) * 15 : 0;
    const accessibility = Math.max(0, Math.min(100, Math.round(100 -
        Math.min(95, penalty) +
        (summary.totalIssues === 0 ? 0 : Math.min(8, passBoost * 0.3)))));
    const checkRatio = (checks) => {
        if (checks.length === 0)
            return 100;
        const points = checks.reduce((acc, item) => {
            if (item.status === 'pass')
                return acc + 1;
            if (item.status === 'warn')
                return acc + 0.55;
            return acc;
        }, 0);
        return Math.round((points / checks.length) * 100);
    };
    const structure = checkRatio(structureChecks);
    const performance = checkRatio(performanceChecks);
    const responsivePoints = viewports.reduce((acc, vp) => {
        if (vp.status === 'pass')
            return acc + 1;
        if (vp.status === 'warn')
            return acc + 0.65;
        return acc + 0.2;
    }, 0);
    const responsive = Math.round((responsivePoints / viewports.length) * 100);
    const security = mode === 'html' ? 100 : checkRatio(securityChecks);
    const score = mode === 'html'
        ? Math.round(accessibility * 0.55 + structure * 0.2 + responsive * 0.15 + performance * 0.1)
        : Math.round(accessibility * 0.45 +
            structure * 0.15 +
            responsive * 0.15 +
            security * 0.15 +
            performance * 0.1);
    return {
        score: Math.max(0, Math.min(100, score)),
        categoryScores: {
            accessibility,
            structure,
            responsive,
            security,
            performance,
        },
    };
}
async function auditLoadedPage(page, mode, targetLabel, responseHeaders, userId, startedAt) {
    await page.addScriptTag({ content: engineSource });
    const rawOutput = (await page.evaluate(async () => {
        const win = window;
        return win.axe.run(document, {
            runOnly: {
                type: 'tag',
                values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
            },
        });
    }));
    const domAudit = (await page.evaluate(() => {
        const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6'));
        const headingJumps = [];
        let prevLevel = 0;
        for (const el of headings) {
            const level = Number(el.tagName.slice(1));
            if (prevLevel > 0 && level - prevLevel > 1) {
                headingJumps.push(`H${prevLevel} -> H${level}`);
            }
            prevLevel = level;
        }
        const viewportEl = document.querySelector('meta[name="viewport"]');
        const navEntry = performance.getEntriesByType('navigation')[0];
        const resources = performance.getEntriesByType('resource');
        const headScripts = Array.from(document.head?.querySelectorAll('script[src]') ?? []);
        const renderBlockingScripts = headScripts.filter((s) => !s.hasAttribute('async') && !s.hasAttribute('defer') && s.getAttribute('type') !== 'module').length;
        const imagesMissingSize = Array.from(document.querySelectorAll('img')).filter((img) => {
            const hasAttrs = img.hasAttribute('width') && img.hasAttribute('height');
            return !hasAttrs;
        }).length;
        const performanceMetrics = {
            ttfbMs: navEntry ? Math.max(0, Math.round(navEntry.responseStart - navEntry.requestStart)) : 0,
            domContentLoadedMs: navEntry
                ? Math.max(0, Math.round(navEntry.domContentLoadedEventEnd - navEntry.startTime))
                : 0,
            loadMs: navEntry ? Math.max(0, Math.round(navEntry.loadEventEnd - navEntry.startTime)) : 0,
            totalRequests: resources.length + 1,
            scriptCount: document.querySelectorAll('script').length,
            stylesheetCount: document.querySelectorAll('link[rel="stylesheet"]').length,
            imagesMissingSize,
            renderBlockingScripts,
        };
        const parseRgba = (str) => {
            const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
            if (!m)
                return null;
            return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] !== undefined ? Number(m[4]) : 1];
        };
        const toHex = (r, g, b) => '#' + [r, g, b].map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('').toUpperCase();
        const luminance = (r, g, b) => {
            const lin = [r, g, b].map((v) => {
                const s = v / 255;
                return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
            });
            return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
        };
        const contrastRatio = (l1, l2) => {
            const hi = Math.max(l1, l2);
            const lo = Math.min(l1, l2);
            return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2));
        };
        const effectiveBg = (el) => {
            let cur = el;
            while (cur) {
                const bg = parseRgba(getComputedStyle(cur).backgroundColor);
                if (bg && bg[3] > 0.2)
                    return [bg[0], bg[1], bg[2]];
                cur = cur.parentElement;
            }
            const bodyBg = parseRgba(getComputedStyle(document.body).backgroundColor);
            return bodyBg && bodyBg[3] > 0.2 ? [bodyBg[0], bodyBg[1], bodyBg[2]] : [255, 255, 255];
        };
        const buildSelector = (el) => {
            if (el.id)
                return `#${el.id}`;
            const tag = el.tagName.toLowerCase();
            const cls = typeof el.className === 'string' && el.className.trim()
                ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.')
                : '';
            return `${tag}${cls}`;
        };
        const suggestAccessibleHex = (fg, bg, required) => {
            const bgLum = luminance(bg[0], bg[1], bg[2]);
            const lighten = bgLum < 0.5;
            for (let step = 0; step <= 20; step++) {
                const t = step / 20;
                const target = lighten ? 255 : 12;
                const cand = [
                    fg[0] + (target - fg[0]) * t,
                    fg[1] + (target - fg[1]) * t,
                    fg[2] + (target - fg[2]) * t,
                ];
                if (contrastRatio(luminance(cand[0], cand[1], cand[2]), bgLum) >= required) {
                    return toHex(cand[0], cand[1], cand[2]);
                }
            }
            return lighten ? '#F1F5F9' : '#0B1220';
        };
        const seenPairs = new Set();
        const contrastChecks = [];
        const textCandidates = Array.from(document.querySelectorAll('h1, h2, h3, p, a, button, label, li, span'));
        for (const el of textCandidates) {
            if (contrastChecks.length >= 16)
                break;
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0)
                continue;
            const directText = Array.from(el.childNodes)
                .filter((n) => n.nodeType === 3)
                .map((n) => n.textContent?.trim() ?? '')
                .join(' ')
                .trim();
            if (!directText)
                continue;
            const cs = getComputedStyle(el);
            const fgRgba = parseRgba(cs.color);
            if (!fgRgba)
                continue;
            const fg = [fgRgba[0], fgRgba[1], fgRgba[2]];
            const bg = effectiveBg(el);
            const fgHex = toHex(fg[0], fg[1], fg[2]);
            const bgHex = toHex(bg[0], bg[1], bg[2]);
            const pairKey = `${fgHex}:${bgHex}:${el.tagName}`;
            if (seenPairs.has(pairKey))
                continue;
            seenPairs.add(pairKey);
            const fontSize = parseFloat(cs.fontSize) || 16;
            const fontWeight = parseInt(cs.fontWeight, 10) || 400;
            const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
            const required = isLarge ? 3.0 : 4.5;
            const ratio = contrastRatio(luminance(fg[0], fg[1], fg[2]), luminance(bg[0], bg[1], bg[2]));
            const passes = ratio >= required;
            contrastChecks.push({
                selector: buildSelector(el),
                text: directText.slice(0, 64),
                fg: fgHex,
                bg: bgHex,
                ratio,
                required,
                passes,
                suggestedFg: passes ? fgHex : suggestAccessibleHex(fg, bg, required),
            });
        }
        contrastChecks.sort((a, b) => Number(a.passes) - Number(b.passes) || a.ratio - b.ratio);
        const focusables = Array.from(document.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]')).filter((el) => {
            const rect = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return rect.width > 0 && rect.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
        });
        const firstLink = focusables[0];
        const hasSkipLink = Boolean(firstLink &&
            firstLink.tagName === 'A' &&
            (firstLink.getAttribute('href')?.startsWith('#') ||
                /skip/i.test(firstLink.textContent ?? '')));
        let positiveTabindexCount = 0;
        let missingFocusIndicatorCount = 0;
        const tabOrder = focusables.slice(0, 35).map((el, idx) => {
            const tiAttr = el.getAttribute('tabindex');
            const tabIndex = tiAttr !== null ? parseInt(tiAttr, 10) || 0 : 0;
            if (tabIndex > 0)
                positiveTabindexCount++;
            const cs = getComputedStyle(el);
            const hasFocusStyle = cs.outlineStyle !== 'none' || cs.outlineWidth !== '0px';
            if (!hasFocusStyle)
                missingFocusIndicatorCount++;
            const label = el.getAttribute('aria-label') ||
                el.textContent?.trim() ||
                el.getAttribute('placeholder') ||
                el.getAttribute('title') ||
                el.tagName.toLowerCase();
            return {
                index: idx + 1,
                tag: el.tagName.toLowerCase(),
                role: el.getAttribute('role') || el.tagName.toLowerCase(),
                label: label.slice(0, 56),
                selector: buildSelector(el),
                tabIndex,
                hasFocusStyle,
            };
        });
        return {
            title: document.title || '',
            lang: document.documentElement.getAttribute('lang') || '',
            h1Count: document.querySelectorAll('h1').length,
            headingJumps: Array.from(new Set(headingJumps)),
            hasMainLandmark: Boolean(document.querySelector('main, [role="main"]')),
            hasNavLandmark: Boolean(document.querySelector('nav, [role="navigation"]')),
            viewportMeta: viewportEl?.getAttribute('content') ?? null,
            domNodes: document.querySelectorAll('*').length,
            performanceMetrics,
            contrastChecks,
            keyboardAudit: {
                hasSkipLink,
                positiveTabindexCount,
                missingFocusIndicatorCount,
                focusableCount: focusables.length,
                tabOrder,
            },
        };
    }));
    const viewportTargets = [
        { name: 'Desktop', width: 1440, height: 900 },
        { name: 'Tablet', width: 768, height: 1024 },
        { name: 'Mobile', width: 390, height: 844 },
    ];
    const viewports = [];
    for (const vp of viewportTargets) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        const metrics = await page.evaluate(() => {
            const scrollWidth = document.documentElement.scrollWidth;
            const innerWidth = window.innerWidth;
            let smallTapTargets = 0;
            if (innerWidth <= 900) {
                const interactives = document.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea');
                for (const el of interactives) {
                    const rect = el.getBoundingClientRect();
                    const style = window.getComputedStyle(el);
                    if (rect.width === 0 ||
                        rect.height === 0 ||
                        style.display === 'none' ||
                        style.visibility === 'hidden') {
                        continue;
                    }
                    if (rect.width < 24 || rect.height < 24) {
                        smallTapTargets++;
                    }
                }
            }
            return {
                scrollWidth,
                overflowX: scrollWidth > innerWidth + 2,
                smallTapTargets,
            };
        });
        const notes = [];
        let status = 'pass';
        if (metrics.overflowX) {
            notes.push(`Horizontal overflow detected (${metrics.scrollWidth}px vs ${vp.width}px).`);
            status = 'fail';
        }
        else {
            notes.push('Fits cleanly without horizontal scroll.');
        }
        if (vp.name !== 'Desktop' && metrics.smallTapTargets > 0) {
            notes.push(`${metrics.smallTapTargets} interactive controls smaller than 24x24px.`);
            if (status === 'pass')
                status = 'warn';
        }
        viewports.push({
            name: vp.name,
            width: vp.width,
            height: vp.height,
            overflowX: metrics.overflowX,
            scrollWidth: metrics.scrollWidth,
            smallTapTargets: metrics.smallTapTargets,
            status,
            notes,
        });
    }
    const impactWeight = {
        critical: 0,
        serious: 1,
        moderate: 2,
        minor: 3,
    };
    const violations = rawOutput.violations
        .map((rule) => {
        const impact = rule.impact ?? 'moderate';
        const cleanTags = rule.tags.filter((t) => t.startsWith('wcag') || t === 'best-practice');
        return {
            id: rule.id,
            impact,
            title: rule.help,
            description: rule.description,
            referenceUrl: getWcagReferenceUrl(cleanTags),
            wcagTags: cleanTags,
            wcagLevel: classifyWcagLevel(rule.tags),
            nodes: rule.nodes.map((node) => ({
                target: formatTargetSelector(node.target),
                html: node.html,
                failureSummary: node.failureSummary ?? '',
                fix: buildCodeFix(rule.id, node.html, node.failureSummary ?? ''),
            })),
        };
    })
        .sort((a, b) => impactWeight[a.impact] - impactWeight[b.impact]);
    const passes = rawOutput.passes.map((rule) => ({
        id: rule.id,
        description: rule.help,
        wcagTags: rule.tags.filter((t) => t.startsWith('wcag') || t === 'best-practice'),
        nodesCount: rule.nodes.length,
    }));
    const incomplete = rawOutput.incomplete.map((rule) => ({
        id: rule.id,
        impact: rule.impact ?? 'moderate',
        description: rule.help,
        referenceUrl: getWcagReferenceUrl(rule.tags),
        nodesCount: rule.nodes.length,
    }));
    const summary = {
        critical: violations.filter((v) => v.impact === 'critical').length,
        serious: violations.filter((v) => v.impact === 'serious').length,
        moderate: violations.filter((v) => v.impact === 'moderate').length,
        minor: violations.filter((v) => v.impact === 'minor').length,
        totalIssues: violations.length,
        totalNodes: violations.reduce((acc, v) => acc + v.nodes.length, 0),
        passedRules: passes.length,
        incompleteRules: incomplete.length,
    };
    const securityChecks = evaluateSecurityChecks(mode, targetLabel, responseHeaders);
    const structureChecks = evaluateStructureChecks(domAudit);
    const performanceChecks = evaluatePerformanceChecks(domAudit.performanceMetrics, domAudit.domNodes);
    const { score, categoryScores } = computeScores(summary, structureChecks, viewports, securityChecks, performanceChecks, mode);
    return {
        id: crypto.randomUUID(),
        userId,
        mode,
        target: targetLabel,
        pageTitle: domAudit.title || targetLabel,
        scannedAt: new Date().toISOString(),
        durationMs: Date.now() - startedAt,
        domNodes: domAudit.domNodes,
        score,
        summary,
        categoryScores,
        violations,
        passes,
        incomplete,
        viewports,
        securityChecks,
        structureChecks,
        performanceChecks,
        performanceMetrics: domAudit.performanceMetrics,
        contrastChecks: domAudit.contrastChecks,
        keyboardAudit: domAudit.keyboardAudit,
    };
}
export async function runAccessibilityScan(input) {
    const startedAt = Date.now();
    const browser = await getBrowser();
    let targetLabel = 'HTML Snippet';
    let responseHeaders = {};
    if (input.mode === 'url') {
        targetLabel = normalizeAndValidateUrl(input.url ?? '');
    }
    const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        bypassCSP: true,
        ignoreHTTPSErrors: true,
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 LumoraAuditBot/1.0',
    });
    try {
        const page = await context.newPage();
        page.setDefaultTimeout(20000);
        if (input.mode === 'url') {
            const response = await page.goto(targetLabel, {
                waitUntil: 'domcontentloaded',
                timeout: 25000,
            });
            try {
                await page.waitForLoadState('networkidle', { timeout: 4500 });
            }
            catch {
                // Long-polling connections can hold networkidle open after DOM ready.
            }
            if (response) {
                responseHeaders = await response.allHeaders();
            }
        }
        else {
            await page.setContent(input.html ?? '', { waitUntil: 'domcontentloaded' });
        }
        return await auditLoadedPage(page, input.mode, targetLabel, responseHeaders, input.userId, startedAt);
    }
    finally {
        await context.close();
    }
}
export async function runSiteCrawl(input) {
    const entryUrl = normalizeAndValidateUrl(input.url);
    const limit = Math.min(5, Math.max(1, input.maxPages ?? 5));
    const browser = await getBrowser();
    const origin = new URL(entryUrl).origin;
    const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        bypassCSP: true,
        ignoreHTTPSErrors: true,
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 LumoraAuditBot/1.0',
    });
    const queue = [entryUrl];
    const visited = new Set();
    const reports = [];
    try {
        while (queue.length > 0 && reports.length < limit) {
            const nextUrl = queue.shift();
            const normalized = nextUrl.replace(/#.*$/, '');
            if (visited.has(normalized))
                continue;
            visited.add(normalized);
            const startedAt = Date.now();
            const page = await context.newPage();
            page.setDefaultTimeout(20000);
            try {
                const response = await page.goto(normalized, {
                    waitUntil: 'domcontentloaded',
                    timeout: 20000,
                });
                try {
                    await page.waitForLoadState('networkidle', { timeout: 3000 });
                }
                catch {
                    // Ignore long-polling network idle timeouts.
                }
                const headers = response ? await response.allHeaders() : {};
                if (reports.length === 0) {
                    const discoveredLinks = await page.evaluate((baseOrigin) => {
                        const links = Array.from(document.querySelectorAll('a[href]'))
                            .map((a) => a.href)
                            .filter((href) => {
                            try {
                                const u = new URL(href);
                                return (u.origin === baseOrigin &&
                                    (u.protocol === 'http:' || u.protocol === 'https:') &&
                                    !/\.(pdf|zip|png|jpe?g|svg|webp|mp4|css|js)$/i.test(u.pathname));
                            }
                            catch {
                                return false;
                            }
                        });
                        return Array.from(new Set(links)).slice(0, 12);
                    }, origin);
                    for (const link of discoveredLinks) {
                        const clean = link.replace(/#.*$/, '');
                        if (!visited.has(clean) && !queue.includes(clean)) {
                            queue.push(clean);
                        }
                    }
                }
                const report = await auditLoadedPage(page, 'url', normalized, headers, input.userId, startedAt);
                reports.push(report);
            }
            catch {
                // Skip broken sub-routes during multi-page crawl as long as entry succeeds.
                if (reports.length === 0) {
                    throw new Error(`Unable to load ${normalized} for crawling.`);
                }
            }
            finally {
                await page.close();
            }
        }
    }
    finally {
        await context.close();
    }
    const pages = reports.map((r) => ({
        scanId: r.id,
        url: r.target,
        pageTitle: r.pageTitle,
        score: r.score,
        totalIssues: r.summary.totalIssues,
        critical: r.summary.critical,
        serious: r.summary.serious,
        durationMs: r.durationMs,
    }));
    const averageScore = pages.length > 0
        ? Math.round(pages.reduce((acc, p) => acc + p.score, 0) / pages.length)
        : 0;
    const totalIssues = pages.reduce((acc, p) => acc + p.totalIssues, 0);
    return {
        crawl: {
            startUrl: entryUrl,
            crawledAt: new Date().toISOString(),
            pagesScanned: pages.length,
            averageScore,
            totalIssues,
            pages,
        },
        reports,
    };
}
