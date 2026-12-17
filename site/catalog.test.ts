// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { CATALOG_AF_IDS, CATALOG_PDB_IDS, inCatalog, structureAnchor, structureRobots } from './catalog';

describe('catalog', () => {
  it('holds the curated lists', () => {
    expect(CATALOG_PDB_IDS.has('4HHB')).toBe(true);
    expect(CATALOG_AF_IDS.has('P69905')).toBe(true);
  });

  it('matches IDs in any case, per kind', () => {
    expect(inCatalog('pdb', '4HHB')).toBe(true);
    expect(inCatalog('pdb', '4hhb')).toBe(true);
    expect(inCatalog('pdb', '2W72')).toBe(false);
    expect(inCatalog('af', 'P69905')).toBe(true);
    expect(inCatalog('af', 'O15350')).toBe(false);
    // A curated ID of the other kind doesn't count.
    expect(inCatalog('af', '4HHB')).toBe(false);
  });

  it('gives robots and links by catalog membership', () => {
    expect(structureRobots('pdb', '4HHB')).toBe('index, follow');
    expect(structureRobots('af', 'O15350')).toBe('noindex, follow');
    expect(structureAnchor('pdb', '4HHB', '4HHB')).toBe('<a href="/pdb/4HHB">4HHB</a>');
    expect(structureAnchor('af', 'O15350', '<b>x</b>')).toBe('<a href="/af/O15350" rel="nofollow"><b>x</b></a>');
  });
});
