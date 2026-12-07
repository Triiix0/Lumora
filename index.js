import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import { z } from 'zod';
import { attachSession, createSession, createUser, deleteSession, ensureDemoAccount, findUserByEmail, getRequestUser, requireAuth, SESSION_COOKIE_NAME, updateUserName, verifyPassword, } from './auth.js';
import { buildHtmlReport, buildMarkdownFixPlan, deleteScanById, getScanById, listScansForUser, saveScanReport, } from './reports.js';
import { runAccessibilityScan, runSiteCrawl } from './scanner.js';
ensureDemoAccount();
const app = express();
const port = Number(process.env.PORT) || 3001;
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(attachSession);
const registerSchema = z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email(),
    password: z.string().min(6).max(128),
});
const loginSchema = z.object({
    email: z.string().trim().email(),
    password: z.string().min(1),
});
const scanSchema = z.discriminatedUnion('mode', [
    z.object({
        mode: z.literal('url'),
        url: z.string().trim().min(3).max(1024),
    }),
    z.object({
        mode: z.literal('html'),
        html: z.string().trim().min(1).max(400000),
    }),
]);
const crawlSchema = z.object({
    url: z.string().trim().min(3).max(1024),
    maxPages: z.number().int().min(1).max(5).optional(),
});
function setSessionCookie(res, token) {
    res.cookie(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 1000 * 60 * 60 * 24 * 14,
    });
}
function paramId(req) {
    const raw = req.params.id;
    return Array.isArray(raw) ? raw[0] ?? '' : raw ?? '';
}
app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'lumora-api' });
});
app.get('/api/auth/me', (req, res) => {
    res.json({ user: getRequestUser(req) });
});
app.post('/api/auth/register', (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid registration details' });
        return;
    }
    const existing = findUserByEmail(parsed.data.email);
    if (existing) {
        res.status(409).json({ error: 'An account with that email already exists.' });
        return;
    }
    const user = createUser(parsed.data.name, parsed.data.email, parsed.data.password);
    const token = createSession(user.id);
    setSessionCookie(res, token);
    res.status(201).json({ user });
});
app.post('/api/auth/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: 'Enter a valid email and password.' });
        return;
    }
    const record = findUserByEmail(parsed.data.email);
    if (!record || !verifyPassword(parsed.data.password, record.password_hash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
    }
    const token = createSession(record.id);
    setSessionCookie(res, token);
    res.json({
        user: {
            id: record.id,
            name: record.name,
            email: record.email,
            createdAt: record.created_at,
        },
    });
});
app.post('/api/auth/logout', (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (token) {
        deleteSession(token);
    }
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.json({ ok: true });
});
app.patch('/api/auth/profile', requireAuth, (req, res) => {
    const user = getRequestUser(req);
    const schema = z.object({ name: z.string().trim().min(2).max(80) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
        return;
    }
    const updated = updateUserName(user.id, parsed.data.name);
    res.json({ user: updated });
});
app.post('/api/scans', async (req, res) => {
    const parsed = scanSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid scan request.' });
        return;
    }
    const user = getRequestUser(req);
    try {
        const report = await runAccessibilityScan({
            mode: parsed.data.mode,
            url: parsed.data.mode === 'url' ? parsed.data.url : undefined,
            html: parsed.data.mode === 'html' ? parsed.data.html : undefined,
            userId: user?.id ?? null,
        });
        saveScanReport(report);
        res.status(201).json({ report });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to complete accessibility scan.';
        res.status(422).json({ error: message });
    }
});
app.post('/api/crawl', async (req, res) => {
    const parsed = crawlSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid crawl request.' });
        return;
    }
    const user = getRequestUser(req);
    try {
        const { crawl, reports } = await runSiteCrawl({
            url: parsed.data.url,
            maxPages: parsed.data.maxPages ?? 5,
            userId: user?.id ?? null,
        });
        for (const report of reports) {
            saveScanReport(report);
        }
        res.status(201).json({ crawl });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to complete site crawl.';
        res.status(422).json({ error: message });
    }
});
app.get('/api/scans', requireAuth, (req, res) => {
    const user = getRequestUser(req);
    const scans = listScansForUser(user.id);
    res.json({ scans });
});
app.get('/api/scans/:id', (req, res) => {
    const user = getRequestUser(req);
    const report = getScanById(paramId(req), user?.id ?? null);
    if (!report) {
        res.status(404).json({ error: 'Scan report not found.' });
        return;
    }
    res.json({ report });
});
app.get('/api/scans/:id/export', (req, res) => {
    const user = getRequestUser(req);
    const report = getScanById(paramId(req), user?.id ?? null);
    if (!report) {
        res.status(404).json({ error: 'Scan report not found.' });
        return;
    }
    const format = req.query.format === 'html' ? 'html' : req.query.format === 'md' ? 'md' : 'json';
    const safeSlug = report.target
        .replace(/^https?:\/\//i, '')
        .replace(/[^a-z0-9.-]+/gi, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48) || 'scan';
    if (format === 'html') {
        const html = buildHtmlReport(report);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="lumora-${safeSlug}.html"`);
        res.send(html);
        return;
    }
    if (format === 'md') {
        const md = buildMarkdownFixPlan(report);
        res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="lumora-${safeSlug}-fixes.md"`);
        res.send(md);
        return;
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="lumora-${safeSlug}.json"`);
    res.send(JSON.stringify(report, null, 2));
});
app.delete('/api/scans/:id', requireAuth, (req, res) => {
    const user = getRequestUser(req);
    const deleted = deleteScanById(paramId(req), user.id);
    if (!deleted) {
        res.status(404).json({ error: 'Scan report not found.' });
        return;
    }
    res.json({ ok: true });
});
const distPath = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
    });
}
app.listen(port, () => {
    console.log(`LUMORA server listening on http://localhost:${port}`);
});
