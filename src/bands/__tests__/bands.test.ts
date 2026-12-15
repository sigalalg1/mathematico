import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BANDS,
  bandForGrade,
  getActiveBand,
  isGradeInBand,
  parseBandId,
  setActiveBandOverride,
} from '../bands';
import { getGrades } from '../../data/grades';
import { getTopicsForGrade, getTopics } from '../../data/topics';
import { getActivityLicenseInfo } from '../../licensing/activityRegistry';
import { gradeToAgeBand } from '../../licensing/policy';

afterEach(() => {
  setActiveBandOverride(undefined);
  vi.unstubAllEnvs();
});

describe('band table', () => {
  it('splits grades 1-6 and 7-9 with no overlap', () => {
    expect(BANDS.primary.grades).toEqual([1, 2, 3, 4, 5, 6]);
    expect(BANDS.middle.grades).toEqual([7, 8, 9]);
    expect(BANDS.primary.names.he).toBe('Mathletica יסודי');
    expect(BANDS.middle.names.he).toBe('Mathletica חטיבה');
  });

  it('maps grades to bands', () => {
    expect([1, 6].map(bandForGrade)).toEqual(['primary', 'primary']);
    expect([7, 9].map(bandForGrade)).toEqual(['middle', 'middle']);
    expect(bandForGrade(0)).toBeNull();
    expect(bandForGrade(10)).toBeNull();
  });

  it('parses only known band ids', () => {
    expect(parseBandId('primary')).toBe('primary');
    expect(parseBandId('middle')).toBe('middle');
    expect(parseBandId('other')).toBeNull();
    expect(parseBandId(undefined)).toBeNull();
  });

  it('keeps the licensing display bands in step with the band table', () => {
    for (const grade of BANDS.middle.grades) expect(gradeToAgeBand(grade)).toBe('7-9');
    for (const grade of BANDS.primary.grades) expect(['1-2', '3-6']).toContain(gradeToAgeBand(grade));
  });
});

describe('active band', () => {
  it('is null (all grades) when VITE_BAND is unset', () => {
    vi.stubEnv('VITE_BAND', '');
    expect(getActiveBand()).toBeNull();
    expect(isGradeInBand(1)).toBe(true);
    expect(isGradeInBand(7)).toBe(true);
  });

  it('reads VITE_BAND', () => {
    vi.stubEnv('VITE_BAND', 'middle');
    expect(getActiveBand()).toBe('middle');
    expect(isGradeInBand(7)).toBe(true);
    expect(isGradeInBand(4)).toBe(false);
  });

  it('can be overridden for tests and restored', () => {
    setActiveBandOverride('primary');
    expect(getActiveBand()).toBe('primary');
    setActiveBandOverride(null);
    expect(getActiveBand()).toBeNull();
    setActiveBandOverride(undefined);
    vi.stubEnv('VITE_BAND', 'primary');
    expect(getActiveBand()).toBe('primary');
  });
});

describe('grade, topic and activity filtering', () => {
  it('lists every grade with no band', () => {
    expect(getGrades().map((g) => g.id)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('primary lists only grades 1-6 and their topics', () => {
    setActiveBandOverride('primary');
    expect(getGrades().map((g) => g.id)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(getTopicsForGrade(7)).toEqual([]);
    expect(getTopics().every((topic) => topic.gradeId <= 6)).toBe(true);
    expect(getTopicsForGrade(4).length).toBeGreaterThan(0);
  });

  it('middle lists only grades 7-9 and their topics', () => {
    setActiveBandOverride('middle');
    expect(getGrades().map((g) => g.id)).toEqual([7]);
    expect(getTopicsForGrade(4)).toEqual([]);
    expect(getTopics().every((topic) => topic.gradeId >= 7)).toBe(true);
    expect(getTopicsForGrade(7).length).toBeGreaterThan(0);
  });

  it('the activity registry only knows the active band', () => {
    const grade7Path = '/grade/7/signed-numbers/addition';
    const grade4Path = '/grade/4/multiplication/multiplication-tables';
    expect(getActivityLicenseInfo(grade7Path)).toBeDefined();
    expect(getActivityLicenseInfo(grade4Path)).toBeDefined();
    setActiveBandOverride('primary');
    expect(getActivityLicenseInfo(grade7Path)).toBeUndefined();
    expect(getActivityLicenseInfo(grade4Path)).toBeDefined();
    setActiveBandOverride('middle');
    expect(getActivityLicenseInfo(grade4Path)).toBeUndefined();
    expect(getActivityLicenseInfo(grade7Path)).toBeDefined();
  });
});
