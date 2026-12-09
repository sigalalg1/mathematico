import { describe, expect, it } from 'vitest';
import { isolateRuns } from '../isolateRuns';

const LRI = '⁦';
const PDI = '⁩';
const iso = (text: string) => `${LRI}${text}${PDI}`;

describe('isolateRuns', () => {
  it('keeps a whole equation of isolated values together as one left-to-right unit', () => {
    const text = `זווית ${iso('∠DAE')} = ${iso('42°')}. מה גודל`;
    expect(isolateRuns('triUnit.sum.q.x', text)).toBe(`זווית ${LRI}${iso('∠DAE')} = ${iso('42°')}${PDI}. מה גודל`);
  });

  it('keeps brackets, operators and number lists inside the run', () => {
    expect(isolateRuns('triUnit.iso.x.twoCases', `(${iso('20')} − ${iso('5')}) ÷ 2 = ${iso('7')} ס״מ`)).toBe(`${LRI}(${iso('20')} − ${iso('5')}) ÷ 2 = ${iso('7')}${PDI} ס״מ`);
    expect(isolateRuns('triUnit.iso.x.identifyYes', `שוות (${iso('5')}, ${iso('5')}, ${iso('8')})`)).toContain(`${LRI}(${iso('5')}, ${iso('5')}, ${iso('8')})${PDI}`);
  });

  it('keeps the Hebrew operators (a dot and a division colon) inside the run, but not a sentence colon', () => {
    expect(isolateRuns('areaUnit.q.x', `ההיקף ${iso('2')} · ${iso('5')} : ${iso('1')} = ${iso('10')} ס״מ`)).toBe(`ההיקף ${LRI}${iso('2')} · ${iso('5')} : ${iso('1')} = ${iso('10')}${PDI} ס״מ`);
    expect(isolateRuns('areaUnit.q.x', `שימו לב: ${iso('5')} ס״מ`)).toBe(`שימו לב: ${iso('5')} ס״מ`);
  });

  it('keeps a value and its unit together in cuboid copy, so a right-to-left line does not show "cm 5"', () => {
    expect(isolateRuns('cuboidUnit.volume.q.volume', `תיבה ${iso('3')} על ${iso('5')} ${iso('cm')}`)).toBe(`תיבה ${iso('3')} על ${iso('5 cm')}`);
    expect(isolateRuns('cuboidUnit.surface.q.surface', `הנפח ${iso('12')} ${iso('cm³')}`)).toBe(`הנפח ${iso('12 cm³')}`);
  });

  it('leaves a lone value and copy of other units alone', () => {
    expect(isolateRuns('triUnit.sum.q.x', `זווית ${iso('42°')} בלבד`)).toBe(`זווית ${iso('42°')} בלבד`);
    const other = `${iso('a')} + ${iso('b')}`;
    expect(isolateRuns('angleUnit.sum.q.x', other)).toBe(other);
  });
});
