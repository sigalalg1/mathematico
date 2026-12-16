import { describe, expect, it } from 'vitest';
import { getPickerGrades, getPickerTopics } from '../catalog';
import { DEFAULT_SUBJECT_TONE, SUBJECT_TONES, subjectToneForActivity, subjectToneForTopic } from '../subjectTone';

describe('subject tones', () => {
  it('maps real topic ids onto the prototype tone sets', () => {
    expect(subjectToneForTopic('fractionsPart1')).toBe('fractions');
    expect(subjectToneForTopic('grade5Percent')).toBe('fractions');
    expect(subjectToneForTopic('geometry4')).toBe('geometry');
    expect(subjectToneForTopic('multiplication')).toBe('multiply');
    expect(subjectToneForTopic('grade3Times10')).toBe('multiply');
    expect(subjectToneForTopic('grade2Tables')).toBe('multiply');
    expect(subjectToneForTopic('grade3Time')).toBe('time');
    expect(subjectToneForTopic('grade5Average')).toBe('data');
    expect(subjectToneForTopic('g1AddSubTo10')).toBe('numbers');
  });

  it('falls back to the default tone for unknown or missing ids', () => {
    expect(subjectToneForTopic('somethingNew')).toBe(DEFAULT_SUBJECT_TONE);
    expect(subjectToneForTopic(null)).toBe(DEFAULT_SUBJECT_TONE);
    expect(subjectToneForTopic(undefined)).toBe(DEFAULT_SUBJECT_TONE);
    expect(subjectToneForActivity('not-a-real-activity')).toBe(DEFAULT_SUBJECT_TONE);
  });

  it('gives every picker topic a valid tone and uses more than one tone', () => {
    const used = new Set<string>();
    for (const gradeId of getPickerGrades()) {
      for (const topic of getPickerTopics(gradeId)) {
        const tone = subjectToneForTopic(topic.id);
        expect(SUBJECT_TONES).toContain(tone);
        used.add(tone);
        for (const activity of topic.activities) expect(subjectToneForActivity(activity.id)).toBe(tone);
      }
    }
    expect(used.size).toBeGreaterThanOrEqual(4);
  });
});
