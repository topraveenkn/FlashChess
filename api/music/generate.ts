import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleMusicGenerate } from '../../server/musicHandler.ts';

// Vercel serverless function. Vercel routes /api/music/generate to this file.
// The same logic runs on the Express server (local dev and Render).

interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

function parseBody(body: unknown): unknown {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return null;
    }
  }
  return body;
}

export default async function handler(req: VercelRequest, res: ServerResponse): Promise<void> {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed. Use POST.' }));
    return;
  }

  try {
    const result = await handleMusicGenerate(parseBody(req.body));
    res.statusCode = result.status;
    res.end(JSON.stringify(result.body));
  } catch (err) {
    res.statusCode = 500;
    res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Unknown server error.' }));
  }
}

// Music generation can take longer than the default function timeout.
export const config = { maxDuration: 60 };
