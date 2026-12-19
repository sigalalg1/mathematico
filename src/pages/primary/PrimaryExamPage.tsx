import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { useAuth } from '../../auth/useAuth';
import { useIsDifficultyLocked } from '../../licensing/access';
import { useEntitlement } from '../../licensing/useEntitlement';
import { getExamActivity, isExamActivityLocked } from '../../exam/examCatalog';
import { resolveExamCount, readSavedList, restoreSavedList } from '../../exam/examComposer';
import { buildExam, createTrainingGenerator, type Exam, type ExamAnswer } from '../../exam/examSession';
import { PERSONAL_QUESTION_COUNT, personalPracticeGrade, pickPersonalActivities } from '../../exam/personalPractice';
import { isPracticeLevel, type PracticeLevel } from '../../exam/practiceLevel';
import { ExamComposer, type ExamConfig } from './exam/ExamComposer';
import { ExamRun } from './exam/ExamRun';
import { ExamSummary } from './exam/ExamSummary';
import { useLocalProfileId } from '../../profile/useChildProfiles';

type Stage =
  | { kind: 'compose' }
  | { kind: 'run'; exam: Exam; key: number }
  | { kind: 'summary'; exam: Exam; answers: ExamAnswer[]; key: number };

interface ExamSource {
  activityIds: string[];
  total: number;
  deferred: boolean;
  /** Only "my practice" sets it. */
  level?: PracticeLevel | null;
}

/** A fresh seed for each exam (the exam itself is then reproducible from it). */
function newSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

function initialConfig(userId: string | null): ExamConfig {
  // Open on the saved list when there is one (validated against the live catalog); otherwise empty.
  const saved = readSavedList(userId);
  if (!saved) return { activityIds: [], wantedCount: null, deferred: true };
  const restored = restoreSavedList(saved);
  return { activityIds: restored.activityIds, wantedCount: restored.count, deferred: restored.deferred };
}

/** Test prep (/exam): compose a mixed exam from the real activities, take it, see a per-topic summary. */
function ExamFlow({ userId }: { userId: string | null }) {
  const { t } = useTranslation();
  const plan = useEntitlement();
  const isDifficultyLocked = useIsDifficultyLocked();
  const [config, setConfig] = useState<ExamConfig>(() => initialConfig(userId));
  const [stage, setStage] = useState<Stage>({ kind: 'compose' });
  const [error, setError] = useState<string | null>(null);

  const [params, setParams] = useSearchParams();
  const autoStarted = useRef(false);
  /** What the current exam was built from, so "another one" repeats a quick start too (not only the composer list). */
  const lastSource = useRef<ExamSource | null>(null);
  /** True when a chosen level was locked on this plan for some activity and a free one was used (said plainly above the questions). */
  const [levelFellBack, setLevelFellBack] = useState(false);

  const begin = useCallback(
    (source: ExamSource, previousKey = 0) => {
      try {
        let fellBack = false;
        const exam = buildExam({
          activityIds: source.activityIds,
          total: source.total,
          deferred: source.deferred,
          seed: newSeed(),
          generate: createTrainingGenerator(isDifficultyLocked, source.level, () => {
            fellBack = true;
          }),
        });
        lastSource.current = source;
        setLevelFellBack(fellBack);
        setError(null);
        setStage({ kind: 'run', exam, key: previousKey + 1 });
      } catch {
        setError(t('primary.exam.run.loadError'));
        setStage({ kind: 'compose' });
      }
    },
    [isDifficultyLocked, t],
  );

  const unlocked = useCallback(
    (ids: string[]) =>
      ids.filter((id) => {
        const activity = getExamActivity(id);
        return activity !== undefined && !isExamActivityLocked(activity, plan);
      }),
    [plan],
  );

  const start = useCallback(
    (previousKey = 0) => {
      // Locked activities never enter a mixed exam (the composer does not let them be picked either).
      const activityIds = unlocked(config.activityIds);
      if (activityIds.length === 0) return;
      begin({ activityIds, total: resolveExamCount(config.wantedCount, activityIds.length), deferred: config.deferred }, previousKey);
    },
    [config, unlocked, begin],
  );

  // Quick starts from the home screen (a one-shot reaction to the URL, guarded by a ref): `?start=saved` (the saved list) and `?start=personal&grade=N` (my practice).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const mode = params.get('start');
    if (autoStarted.current || (mode !== 'saved' && mode !== 'personal')) return;
    autoStarted.current = true;
    setParams({}, { replace: true });
    if (mode === 'saved') {
      const saved = readSavedList(userId);
      const restored = saved ? restoreSavedList(saved) : null;
      const ids = restored ? unlocked(restored.activityIds) : [];
      if (restored && ids.length > 0) begin({ activityIds: ids, total: resolveExamCount(restored.count, ids.length), deferred: restored.deferred });
      return;
    }
    const grade = personalPracticeGrade(Number(params.get('grade')) || null);
    const ids = grade === null ? [] : pickPersonalActivities(grade, plan);
    const levelParam = params.get('level');
    const level = isPracticeLevel(levelParam) ? levelParam : null;
    if (ids.length > 0) begin({ activityIds: ids, total: PERSONAL_QUESTION_COUNT, deferred: false, level });
  }, [params, setParams, userId, plan, unlocked, begin]);
  /* eslint-enable react-hooks/set-state-in-effect */

  if (stage.kind === 'run') {
    // No back link while the exam runs: leaving goes through the confirmation inside the exam.
    return (
      <PageLayout title={t('primary.exam.run.label')} eyebrow={t('primary.exam.eyebrow')} titleUnderline variant="game">
        {levelFellBack && (
          <p className="cxp-level-note" role="status" data-testid="exam-level-fallback">
            {t('primary.exam.run.levelFallback')}
          </p>
        )}
        <ExamRun
          key={stage.key}
          exam={stage.exam}
          onFinish={(answers) => setStage({ kind: 'summary', exam: stage.exam, answers, key: stage.key })}
          onLeave={() => setStage({ kind: 'compose' })}
        />
      </PageLayout>
    );
  }
  if (stage.kind === 'summary') {
    return (
      <PageLayout
        title={t('primary.exam.summary.title')}
        subtitle={t('primary.exam.summary.subtitle')}
        eyebrow={t('primary.exam.summary.eyebrow')}
        titleUnderline
      >
        <ExamSummary
          key={stage.key}
          exam={stage.exam}
          answers={stage.answers}
          userId={userId}
          onAgain={() => (lastSource.current ? begin(lastSource.current, stage.key) : start(stage.key))}
          onEdit={() => setStage({ kind: 'compose' })}
        />
      </PageLayout>
    );
  }
  return <ExamComposer userId={userId} config={config} onChange={setConfig} onStart={() => start()} error={error} />;
}

export function PrimaryExamPage() {
  const { t } = useTranslation();
  const { isInitializing } = useAuth();
  const localId = useLocalProfileId();
  // Wait for the session so the saved list is read for the right user.
  if (isInitializing) {
    return (
      <PageLayout title={t('primary.notebook.exam.title')} backTo="/home" backLabel={t('primary.notebook.backHome')}>
        {null}
      </PageLayout>
    );
  }
  return <ExamFlow key={localId ?? 'guest'} userId={localId} />;
}
