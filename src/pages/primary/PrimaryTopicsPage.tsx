import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { FilterBar, FilterPills, SearchField, SegmentedControl, SidePanel } from '../../components/primary/proto';
import { useAuth } from '../../auth/useAuth';
import { useLockedActivity } from '../../licensing/access';
import { LockBadge } from '../../licensing/LockBadge';
import { TOPIC_MOTIF } from '../topicMotifs';
import { useLastSession } from '../useLastSession';
import {
  buildStartPath,
  findPickerChoice,
  getPickerGrades,
  getPickerTopics,
  locateActivity,
  resolveCount,
  type PickerActivity,
  type PickerTopic,
} from '../../topicsPicker/catalog';
import { readLastChoices, writeLastChoices } from '../../topicsPicker/lastChoices';
import { filterTopicActivities } from '../../topicsPicker/search';
import { subjectToneForTopic } from '../../topicsPicker/subjectTone';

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
function TopicsPicker({ userId }: { userId: string | null }) {
  const { t } = useTranslation();
  const lastSession = useLastSession();
  const grades = useMemo(() => getPickerGrades(), []);

  const stored = useMemo(() => readLastChoices(userId), [userId]);
  const storedGrade = stored && grades.includes(stored.gradeId) ? stored.gradeId : null;
  const initialChoice = stored && storedGrade !== null ? findPickerChoice(storedGrade, stored.topicId, stored.activityId) : undefined;

  const [gradeChoice, setGradeChoice] = useState<number | null>(storedGrade);
  const [topicId, setTopicId] = useState<string | null>(initialChoice?.topic.id ?? null);
  const [activityId, setActivityId] = useState<string | null>(initialChoice?.activity.id ?? null);
  const [wantedCount, setWantedCount] = useState<number | null>(stored?.count ?? null);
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
  const count = activity ? resolveCount(activity, wantedCount) : null;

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
    (next: { gradeId: number; topicId: string | null; activityId: string | null; count: number | null }) => {
      writeLastChoices(userId, next);
    },
    [userId],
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

  const chooseCount = (next: number) => {
    setWantedCount(next);
    remember({ gradeId, topicId, activityId, count: next });
  };

  const gradeOptions = PRIMARY_GRADES.map((id) => ({
    value: id,
    label: t(`primary.start.gradeLetters.${id}`),
    ariaLabel: t(`grades.${id}`),
    disabled: !grades.includes(id),
  }));

  const locked = useLockedActivity(activity?.path) !== undefined;
  const startPath = activity ? buildStartPath(activity, count) : null;
  const setupPath = activity?.hasSetup ? buildStartPath(activity, count, { withSetup: true }) : null;

  return (
    <div className="cx-workspace cxt-workspace" data-testid="topics-picker">
      <section aria-label={t('primary.topicsPicker.sectionLabel')}>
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
            options={gradeOptions}
            selected={[gradeId]}
            onToggle={chooseGrade}
          />
        </FilterBar>

        <p className="cxt-sr" role="status" data-testid="topics-count">
          {visible.length === 0 ? t('primary.topicsPicker.empty') : t('primary.topicsPicker.resultCount', { count: visible.length })}
        </p>

        {visible.length > 0 ? (
          <div className="cxt-grid" data-testid="topics-grid">
            {visible.map(({ topic, matching }) => {
              const selected = topic.id === topicId;
              return (
                <button
                  key={topic.id}
                  type="button"
                  className={`cxt-card${selected ? ' is-selected' : ''}`}
                  aria-pressed={selected}
                  data-subject={subjectToneForTopic(topic.id)}
                  data-testid={`topic-card-${topic.id}`}
                  onClick={() => chooseTopic(topic, matching)}
                >
                  <span className="cxt-card-icon" aria-hidden="true" dir="ltr">
                    {TOPIC_MOTIF[topic.id] ?? '×'}
                  </span>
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
      </section>

      <SidePanel
        id="topics-panel"
        subject={choice ? subjectToneForTopic(choice.topic.id) : undefined}
        title={choice ? t(choice.topic.nameKey) : t('primary.topicsPicker.panelEmptyTitle')}
        badge={choice ? t(`grades.${gradeId}`) : undefined}
        label={t('primary.topicsPicker.panelLabel')}
      >
        {choice && activity ? (
          <>
            <fieldset className="cxt-fieldset" data-testid="topics-activities">
              <legend className="cxt-legend">{t('primary.topicsPicker.activitiesLabel')}</legend>
              {choice.topic.activities.map((entry) => (
                <ActivityOption key={entry.id} activity={entry} checked={entry.id === activity.id} onSelect={() => chooseActivity(entry)} />
              ))}
            </fieldset>
            <div className="cxt-separator" />
            {count !== null && activity.counts.length > 0 ? (
              <>
                <h3 className="cxt-h3" id="topics-count-label">
                  {t('primary.topicsPicker.countLabel')}
                </h3>
                <SegmentedControl
                  label={t('primary.topicsPicker.countLabel')}
                  options={activity.counts.map((value) => ({ value }))}
                  value={count}
                  onChange={chooseCount}
                />
              </>
            ) : (
              <p className="cxt-note" data-testid="topics-count-fixed">
                {t('primary.topicsPicker.countFixed')}
              </p>
            )}
            <p className="cxt-summary" data-testid="topics-summary">
              {count !== null
                ? t('primary.topicsPicker.summaryWithCount', { topic: t(choice.topic.nameKey), activity: t(activity.nameKey), count })
                : t('primary.topicsPicker.summary', { topic: t(choice.topic.nameKey), activity: t(activity.nameKey) })}
            </p>
            {locked && (
              <p className="cxt-lock-note" data-testid="topics-lock-note">
                {t('primary.topicsPicker.lockedNote')}
              </p>
            )}
            <Link className="btn btn-primary cxt-start" to={startPath ?? '#'} data-testid="topics-start">
              {t('primary.topicsPicker.start')}
            </Link>
            {setupPath && (
              <Link className="cx-inline-link cxt-more" to={setupPath} data-testid="topics-more-settings">
                {t('primary.topicsPicker.moreSettings')}
              </Link>
            )}
            <p className="cxt-note cxt-center">{t('primary.topicsPicker.stopNote')}</p>
          </>
        ) : (
          <>
            <p className="cxt-note" data-testid="topics-panel-empty">
              {t('primary.topicsPicker.panelEmpty')}
            </p>
            <button type="button" className="btn btn-primary cxt-start" disabled data-testid="topics-start-disabled">
              {t('primary.topicsPicker.start')}
            </button>
          </>
        )}
        <div className="cxt-hint" data-testid="topics-exam-hint">
          <span>{t('primary.topicsPicker.examHint')}</span>
          <Link className="cx-inline-link" to="/exam" data-testid="topics-exam-link">
            {t('primary.topicsPicker.examLink')}
          </Link>
        </div>
      </SidePanel>
    </div>
  );
}

export function PrimaryTopicsPage() {
  const { t } = useTranslation();
  const { user, isInitializing } = useAuth();
  return (
    <PageLayout
      title={t('primary.topicsPicker.title')}
      subtitle={t('primary.topicsPicker.subtitle')}
      eyebrow={t('primary.topicsPicker.eyebrow')}
      titleUnderline
      backTo="/home"
      backLabel={t('primary.nav.home')}
    >
      {/* Wait for the session so "last choices" are read for the right user. */}
      {isInitializing ? null : <TopicsPicker key={user?.id ?? 'guest'} userId={user?.id ?? null} />}
    </PageLayout>
  );
}
