import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { TFunction } from 'i18next';
import { MascotHero, Mascot } from '../../components/primary/Mascot';
import { ArrowIcon } from '../../components/primary/PrimaryIcons';
import { MathText } from '../../components/MathText';
import { decimalPlaceValueGames, findGame, gameNameKey } from '../../data/games';
import { practicePathFor } from '../../scoreboard/activityName';
import { getTrainingActivity } from '../../training/registry';
import { accuracyPercent } from '../../training/metrics';
import { buildScoreboard, splitDuration } from '../../scoreboard/aggregate';
import type { GameSession } from '../../types/activity';
import type { TrainingSessionResult } from '../../types/training';

interface Props {
  sessions: GameSession[];
  trainingResults: TrainingSessionResult[];
  hasActivity: boolean;
}

/** A pie of the success share: green for the correct part, the rest empty. Decorative SVG with a text alternative. */
function AccuracyPie({ percent, label }: { percent: number | null; label: string }) {
  const share = percent ?? 0;
  return (
    <svg className="scb-pie" viewBox="0 0 32 32" role="img" aria-label={label} data-percent={share}>
      <circle className="scb-pie-empty" cx="16" cy="16" r="15" />
      {share >= 100 ? (
        <circle className="scb-pie-full" cx="16" cy="16" r="15" />
      ) : (
        share > 0 && (
          <circle
            className="scb-pie-slice"
            cx="16"
            cy="16"
            r="7.5"
            pathLength={100}
            strokeDasharray={`${share} 100`}
            transform="rotate(-90 16 16)"
          />
        )
      )}
    </svg>
  );
}

function formatTime(t: TFunction, ms: number, hasData: boolean): string {
  if (!hasData) return t('scoreboard.duration.none');
  const { hours, minutes, seconds } = splitDuration(ms);
  if (hours > 0) return t('scoreboard.duration.hoursMinutes', { hours, minutes });
  if (minutes > 0) return t('scoreboard.duration.minutes', { minutes });
  return t('scoreboard.duration.seconds', { seconds });
}

/**
 * Basic scoreboard of the primary app. Only plain, stored figures: time from
 * timed challenges, answers, sessions, days. Meaning and computation are
 * documented in docs/primary-design/scoreboard.md.
 */
export function PrimaryScoreboard({ sessions, trainingResults, hasActivity }: Props) {
  const { t, i18n } = useTranslation();
  const board = useMemo(() => buildScoreboard(sessions, trainingResults), [sessions, trainingResults]);
  // The decimal units are not in the shared `allGames` list, so look there too.
  const gameOf = (gameId: string) => findGame(gameId) ?? decimalPlaceValueGames.find((game) => game.id === gameId);
  const nameOf = (gameId: string) => {
    const game = gameOf(gameId);
    if (game) return t(gameNameKey(game));
    const training = getTrainingActivity(gameId);
    return training ? t(`${training.i18nPrefix}.gameName`) : gameId;
  };

  if (!hasActivity) {
    return (
      <section className="scb-empty" data-testid="scoreboard-empty">
        <Mascot className="scb-empty-mascot" pose="happy" />
        <h2 className="scb-empty-title">{t('scoreboard.empty.title')}</h2>
        <p className="scb-empty-body">{t('scoreboard.empty.body')}</p>
        <Link className="btn btn-primary" to="/topics">
          {t('scoreboard.empty.cta')}
          <ArrowIcon className="scb-arrow" />
        </Link>
      </section>
    );
  }

  const lastGame = board.last ? gameOf(board.last.gameId) : undefined;
  const continuePath = lastGame?.path ?? null;
  // Time is only measured in timed challenges. A time card shows only with a real measured value; without any,
  // it is hidden (no empty dash). Showing time for regular practice later only needs the data to exist.
  const showTimeTotal = board.timedSessions > 0 && board.timedMsTotal > 0;
  const showTimeWeek = board.timedMsThisWeek > 0;
  const stats = [
    ...(showTimeTotal
      ? [{ key: 'timeTotal', value: formatTime(t, board.timedMsTotal, true), label: t('scoreboard.cards.timeTotal') }]
      : []),
    ...(showTimeWeek
      ? [{ key: 'timeWeek', value: formatTime(t, board.timedMsThisWeek, true), label: t('scoreboard.cards.timeWeek') }]
      : []),
    {
      key: 'accuracy',
      value: board.accuracy === null ? '—' : `${accuracyPercent(board.accuracy)}%`,
      label: t('scoreboard.cards.accuracy'),
    },
    { key: 'days', value: String(board.daysThisWeek), label: t('scoreboard.cards.days') },
    { key: 'exercises', value: String(board.exercisesAnswered), label: t('scoreboard.cards.exercises') },
    { key: 'sessions', value: String(board.sessionsCompleted), label: t('scoreboard.cards.sessions') },
  ];

  return (
    <div className="scb" data-testid="scoreboard">
      <header className="scb-hero">
        <div>
          <p className="scb-subtitle">{t('scoreboard.subtitle')}</p>
          {board.last && (
            <p className="scb-last" data-testid="scoreboard-last">
              {t('scoreboard.last', {
                name: nameOf(board.last.gameId),
                date: new Date(board.last.completedAt).toLocaleDateString(i18n.language, {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                }),
              })}
            </p>
          )}
        </div>
        <MascotHero className="scb-hero-mascot" />
      </header>

      <div className="scb-stats" data-count={stats.length}>
        {stats.map((stat) => (
          <div className="scb-stat" key={stat.key} data-testid={`scoreboard-${stat.key}`}>
            <MathText className="scb-stat-value">{stat.value}</MathText>
            <span className="scb-stat-label">{stat.label}</span>
          </div>
        ))}
      </div>
      {(showTimeTotal || showTimeWeek) && <p className="scb-note">{t('scoreboard.timeNote')}</p>}

      <div className="scb-columns">
        <section className="scb-card scb-progress" aria-labelledby="scb-progress-title">
          <h3 className="scb-card-title" id="scb-progress-title">
            {t('scoreboard.progress.title')}
          </h3>
          <p className="scb-card-sub">{t('scoreboard.progress.subtitle')}</p>
          <ul className="scb-tiles">
            {board.perActivity.map((row) => {
              const percent = row.accuracy === null ? 0 : accuracyPercent(row.accuracy);
              const name = nameOf(row.gameId);
              const startPath = practicePathFor(row.gameId);
              return (
                <li className="scb-tile" key={row.gameId} data-testid="scoreboard-tile">
                  {startPath ? (
                    <Link className="scb-tile-title scb-tile-start" to={startPath} data-testid="scoreboard-row-link">
                      {name}
                    </Link>
                  ) : (
                    <span className="scb-tile-title">{name}</span>
                  )}
                  <AccuracyPie percent={row.accuracy === null ? null : percent} label={t('scoreboard.progress.barLabel', { name, percent })} />
                  <span className="scb-tile-value" dir="ltr">
                    {row.accuracy === null ? t('scoreboard.progress.noAnswers') : `${percent}%`}
                  </span>
                  <span className="scb-tile-meta">{t('scoreboard.progress.rowMeta', { correct: row.correct, total: row.answered })}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="scb-card scb-next" aria-labelledby="scb-next-title">
          <h3 className="scb-card-title" id="scb-next-title">
            {t('scoreboard.next.title')}
          </h3>
          <p className="scb-card-sub">{t('scoreboard.next.body')}</p>
          <Mascot className="scb-next-mascot" pose="flag" />
          <Link className="btn btn-primary scb-next-cta" to={continuePath ?? '/topics'}>
            {t(continuePath ? 'scoreboard.next.cta' : 'scoreboard.next.pick')}
            <ArrowIcon className="scb-arrow" />
          </Link>
        </section>
      </div>

      <p className="scb-scope">{t('scoreboard.scope')}</p>
      <a className="scb-history-link" href="#activity-recent">
        {t('scoreboard.history')}
      </a>
    </div>
  );
}
