import type { FastifyInstance } from 'fastify';
import { indexNowKey, renderIndexNowKeyFile, renderLlmsTxt, renderSitemap } from './seoFiles.js';

/**
 * Sitemap, llms.txt and the IndexNow key file.
 *
 * Kept in its own module so `index.ts` does not grow another twenty lines of
 * route bodies, and because these three exist for the same reason: telling
 * crawlers and answer engines what this site actually contains.
 */
export function registerSeoRoutes(app: FastifyInstance): void {
  app.get('/sitemap.xml', async (_request, reply) =>
    reply
      .type('application/xml; charset=utf-8')
      .header('Cache-Control', 'public, max-age=3600')
      .send(renderSitemap()),
  );

  app.get('/llms.txt', async (_request, reply) =>
    reply
      .type('text/plain; charset=utf-8')
      .header('Cache-Control', 'public, max-age=3600')
      .send(renderLlmsTxt()),
  );

  // IndexNow verifies ownership by fetching /<key>.txt and comparing the body.
  // Unset key means no route: a stray key file would be a public claim we do not
  // actually submit to.
  const key = indexNowKey();
  if (!key) return;

  app.get(`/${key}.txt`, async (_request, reply) =>
    reply.type('text/plain; charset=utf-8').send(renderIndexNowKeyFile(key)),
  );
}
