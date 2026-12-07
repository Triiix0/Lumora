import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.js';
import type { UserPublic } from './types.js';

export const SESSION_COOKIE_NAME = 'lumora_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14;

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: string;
}

interface SessionUserRow {
  id: string;
  name: string;
  email: string;
  created_at: string;
  expires_at: string;
}

const sessionUsers = new WeakMap<Request, UserPublic | null>();

export function getRequestUser(req: Request): UserPublic | null {
  return sessionUsers.get(req) ?? null;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function createSession(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

  db.prepare(
    'INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'
  ).run(token, userId, now.toISOString(), expiresAt.toISOString());

  return token;
}

export function deleteSession(token: string): void {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export function findUserByEmail(email: string): UserRow | null {
  const row = db
    .prepare('SELECT id, name, email, password_hash, created_at FROM users WHERE email = ?')
    .get(email.trim().toLowerCase()) as UserRow | undefined;
  return row ?? null;
}

export function createUser(name: string, email: string, password: string): UserPublic {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = name.trim();
  const passwordHash = hashPassword(password);

  db.prepare(
    'INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(id, cleanName, cleanEmail, passwordHash, createdAt);

  return { id, name: cleanName, email: cleanEmail, createdAt };
}

export function updateUserName(userId: string, name: string): UserPublic | null {
  const cleanName = name.trim();
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(cleanName, userId);
  const row = db
    .prepare('SELECT id, name, email, created_at FROM users WHERE id = ?')
    .get(userId) as { id: string; name: string; email: string; created_at: string } | undefined;
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.created_at,
  };
}

export function getUserFromToken(token: string | undefined): UserPublic | null {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token) as SessionUserRow | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    deleteSession(token);
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.created_at,
  };
}

export function attachSession(req: Request, _res: Response, next: NextFunction): void {
  const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  sessionUsers.set(req, getUserFromToken(token));
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!getRequestUser(req)) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  next();
}

export function ensureDemoAccount(): void {
  const demoEmail = 'demo@lumora.dev';
  const existing = findUserByEmail(demoEmail);
  if (existing) return;
  createUser('Alex Rivera', demoEmail, 'lumora-demo-2026');
}
