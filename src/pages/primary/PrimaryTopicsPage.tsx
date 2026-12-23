import { useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { FilterBar, FilterPills, SearchField, SidePanel } from '../../components/primary/proto';
import { useAuth } from '../../auth/useAuth';
import { useLockedActivity } from '../../licensing/access';
import { LockBadge } from '../../licensing/LockBadge';
import { NotebookIcon } from '../../components/primary/NotebookIcon';
import { useLastSession } from '../useLastSession';
import {
  buildStartPath,
  findPickerChoice,
  getPickerGrades,
  getPickerTopics,
  locateActivity,
  resolveCount,
  resolveRequestedActivity,
  TOPICS_ACTIVITY_PARAM,
  type PickerActivity,
  type PickerTopic,
} from '../../topicsPicker/catalog';
import { readLastChoices, writeLastChoices } from '../../topicsPicker/lastChoices';
import { filterTopicActivities } from '../../topicsPicker/search';
import { subjectToneForTopic } from '../../topicsPicker/subjectTone';
import { useActiveProfile, useLocalProfileId } from '../../profile/useChildProfiles';

const PRIMARY_GRADES = [1, 2, 3, 4, 5, 6];

/** One radio row of the side panel; shows the existing lock badge when the current plan cannot open the activity. */
function ActivityOption({ activity, checked, onSelect }: { activity: PickerActivity; checked: boolean; onSelect: () => void }) {
  const { t } = useTranslation();
  const locked = useLockedActivity(activity.path) !== undefined;
  return (
    <label className={`cxt-option${checked ? ' is-selected' : ''}`}>
      <input type="radio" name="topics-picker-activity" value={activity.id} checked={checked} onChange={onSelect} />
      <span className="cxt-option-name">{t(activity.nameKey)}</span>
      {locked && <LockBadge />}
    </label>
  );
}

/** Practice-by-topic (/topics): grade filter and search, real topic cards, and a side panel with the real activities. */
function TopicsPicker({ userId, childGrade }: { userId: string | null; childGrade: number | null }) {
  const { t } = useTranslation();
  const lastSession = useLastSession();
  const grades = useMemo(() => getPickerGrades(), []);

  const stored = useMemo(() => readLastChoices(userId), [userId]);
  // `?activity=<id>` (e.g. from an achievements row) is read once on mount and wins over the remembered choice.
  // It is not written as "last" until the user changes something or starts.
  const [searchParams] = useSearchParams();
  const requested = useMemo(
    () => resolveRequestedActivity(searchParams.get(TOPICS_ACTIVITY_PARAM)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the first render's URL counts
    [],
  );
  const storedGrade = stored && grades.includes(stored.gradeId) ? stored.gradeId : null;
  const storedChoice = stored && storedGrade !== null ? findPickerChoice(storedGrade, stored.topicId, stored.activityId) : undefined;
  const requestedValid = requested !== undefined && grades.includes(requested.gradeId);
  // The page opens on the child's own grade (from the child's profile); the remembered topic is kept only when it is in that
  // grade. A requested activity (?activity=) still wins. Without a grade on the profile: the remembered grade, as before.
  const ownGrade = childGrade !== null && grades.includes(childGrade) ? childGrade : null;
  const initialGrade = requestedValid ? requested.gradeId : (ownGrade ?? storedGrade);
  const initialChoice = requestedValid ? requested : storedGrade === initialGrade ? storedChoice : undefined;

  const [gradeChoice, setGradeChoice] = useState<number | null>(initialGrade);
  const [topicId, setTopicId] = useState<string | null>(initialChoice?.topic.id ?? null);
  const [activityId, setActivityId] = useState<string | null>(initialChoice?.activity.id ?? null);
  const wantedCount = stored?.count ?? null;
  const difficulties = useMemo(() => stored?.difficulties ?? {}, [stored]);
  const [query, setQuery] = useState('');

  // No remembered grade: open on the grade of the last real session, else the first grade with content.
  // Derived (not an effect), so an explicit choice always wins.
  const sessionGrade = useMemo(() => {
    const located = lastSession ? locateActivity(lastSession.gameId) : undefined;
    return located && grades.includes(located.gradeId) ? located.gradeId : null;
  }, [lastSession, grades]);
  const gradeId = gradeChoice ?? sessionGrade ?? grades[0] ?? 1;

  const topics = useMemo(() => getPickerTopics(gradeId), [gradeId]);
  const choice = topicId ? findPickerChoice(gradeId, topicId, activityId) : undefined;
  const activity = choice?.activity;

  const visible = useMemo(() => {
    const result: { topic: PickerTopic; matching: PickerActivity[] }[] = [];
    for (const topic of topics) {
      const matching = filterTopicActivities(query, {
        topicName: t(topic.nameKey),
        activities: topic.activities.map((entry) => ({ activity: entry, name: t(entry.nameKey) })),
      });
      if (matching) result.push({ topic, matching });
    }
    return result;
    // `t` changes with the language, which changes the names being searched.
  }, [topics, query, t]);

  const remember = useCallback(
    (
      next: { gradeId: number; topicId: string | null; activityId: string | null; count: number | null },
      nextDifficulties: Record<string, string> = difficulties,
    ) => {
      writeLastChoices(userId, { ...next, difficulties: nextDifficulties });
    },
    [userId, difficulties],
  );

  const chooseGrade = (next: number) => {
    if (next === gradeId) return;
    setGradeChoice(next);
    setTopicId(null);
    setActivityId(null);
    remember({ gradeId: next, topicId: null, activityId: null, count: wantedCount });
  };

  const chooseTopic = (topic: PickerTopic, matching: PickerActivity[]) => {
    // With a search active, open on the activity that matched; otherwise on the first one.
    const nextActivity = (query.trim() ? matching[0] : undefined) ?? topic.activities[0];
    setTopicId(topic.id);
    setActivityId(nextActivity.id);
    remember({ gradeId, topicId: topic.id, activityId: nextActivity.id, count: resolveCount(nextActivity, wantedCount) });
    // On a phone the panel sits below the cards: bring it into view so the start button is not lost.
    if (typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 860px)').matches) {
      window.setTimeout(() => document.getElementById('topics-panel')?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' }), 0);
    }
  };

  const chooseActivity = (next: PickerActivity) => {
    setActivityId(next.id);
    remember({ gradeId, topicId, activityId: next.id, count: resolveCount(next, wantedCount) });
  };

  const gradeOptions = PRIMARY_GRADES.map((id) => ({
    value: id,
    label: t(`primary.start.gradeLetters.${id}`),
    ariaLabel: t(`grades.${id}`),
    disabled: !grades.includes(id),
  }));

  const locked = useLockedActivity(activity?.path) !== undefined;
  const startPath = activity ? buildStartPath(activity, null, { withSetup: true }) : null;

  const subject = choice ? subjectToneForTopic(choice.topic.id) : undefined;
  const summary =
    choice && activity
      ? t('primary.notebook.topics.summary', {
          topic: t(choice.topic.nameKey),
          activity: t(activity.nameKey),
          grade: t(`grades.${gradeId}`),
        })
      : t('primary.topicsPicker.subtitle');

  // "מתחילים" opens the activity's own setup step (question count and difficulty; 10 | easy by default, the child's last
  // choice remembered there). Activities without a setup screen open directly.
  const bottomBar = (
    <>
      <p className="cx-bottom-bar-text" data-testid="topics-bottom-summary">
        {choice && activity ? t(activity.nameKey) : t('primary.notebook.topics.bottomHint')}
      </p>
      {startPath ? (
        <Link className="btn btn-primary cx-bottom-start" to={startPath} data-testid="topics-start">
          {t('primary.notebook.topics.start')}
        </Link>
      ) : (
        <button type="button" className="btn btn-primary cx-bottom-start" disabled data-testid="topics-start-disabled">
          {t('primary.notebook.topics.start')}
        </button>
      )}
    </>
  );

  return (
    <PageLayout
      title={t('primary.topicsPicker.title')}
      subtitle={<span data-testid="topics-summary">{summary}</span>}
      backTo="/home"
      backLabel={t('primary.notebook.backHome')}
      bottomBar={bottomBar}
    >
      <p className="cx-defaults-note" data-testid="topics-defaults-note">
        {t(choice ? 'primary.notebook.topics.defaultsNote' : 'primary.notebook.topics.chooseNote')}
      </p>
      <div className="cxt-calm">
        <FilterBar>
          <SearchField
            id="topics-search"
            value={query}
            onChange={setQuery}
            label={t('primary.topicsPicker.searchLabel')}
            placeholder={t('primary.topicsPicker.searchPlaceholder')}
          />
          <FilterPills
            label={t('primary.topicsPicker.gradeFilter')}
            caption={t('primary.notebook.gradeCaption')}
            options={gradeOptions}
            selected={[gradeId]}
            onToggle={chooseGrade}
          />
        </FilterBar>
      <div className="cx-workspace cxt-workspace" data-testid="topics-picker">
        <section aria-label={t('primary.topicsPicker.sectionLabel')}>
          <p className="cxt-sr" role="status" data-testid="topics-count">
            {visible.length === 0 ? t('primary.topicsPicker.empty') : t('primary.topicsPicker.resultCount', { count: visible.length })}
          </p>

          {visible.length > 0 ? (
            <div className="cxt-grid" data-testid="topics-grid">
              {visible.map(({ topic, matching }) => {
                const selected = topic.id === topicId;
                const tone = subjectToneForTopic(topic.id);
                return (
                  <button
                    key={topic.id}
                    type="button"
                    className={`cxt-card${selected ? ' is-selected' : ''}`}
                    aria-pressed={selected}
                    data-subject={tone}
                    data-testid={`topic-card-${topic.id}`}
                    onClick={() => chooseTopic(topic, matching)}
                  >
                    <NotebookIcon name={tone} size={35} className="cxt-card-icon" />
                    <span className="cxt-card-text">
                      <span className="cxt-card-name">{t(topic.nameKey)}</span>
                      <small>
                        {topic.activities.length === 1
                          ? t('primary.topicsPicker.activitiesOne')
                          : t('primary.topicsPicker.activitiesMany', { count: topic.activities.length })}
                      </small>
                    </span>
                    {selected && (
                      <span className="cxt-card-tick" aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="cxt-empty" data-testid="topics-empty">
              <p>{t('primary.topicsPicker.empty')}</p>
              <button type="button" className="cx-inline-link cxt-clear" data-testid="topics-clear-search" onClick={() => setQuery('')}>
                {t('primary.topicsPicker.clearSearch')}
              </button>
            </div>
          )}

          <p className="cxt-note cx-combine" data-testid="topics-exam-hint">
            <span>{t('primary.topicsPicker.examHint')}</span>{' '}
            <Link className="cx-inline-link" to="/exam" data-testid="topics-exam-link">
              {t('primary.notebook.topics.examLink')}
            </Link>
          </p>
        </section>

        <SidePanel
          id="topics-panel"
          title={choice ? t(choice.topic.nameKey) : t('primary.topicsPicker.panelEmptyTitle')}
          badge={choice ? t(`grades.${gradeId}`) : undefined}
          label={t('primary.topicsPicker.panelLabel')}
          subject={subject}
        >
          {choice && activity ? (
            <>
              <fieldset className="cxt-fieldset" data-testid="topics-activities">
                <legend className="cxt-legend">{t('primary.topicsPicker.activitiesLabel')}</legend>
                {choice.topic.activities.map((entry) => (
                  <ActivityOption key={entry.id} activity={entry} checked={entry.id === activity.id} onSelect={() => chooseActivity(entry)} />
                ))}
              </fieldset>
              {locked && (
                <p className="cxt-lock-note" data-testid="topics-lock-note">
                  {t('primary.topicsPicker.lockedNote')}
                </p>
              )}
            </>
          ) : (
            <p className="cxt-note" data-testid="topics-panel-empty">
              {t('primary.topicsPicker.panelEmpty')}
            </p>
          )}
          <div className="cxt-separator" />
          <p className="cxt-note">{t('primary.topicsPicker.stopNote')}</p>
          <p className="cxt-note">{t('primary.notebook.topics.rememberNote')}</p>
        </SidePanel>
      </div>
      </div>
    </PageLayout>
  );
}

export function PrimaryTopicsPage() {
  const { t } = useTranslation();
  const { isInitializing } = useAuth();
  const localId = useLocalProfileId();
  const childGrade = useActiveProfile().active?.grade ?? null;
  // Wait for the session so "last choices" are read for the right user.
  if (isInitializing) {
    return (
      <PageLayout title={t('primary.topicsPicker.title')} backTo="/home" backLabel={t('primary.notebook.backHome')}>
        {null}
      </PageLayout>
    );
  }
  return <TopicsPicker key={localId ?? 'guest'} userId={localId} childGrade={childGrade} />;
}
