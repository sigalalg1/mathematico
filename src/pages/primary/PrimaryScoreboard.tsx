import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { TFunction } from 'i18next';
import { MascotHero, Mascot } from '../../components/primary/Mascot';
import { ArrowIcon } from '../../components/primary/PrimaryIcons';
import { MathText } from '../../components/MathText';
import { decimalPlaceValueGames, findGame } from '../../data/games';
import { getTrainingActivity } from '../../training/registry';
import { accuracyPercent } from '../../training/metrics';
import { buildScoreboard, splitDuration } from '../../scoreboard/aggregate';
import { buildResults, RESULTS_RULES, validPast, type GradeStanding, type Level, type TopicStanding } from '../../scoreboard/results';
import { gradeTopicCounts, practicePathFor, resolveActivity } from './resultsCatalog';
import type { GameSession } from '../../types/activity';
import type { TrainingSessionResult } from '../../types/training';

interface Props {
  sessions: GameSession[];
  trainingResults: TrainingSessionResult[];
  hasActivity: boolean;
  /** Loading the stored data failed: show a calm retry panel instead of a misleading empty page. */
  error?: boolean;
  onRetry?: () => void;
}

function formatTime(t: TFunction, ms: number, hasData: boolean): string {
  if (!hasData) return t('scoreboard.duration.none');
  const { hours, minutes, seconds } = splitDuration(ms);
  if (hours > 0) return t('scoreboard.duration.hoursMinutes', { hours, minutes });
  if (minutes > 0) return t('scoreboard.duration.minutes', { minutes });
  return t('scoreboard.duration.seconds', { seconds });
}

/** Level as text plus a 3-step meter (filled steps), so meaning never rests on color. */
function LevelBadge({ level }: { level: Level }) {
  const { t } = useTranslation();
  const steps = level === 'strong' ? 3 : level === 'onTheWay' ? 2 : level === 'learning' ? 1 : 0;
  const label = t(`scoreboard.standing.levels.${level}`);
  return (
    <span className={`scb-level scb-level-${level}`} data-level={level}>
      <span className="scb-meter" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <i key={n} className={n <= steps ? 'on' : ''} />
        ))}
      </span>
      <span className="scb-level-text">{label}</span>
    </span>
  );
}

function TopicRow({ topic, withPractice, scope }: { topic: TopicStanding; withPractice: boolean; scope: string }) {
  const { t } = useTranslation();
  const name = t(`topics.${topic.topicId}.name`);
  const path = withPractice ? practicePathFor(topic.lastGameId) : null;
  return (
    <li className="scb-topic" data-testid={`scb-topic-${scope}-${topic.topicId}`}>
      <span className="scb-topic-name">{name}</span>
      <LevelBadge level={topic.level} />
      <span className="scb-topic-meta">
        {topic.level === 'notEnough'
          ? t('scoreboard.standing.notEnoughHint')
          : t('scoreboard.standing.sample', { count: topic.recentAnswered })}
        {topic.stale && topic.level !== 'notEnough' ? ` · ${t('scoreboard.standing.staleTag')}` : ''}
      </span>
      {path && (
        <Link
          className="btn btn-secondary scb-practice"
          to={path}
          aria-label={t('scoreboard.standing.practiceLabel', { topic: name })}
          data-testid={`scb-practice-${topic.topicId}`}
        >
          {t('scoreboard.standing.practice')}
        </Link>
      )}
    </li>
  );
}

function GradeCard({ grade }: { grade: GradeStanding }) {
  const { t } = useTranslation();
  const titleId = `scb-grade-${grade.gradeId}`;
  return (
    <section className="scb-card scb-grade" aria-labelledby={titleId} data-testid={`scb-grade-${grade.gradeId}`}>
      <div className="scb-grade-head">
        <h4 className="scb-grade-title" id={titleId}>
          {t(`grades.${grade.gradeId}`)}
        </h4>
        <LevelBadge level={grade.level} />
      </div>
      <p className="scb-card-sub">
        {grade.topicsTotal !== null
          ? t('scoreboard.standing.gradeSummaryOf', { practiced: grade.topicsPracticed, total: grade.topicsTotal, withLevel: grade.topicsWithLevel })
          : t('scoreboard.standing.gradeSummary', { practiced: grade.topicsPracticed, withLevel: grade.topicsWithLevel })}
      </p>
      <ul className="scb-topics" aria-label={t('scoreboard.standing.gradeTopics')}>
        {grade.topics.map((topic) => (
          <TopicRow key={topic.topicId} topic={topic} withPractice={false} scope="grade" />
        ))}
      </ul>
    </section>
  );
}

/**
 * Results page of the primary app ("ההתקדמות שלי"): effort (days, streak, time) and knowledge standing
 * (per grade and topic), with a parents section. Aggregation is pure (`scoreboard/results.ts`); meaning,
 * thresholds and limits are documented in docs/primary-design/results-page.md.
 */
export function PrimaryScoreboard({ sessions, trainingResults, hasActivity, error, onRetry }: Props) {
  const { t, i18n } = useTranslation();
  // Same filter as the results model: unreadable and future-dated records never reach any figure.
  const cleanSessions = useMemo(() => validPast(sessions, new Date()), [sessions]);
  const cleanTimed = useMemo(() => validPast(trainingResults, new Date()), [trainingResults]);
  const board = useMemo(() => buildScoreboard(cleanSessions, cleanTimed), [cleanSessions, cleanTimed]);
  const results = useMemo(
    () => buildResults(cleanSessions, cleanTimed, resolveActivity, new Date(), gradeTopicCounts()),
    [cleanSessions, cleanTimed],
  );
  // The decimal units are not in the shared `allGames` list, so look there too.
  const gameOf = (gameId: string) => findGame(gameId) ?? decimalPlaceValueGames.find((game) => game.id === gameId);
  const nameOf = (gameId: string) => {
    const game = gameOf(gameId);
    if (game) return t(game.nameKey);
    const training = getTrainingActivity(gameId);
    return training ? t(`${training.i18nPrefix}.gameName`) : gameId;
  };

  if (error) {
    return (
      <section className="scb-empty" data-testid="scoreboard-error" role="alert">
        <Mascot className="scb-empty-mascot" pose="happy" />
        <h2 className="scb-empty-title">{t('scoreboard.error.title')}</h2>
        <p className="scb-empty-body">{t('scoreboard.error.body')}</p>
        {onRetry && (
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            {t('scoreboard.error.retry')}
          </button>
        )}
      </section>
    );
  }

  if (!hasActivity) {
    return (
      <section className="scb-empty" data-testid="scoreboard-empty">
        <Mascot className="scb-empty-mascot" pose="happy" />
        <h2 className="scb-empty-title">{t('scoreboard.empty.title')}</h2>
        <p className="scb-empty-body">{t('scoreboard.empty.body')}</p>
        <Link className="btn btn-primary" to="/start">
          {t('scoreboard.empty.cta')}
          <ArrowIcon className="scb-arrow" />
        </Link>
      </section>
    );
  }

  const { effort, standing } = results;
  const lastGame = board.last ? gameOf(board.last.gameId) : undefined;
  const continuePath = lastGame?.path ?? null;
  const hasTime = board.timedSessions > 0;
  const weekday = (weekdayIndex: number, style: 'long' | 'short') =>
    // 2026-12-13 is a Sunday; only the weekday name is used.
    new Date(2026, 11, 13 + weekdayIndex).toLocaleDateString(i18n.language, { weekday: style });
  const stats = [
    { key: 'days', value: String(effort.daysThisWeek), label: t('scoreboard.cards.days'), sub: null as string | null },
    { key: 'streak', value: String(effort.streak), label: t('scoreboard.cards.streak'), sub: null },
    { key: 'sessions', value: String(board.sessionsCompleted), label: t('scoreboard.cards.sessions'), sub: null },
    { key: 'exercises', value: String(board.exercisesAnswered), label: t('scoreboard.cards.exercises'), sub: null },
    {
      key: 'accuracy',
      value: board.accuracy === null ? '—' : `${accuracyPercent(board.accuracy)}%`,
      label: t('scoreboard.cards.accuracy'),
      sub: board.accuracy === null ? null : t('scoreboard.cards.accuracySample', { count: board.exercisesAnswered }),
    },
    { key: 'timeTotal', value: formatTime(t, board.timedMsTotal, hasTime), label: t('scoreboard.cards.timeTotal'), sub: null },
  ];
  const levelCount = (level: Level) => standing.topics.filter((topic) => topic.level === level).length;
  const withLevel = standing.topics.filter((topic) => topic.level !== 'notEnough').length;
  const dateFormat = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="scb" data-testid="scoreboard">
      <header className="scb-hero">
        <div>
          <p className="scb-subtitle">{t('scoreboard.subtitle')}</p>
          {board.last && (
            <p className="scb-last" data-testid="scoreboard-last">
              {t('scoreboard.last', { name: nameOf(board.last.gameId), date: dateFormat(board.last.completedAt) })}
            </p>
          )}
        </div>
        <MascotHero className="scb-hero-mascot" />
      </header>

      <section className="scb-section" aria-labelledby="scb-effort-title" data-testid="scoreboard-effort">
        <h2 className="scb-section-title" id="scb-effort-title">
          {t('scoreboard.effort.title')}
        </h2>
        <div className="scb-card scb-week">
          <h3 className="scb-card-title">{t('scoreboard.effort.weekTitle')}</h3>
          <ol className="scb-week-strip" data-testid="scoreboard-week">
            {effort.week.map((day) => {
              const full = weekday(day.weekday, 'long');
              const state = day.practiced ? 'dayPracticed' : day.isFuture ? 'dayFuture' : 'dayEmpty';
              return (
                <li
                  key={day.dateKey}
                  className={`scb-day${day.practiced ? ' is-done' : ''}${day.isToday ? ' is-today' : ''}${day.isFuture ? ' is-future' : ''}`}
                  data-practiced={day.practiced}
                >
                  <span className="scb-day-name" aria-hidden="true">
                    {weekday(day.weekday, 'short')}
                  </span>
                  <span className="scb-day-mark" aria-hidden="true">
                    {day.practiced ? '✓' : ''}
                  </span>
                  <span className="scb-day-today" aria-hidden="true">
                    {day.isToday ? t('scoreboard.effort.today') : ''}
                  </span>
                  <span className="scb-sr">{t(`scoreboard.effort.${state}`, { day: full })}</span>
                </li>
              );
            })}
          </ol>
          <p className="scb-sr">{t('scoreboard.effort.weekSummary', { count: effort.daysThisWeek })}</p>
          <p className="scb-highlight" data-testid="scoreboard-highlight" data-kind={effort.highlight.kind}>
            {t(`scoreboard.effort.highlight.${effort.highlight.kind}`, effort.highlight)}
          </p>
        </div>

        <div className="scb-stats">
          {stats.map((stat) => (
            <div className="scb-stat" key={stat.key} data-testid={`scoreboard-${stat.key}`}>
              <MathText className="scb-stat-value">{stat.value}</MathText>
              <span className="scb-stat-label">{stat.label}</span>
              {stat.sub && <span className="scb-stat-sub">{stat.sub}</span>}
            </div>
          ))}
        </div>
        <p className="scb-note">{t('scoreboard.timeNote')}</p>
      </section>

      <section className="scb-section" aria-labelledby="scb-standing-title" data-testid="scoreboard-standing">
        <h2 className="scb-section-title" id="scb-standing-title">
          {t('scoreboard.standing.title')}
        </h2>
        <details className="scb-how">
          <summary>{t('scoreboard.standing.how')}</summary>
          <p>
            {t('scoreboard.standing.howBody', {
              sessions: RESULTS_RULES.recentSessions,
              minSessions: RESULTS_RULES.minSessions,
              minAnswered: RESULTS_RULES.minAnswered,
              strong: Math.round(RESULTS_RULES.strongAt * 100),
              strongBelow: Math.round(RESULTS_RULES.strongAt * 100) - 1,
              onTheWay: Math.round(RESULTS_RULES.onTheWayAt * 100),
              stale: RESULTS_RULES.staleDays,
            })}
          </p>
        </details>

        <div className="scb-columns">
          <section className="scb-card" aria-labelledby="scb-strong-title" data-testid="scoreboard-strongest">
            <h3 className="scb-card-title" id="scb-strong-title">
              {t('scoreboard.standing.strongestTitle')}
            </h3>
            {standing.strongest.length === 0 ? (
              <p className="scb-card-sub">{t('scoreboard.standing.strongestEmpty')}</p>
            ) : (
              <ul className="scb-topics">
                {standing.strongest.map((topic) => (
                  <TopicRow key={topic.topicId} topic={topic} withPractice={false} scope="strong" />
                ))}
              </ul>
            )}
          </section>
          <section className="scb-card" aria-labelledby="scb-revisit-title" data-testid="scoreboard-revisit">
            <h3 className="scb-card-title" id="scb-revisit-title">
              {t('scoreboard.standing.revisitTitle')}
            </h3>
            <p className="scb-card-sub">
              {standing.revisit.length === 0 ? t('scoreboard.standing.revisitEmpty') : t('scoreboard.standing.revisitBody')}
            </p>
            {standing.revisit.length > 0 && (
              <ul className="scb-topics">
                {standing.revisit.map((topic) => (
                  <TopicRow key={topic.topicId} topic={topic} withPractice scope="revisit" />
                ))}
              </ul>
            )}
          </section>
        </div>

        {standing.grades.map((grade) => (
          <GradeCard key={grade.gradeId} grade={grade} />
        ))}
        {standing.unmappedSessions > 0 && <p className="scb-note">{t('scoreboard.standing.unmapped', { count: standing.unmappedSessions })}</p>}
      </section>

      <section className="scb-section" aria-labelledby="scb-parents-title" data-testid="scoreboard-parents">
        <h2 className="scb-section-title" id="scb-parents-title">
          {t('scoreboard.parents.title')}
        </h2>
        <details className="scb-parents">
          <summary>{t('scoreboard.parents.open')}</summary>
          <p className="scb-parents-summary" data-testid="scoreboard-parents-summary">
            {withLevel === 0
              ? t('scoreboard.parents.summaryNoLevels', {
                  days: effort.daysThisWeek,
                  exercises: effort.exercisesThisWeek,
                  sessions: effort.sessions,
                  total: effort.exercises,
                })
              : t('scoreboard.parents.summary', {
                  days: effort.daysThisWeek,
                  exercises: effort.exercisesThisWeek,
                  sessions: effort.sessions,
                  total: effort.exercises,
                  strong: levelCount('strong'),
                  onTheWay: levelCount('onTheWay'),
                  learning: levelCount('learning'),
                })}
          </p>
          {standing.topics.length > 0 && (
            <div className="scb-table-wrap" tabIndex={0} role="region" aria-label={t('scoreboard.parents.tableCaption')}>
              <table className="scb-table" data-testid="scoreboard-table">
                <caption className="scb-sr">{t('scoreboard.parents.tableCaption')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('scoreboard.parents.col.topic')}</th>
                    <th scope="col">{t('scoreboard.parents.col.answered')}</th>
                    <th scope="col">{t('scoreboard.parents.col.accuracy')}</th>
                    <th scope="col">{t('scoreboard.parents.col.level')}</th>
                    <th scope="col">{t('scoreboard.parents.col.last')}</th>
                  </tr>
                </thead>
                <tbody>
                  {standing.topics.map((topic) => (
                    <tr key={topic.topicId}>
                      <th scope="row">
                        {t(`topics.${topic.topicId}.name`)}
                        <span className="scb-table-grade">{t(`grades.${topic.gradeId}`)}</span>
                      </th>
                      <td data-label={t('scoreboard.parents.col.answered')}>{topic.answered}</td>
                      <td data-label={t('scoreboard.parents.col.accuracy')}>
                        {topic.recentAccuracy === null
                          ? '—'
                          : t('scoreboard.parents.accuracyCell', { percent: accuracyPercent(topic.recentAccuracy), count: topic.recentAnswered })}
                      </td>
                      <td data-label={t('scoreboard.parents.col.level')}>{t(`scoreboard.standing.levels.${topic.level}`)}</td>
                      <td data-label={t('scoreboard.parents.col.last')}>{dateFormat(topic.lastCompletedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="scb-note">{t('scoreboard.parents.limits')}</p>
        </details>
      </section>

      <section className="scb-card scb-next" aria-labelledby="scb-next-title">
        <h3 className="scb-card-title" id="scb-next-title">
          {t('scoreboard.next.title')}
        </h3>
        <p className="scb-card-sub">{t('scoreboard.next.body')}</p>
        <Link className="btn btn-primary scb-next-cta" to={continuePath ?? '/start'}>
          {t(continuePath ? 'scoreboard.next.cta' : 'scoreboard.next.pick')}
          <ArrowIcon className="scb-arrow" />
        </Link>
      </section>

      <p className="scb-scope">{t('scoreboard.scope')}</p>
      <a className="scb-history-link" href="#activity-recent">
        {t('scoreboard.history')}
      </a>
    </div>
  );
}
