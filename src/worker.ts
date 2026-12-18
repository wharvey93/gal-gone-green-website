// Cloudflare Worker entry point.
// Handles /api/* routes, 301s extensionless page URLs onto their trailing
// slash, and falls through to the static assets bundle built by Astro
// (bound as ASSETS via wrangler.jsonc).

import { handleSubmitQuote, type Env as SubmitEnv } from '../functions/api/submit-quote';
import {
  runHealthCheck,
  sendHealthAlert,
  type HealthEnv,
} from '../functions/health-check';
import { trailingSlashRedirectUrl } from './lib/trailing-slash';

interface WorkerEnv extends SubmitEnv, HealthEnv {
  ASSETS: Fetcher;
}

export default {
  async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/submit-quote') {
      if (request.method !== 'POST') {
        return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });
      }
      return handleSubmitQuote(request, env, ctx);
    }

    // Pages are published at the trailing-slash URL. Do this before ASSETS:
    // Cloudflare's default HTML handling would otherwise answer /about with a
    // 307 to /about/. Requires assets.run_worker_first (see wrangler.jsonc).
    const permanent = trailingSlashRedirectUrl(url, request.method);
    if (permanent) {
      return Response.redirect(permanent, 301);
    }

    if (url.pathname === '/api/health') {
      // On-demand health check. Anyone can hit this — it's read-only and
      // only reports pass/fail per integration, no secrets. Useful for
      // manual verification after a deploy or when debugging.
      const report = await runHealthCheck(env);
      return new Response(JSON.stringify(report, null, 2), {
        status: report.ok ? 200 : 503,
        headers: { 'content-type': 'application/json' },
      });
    }

    return env.ASSETS.fetch(request);
  },

  async scheduled(event: ScheduledEvent, env: WorkerEnv, ctx: ExecutionContext): Promise<void> {
    // Daily cron — see wrangler.jsonc for schedule.
    const report = await runHealthCheck(env);
    console.log('[health-check]', JSON.stringify(report));
    if (!report.ok) {
      ctx.waitUntil(sendHealthAlert(env, report));
    }
  },
};
