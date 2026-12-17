import { describe, expect, it } from 'vitest';
import { grades } from '../../data/grades';
import { getTopicsForGrade, gradeHasContent, TOPIC_GAMES, topics } from '../../data/topics';
import { getTrainingActivity } from '../../training/registry';
import { getActivityLicenseInfo } from '../../licensing/activityRegistry';
import { getPickerTopics } from '../../topicsPicker/catalog';
import { getExamTopics } from '../../exam/examCatalog';
import { TOPIC_MOTIF } from '../../pages/topicMotifs';
import { grade6Activities, grade6Packages, grade6TopicGames, grade6TopicMotifs, grade6Topics } from '../registry';
import { grade6Routes } from '../routes';

describe('the Grade 6 shell discovers its packages', () => {
  it('finds every package folder through its registry.ts and merges their topics, games, motifs and activities', () => {
    expect(grade6Packages.map((pkg) => pkg.id)).toContain('fractions');
    expect(new Set(grade6Packages.map((pkg) => pkg.id)).size).toBe(grade6Packages.length);
    expect(grade6Topics).toEqual(grade6Packages.flatMap((pkg) => pkg.topics));
    for (const topic of grade6Topics) {
      expect(topic.gradeId).toBe(6);
      expect(topic.path!.startsWith('/grade/6/')).toBe(true);
      expect(topic.id.startsWith('grade6')).toBe(true);
      expect(grade6TopicGames[topic.id]?.length).toBeGreaterThan(0);
      expect(grade6TopicMotifs[topic.id]).toBeTruthy();
    }
    expect(new Set(grade6Topics.map((topic) => topic.id)).size).toBe(grade6Topics.length);
    expect(new Set(grade6Topics.map((topic) => topic.path)).size).toBe(grade6Topics.length);
  });

  it('feeds the shared data files with one line each, so Grade 6 has content', () => {
    expect(gradeHasContent(6)).toBe(true);
    expect(grades.find((grade) => grade.id === 6)?.enabled).toBe(true);
    for (const topic of grade6Topics) {
      expect(topics).toContain(topic);
      expect(getTopicsForGrade(6)).toContain(topic);
      expect(TOPIC_GAMES[topic.id]).toBe(grade6TopicGames[topic.id]);
      expect(TOPIC_MOTIF[topic.id]).toBe(grade6TopicMotifs[topic.id]);
    }
  });

  it('registers every activity with the training system, licensing, the picker and the exam', () => {
    const ids = grade6Activities.map((activity) => activity.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.startsWith('g6')).toBe(true);
    for (const activity of grade6Activities) expect(getTrainingActivity(activity.id)).toBe(activity);
    const gamePaths = Object.values(grade6TopicGames).flatMap((games) => games.map((game) => game.path!));
    expect(new Set(gamePaths).size).toBe(ids.length);
    for (const path of gamePaths) expect(getActivityLicenseInfo(path)?.gradeId).toBe(6);
    const picker = getPickerTopics(6);
    const exam = getExamTopics(6);
    for (const topic of grade6Topics) {
      const expected = grade6TopicGames[topic.id].map((game) => game.id);
      expect(picker.find((entry) => entry.id === topic.id)?.activities.map((activity) => activity.id)).toEqual(expected);
      expect(exam.find((entry) => entry.id === topic.id)?.activities.map((activity) => activity.id)).toEqual(expected);
    }
  });

  it('builds one list route, one lessons route and one activity route per topic', () => {
    const paths = grade6Routes().map((route) => (route.props as { path: string }).path);
    for (const topic of grade6Topics) {
      expect(paths).toContain(topic.path);
      expect(paths).toContain(`${topic.path}/learn/:lessonId`);
      expect(paths).toContain(`${topic.path}/:activityId`);
    }
    expect(new Set(paths).size).toBe(paths.length);
  });
});
