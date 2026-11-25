import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { UnauthorizedError } from '../utils/errors.js';
import { pool, isPgConnected } from '../db/index.js';

interface AuthUser {
  id: string;
  email: string;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const SEEDED_DEMO_USER: AuthUser = {
  id: 'a0000000-0000-0000-0000-000000000001',
  email: 'demo@yourcinema.com',
  name: 'Cinema Enthusiast',
};

// A Postgres deployment may already hold the demo account under a different
// UUID (older seed). Resolve it once so the local dev fallback actually sees
// that user's library instead of an empty, non-existent id.
let resolvedDemoUser: AuthUser | null = null;
let demoUserLookup: Promise<AuthUser> | null = null;

async function getFallbackDemoUser(): Promise<AuthUser> {
  if (resolvedDemoUser) return resolvedDemoUser;
  if (!isPgConnected) return SEEDED_DEMO_USER;
  if (!demoUserLookup) {
    demoUserLookup = pool
      .query("SELECT id, email, name FROM users WHERE lower(email) = 'demo@yourcinema.com' LIMIT 1")
      .then((result) => {
        const row = result.rows[0];
        resolvedDemoUser = row
          ? { id: row.id, email: row.email, name: row.name || 'Cinema Enthusiast' }
          : SEEDED_DEMO_USER;
        return resolvedDemoUser!;
      })
      .catch(() => SEEDED_DEMO_USER)
      .finally(() => {
        demoUserLookup = null;
      });
  }
  return demoUserLookup;
}

export async function authenticate(req: Request, res: Response, next: NextFunction) {
  try {
    let token: string | undefined;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    } else if (req.cookies && req.cookies.access_token) {
      token = req.cookies.access_token;
    }

    if (!token) {
      // Default to demo user for seamless local preview if unauthenticated
      if (process.env.NODE_ENV !== 'production') {
        req.user = await getFallbackDemoUser();
        return next();
      }
      throw new UnauthorizedError('Authentication token missing. Please sign in.');
    }

    const decoded = jwt.verify(token, config.jwt.secret) as AuthUser;
    req.user = decoded;
    return next();
  } catch (err: any) {
    if (process.env.NODE_ENV !== 'production') {
      req.user = await getFallbackDemoUser();
      return next();
    }
    return next(new UnauthorizedError('Invalid or expired session. Please sign in again.'));
  }
}
