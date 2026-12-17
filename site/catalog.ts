/**
 * The curated PDB entries and AlphaFold models (data/popularPdbs.json,
 * data/alphafold.json): the structure pages the site wants in search results.
 *
 * Any other PDB ID or UniProt accession still gets a working page, but with
 * `noindex, follow`, and links to it carry rel="nofollow". Without that, the
 * related entries on /pdb pages and the PDB table on /af pages lead crawlers
 * through the whole PDB.
 */
import pdbData from '../data/popularPdbs.json';
import afData from '../data/alphafold.json';
import type { AfSeed, PdbSeed } from './dataTypes';
import { escapeHtml } from './render/html';

export const CATALOG_PDB_IDS: ReadonlySet<string> = new Set((pdbData as { pdbs: PdbSeed[] }).pdbs.map((p) => p.id));
export const CATALOG_AF_IDS: ReadonlySet<string> = new Set((afData as { entries: AfSeed[] }).entries.map((a) => a.id));

export type CatalogKind = 'pdb' | 'af';

/** Whether a PDB ID or UniProt accession is curated. Case-insensitive, like the routes. */
export function inCatalog(kind: CatalogKind, id: string): boolean {
  return (kind === 'pdb' ? CATALOG_PDB_IDS : CATALOG_AF_IDS).has(id.toUpperCase());
}

/** Robots value for a structure page that exists. */
export function structureRobots(kind: CatalogKind, id: string): string {
  return inCatalog(kind, id) ? 'index, follow' : 'noindex, follow';
}

/**
 * Link to a structure page: `/pdb/:id` or `/af/:id`, with rel="nofollow" when
 * the ID is not curated. `labelHtml` is inserted as is, so escape it first.
 */
export function structureAnchor(kind: CatalogKind, id: string, labelHtml: string): string {
  const rel = inCatalog(kind, id) ? '' : ' rel="nofollow"';
  return `<a href="/${kind}/${escapeHtml(id)}"${rel}>${labelHtml}</a>`;
}
