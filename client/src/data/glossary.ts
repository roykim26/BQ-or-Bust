/**
 * The glossary data now lives in the shared workspace, because the server-side
 * prerender needs the exact same text that the React page renders. Keeping a
 * second copy here is how the two drift apart, and a drifted definition is worse
 * than no prerender at all.
 */
export {
  GLOSSARY_CATEGORIES,
  GLOSSARY_TERMS,
  PACE_TARGETS,
  findGlossaryTerm,
  glossarySlug,
  glossaryTermsByCategory,
} from '@bq-or-bust/engine';
export type { GlossaryCategory, GlossaryTerm, PaceTarget } from '@bq-or-bust/engine';
