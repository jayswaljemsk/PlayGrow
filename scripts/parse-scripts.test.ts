import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { areaFromLabel, parseBandFile, parseIndexFile } from './parse-scripts';

const dir = join(import.meta.dirname, '..', 'content', 'scripts');

describe('pilot script parser', () => {
  it('maps area labels to the 6 Growth Areas', () => {
    expect(areaFromLabel('Think & Solve (self-control) + Feel & Connect')).toEqual(['think', 'feel']);
    expect(areaFromLabel('Feel & Connect + Move')).toEqual(['feel', 'move']);
    expect(areaFromLabel('Reinforcement + Papa Play')).toEqual([]);
  });

  for (const band of ['A_24-35', 'B_36-47', 'C_48-59', 'D_60-71']) {
    it(`parses every game in band ${band[0]} with the mandatory fields`, () => {
      const parsed = parseBandFile(readFileSync(join(dir, `Band_${band}_months.md`), 'utf8'));
      expect(parsed.games).toHaveLength(20);
      for (const g of parsed.games) {
        // Doc 05: safety must exist and is shown before "Start playing".
        expect(g.safety.length).toBeGreaterThan(0);
        expect(g.why.length).toBeGreaterThan(10);
        expect(g.steps.length).toBeGreaterThan(0);
        expect(g.audioScript.hi && g.audioScript.en).toBeTruthy();
      }
      expect(parsed.band.standingSafety).not.toBe('');
    });
  }

  it('parses micro-lessons and keep-aside lists', () => {
    const shared = parseIndexFile(readFileSync(join(dir, '00_Pilot_Scripts_Index.md'), 'utf8'));
    expect(shared.microLessons.map((m) => m.day)).toEqual([1, 3, 4, 7, 8, 9, 11, 13, 15, 16, 18, 20]);
    expect(shared.keepAside).toHaveLength(3);
  });
});
