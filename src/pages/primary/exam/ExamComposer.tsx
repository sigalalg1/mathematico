import { useMemo, useState, type ClipboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../../components/PageLayout';
import { FilterBar, FilterPills, SearchField, SidePanel } from '../../../components/primary/proto';
import { useEntitlement } from '../../../licensing/useEntitlement';
import { LockBadge } from '../../../licensing/LockBadge';
import {
  MAX_EXAM_ACTIVITIES,
  questionCountOptions,
  readSavedList,
  removeActivity,
  resolveExamCount,
  restoreSavedList,
  toggleActivity,
  writeSavedList,
} from '../../../exam/examComposer';
import {
  examActivityLabel,
  getExamActivity,
  getExamGrades,
  getExamTopics,
  isExamActivityLocked,
  type ExamActivity,
} from '../../../exam/examCatalog';
import { filterTopicActivities } from '../../../topicsPicker/search';
import { subjectToneForTopic } from '../../../topicsPicker/subjectTone';
import { analyzeTeacherMessage, looksLikeMessage, type TeacherAnalysis } from '../../../exam/teacherMessage';
import { useActiveProfile } from '../../../profile/useChildProfiles';
import { TeacherMessagePanel, type TeacherApplyOutcome, type TeacherResult } from './TeacherMessagePanel';

const PRIMARY_GRADES = [1, 2, 3, 4, 5, 6];
/** The first filter tab: every topic of the listed grades. */
const ALL_TAB = '';

export interface ExamConfig {
  activityIds: string[];
  /** The count the child asked for; the allowed one is derived (`resolveExamCount`). */
  wantedCount: number | null;
  /** True = feedback only at the end. */
  deferred: boolean;
}

interface ExamComposerProps {
  userId: string | null;
  config: ExamConfig;
  onChange: (config: ExamConfig) => void;
  onStart: () => void;
  /** Shown above the form, e.g. when the exam could not be built. */
  error?: string | null;
}

/** The exam composer (/exam): grade filter, grouped checkable activities, and the "my test" side panel. */
export function ExamComposer({ userId, config, onChange, onStart, error }: ExamComposerProps) {
  const { t } = useTranslation();
  const plan = useEntitlement();
  const grades = useMemo(() => getExamGrades(), []);
  const childGrade = useActiveProfile().active?.grade ?? null;
  const [gradeFilter, setGradeFilter] = useState<number[]>(() => {
    // Open on the child's grade, plus the grades of an already chosen list; with neither, the first grade that has content.
    const chosen = config.activityIds.map((id) => getExamActivity(id)?.gradeId).filter((g): g is number => g !== undefined);
    const own = childGrade !== null && grades.includes(childGrade) ? [childGrade] : [];
    const open = [...new Set([...own, ...chosen])].sort((a, b) => a - b);
    return open.length > 0 ? open : grades.slice(0, 1);
  });
  // The grade a teacher's message is read for when it names none: the one grade chosen in the filter; with several, the last message's grade, the child's grade, else the first.
  // After a message was read, its grade stays the one to use while it is still in the filter (reading a message opens the grades of what it picked).
  const [readGrade, setReadGrade] = useState<number | null>(null);
  const chosenGrade =
    gradeFilter.length === 1
      ? gradeFilter[0]
      : readGrade !== null && gradeFilter.includes(readGrade)
        ? readGrade
        : childGrade !== null && gradeFilter.includes(childGrade)
          ? childGrade
          : (gradeFilter[0] ?? 1);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState(ALL_TAB);
  const [message, setMessage] = useState<string | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [limitHit, setLimitHit] = useState(false);
  // Topics the child folded away. A search always shows its matches, so folding is ignored while searching.
  const [folded, setFolded] = useState<Set<string>>(() => new Set());
  const [saved, setSaved] = useState(() => readSavedList(userId));
  // "Paste the teacher's message": null = closed; the text is what was pasted into the search box (empty when opened by the button).
  const [teacher, setTeacher] = useState<{ text: string; result: TeacherResult | null; key: number } | null>(null);

  const selected = config.activityIds;
  const count = resolveExamCount(config.wantedCount, selected.length);
  const countOptions = questionCountOptions(Math.max(selected.length, 1));
  const minCount = countOptions[0];

  const groups = useMemo(() => {
    const result: { gradeId: number; topicId: string; topicName: string; activities: ExamActivity[] }[] = [];
    for (const gradeId of [...gradeFilter].sort((a, b) => a - b)) {
      for (const topic of getExamTopics(gradeId)) {
        const matching = filterTopicActivities(query, {
          topicName: t(topic.nameKey),
          activities: topic.activities.map((activity) => ({ activity, name: examActivityLabel(t, activity) })),
        });
        if (matching) result.push({ gradeId, topicId: topic.id, topicName: t(topic.nameKey), activities: matching });
      }
    }
    return result;
    // `t` changes with the language, which changes the names being searched.
  }, [gradeFilter, query, t]);

  const tabs = useMemo(() => [ALL_TAB, ...new Set(groups.map((group) => group.topicName))], [groups]);
  const activeTab = tabs.includes(tab) ? tab : ALL_TAB;
  const shownGroups = activeTab === ALL_TAB ? groups : groups.filter((group) => group.topicName === activeTab);

  const groupKey = (group: { gradeId: number; topicId: string }) => `${group.gradeId}:${group.topicId}`;
  const isOpen = (group: { gradeId: number; topicId: string }) => query.trim() !== '' || !folded.has(groupKey(group));
  const toggleFold = (key: string) =>
    setFolded((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const allOpen = shownGroups.every(isOpen);
  const setAllFolded = (fold: boolean) => setFolded(fold ? new Set(shownGroups.map(groupKey)) : new Set());

  const gradeOptions = PRIMARY_GRADES.map((id) => ({
    value: id,
    label: t(`primary.start.gradeLetters.${id}`),
    ariaLabel: t(`grades.${id}`),
    disabled: !grades.includes(id),
  }));

  const toggleGrade = (grade: number) => {
    // A filter only decides what is listed: it never touches the selection. At least one grade stays on.
    setGradeFilter((current) => {
      if (current.includes(grade)) return current.length > 1 ? current.filter((value) => value !== grade) : current;
      return [...current, grade].sort((a, b) => a - b);
    });
  };

  const setConfig = (patch: Partial<ExamConfig>) => onChange({ ...config, ...patch });

  const toggle = (activity: ExamActivity) => {
    const result = toggleActivity(selected, activity.id);
    setLimitHit(result.reason === 'limit');
    if (result.changed) setConfig({ activityIds: result.ids });
    setMessage(null);
  };

  const remove = (activityId: string) => {
    setLimitHit(false);
    setConfig({ activityIds: removeActivity(selected, activityId) });
    setMessage(null);
  };

  const usableActivity = (id: string) => {
    const activity = getExamActivity(id);
    return activity !== undefined && !isExamActivityLocked(activity, plan);
  };
  const lockedActivity = (id: string) => {
    const activity = getExamActivity(id);
    return activity !== undefined && isExamActivityLocked(activity, plan);
  };

  const openTeacher = (text: string, result: TeacherResult | null = null) =>
    setTeacher((current) => ({ text, result, key: (current?.key ?? 0) + 1 }));

  const onSearchPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    // A whole message pasted into the search box goes to the teacher panel (a search box would flatten its lines).
    const pasted = event.clipboardData.getData('text');
    if (!looksLikeMessage(pasted)) return;
    event.preventDefault();
    const analysis = analyzeTeacherMessage(pasted, { fallbackGrade: chosenGrade, isUsable: usableActivity, isLocked: lockedActivity });
    openTeacher(pasted, { analysis, outcome: applyTeacher(analysis) });
  };

  const applyTeacher = (analysis: TeacherAnalysis): TeacherApplyOutcome => {
    const fresh = analysis.activityIds.filter((id) => !selected.includes(id));
    const room = Math.max(0, MAX_EXAM_ACTIVITIES - selected.length);
    const added = fresh.slice(0, room);
    if (added.length > 0) setConfig({ activityIds: [...selected, ...added] });
    // List the grades of what the message picked, so the child sees it ticked in the list.
    const pickedGrades = [...new Set(analysis.activityIds.map((id) => getExamActivity(id)?.gradeId).filter((g): g is number => g !== undefined))];
    setGradeFilter([...new Set([analysis.grade, ...pickedGrades])].sort((a, b) => a - b));
    setReadGrade(analysis.grade);
    setQuery('');
    setTab(ALL_TAB);
    setLimitHit(false);
    setMessage(null);
    return { added: added.length, droppedByLimit: fresh.length - added.length };
  };

  const save = () => {
    const ok = writeSavedList(userId, { activityIds: selected, count, deferred: config.deferred });
    setSaved(readSavedList(userId));
    setMessage(t(ok ? 'primary.exam.saved' : 'primary.exam.saveFailed'));
  };

  const load = () => {
    if (!saved) return;
    const restored = restoreSavedList(saved);
    // A saved item that the current plan cannot open is not loaded (same rule as the checkboxes).
    const usable = restored.activityIds.filter((id) => {
      const activity = getExamActivity(id);
      return activity !== undefined && !isExamActivityLocked(activity, plan);
    });
    const lockedDropped = restored.activityIds.length - usable.length;
    onChange({ activityIds: usable, wantedCount: restored.count, deferred: restored.deferred });
    // Show the grades of what was loaded, so the child sees it. Selections elsewhere stay listed in the panel.
    const loadedGrades = [...new Set(usable.map((id) => getExamActivity(id)!.gradeId))].sort((a, b) => a - b);
    if (loadedGrades.length > 0) setGradeFilter(loadedGrades);
    setLimitHit(false);
    if (usable.length === 0) setMessage(t('primary.exam.loadedEmpty'));
    else if (restored.dropped > 0) setMessage(t('primary.exam.loadedStale', { count: restored.dropped }));
    else if (lockedDropped > 0) setMessage(t('primary.exam.loadedLocked', { count: lockedDropped }));
    else setMessage(t('primary.exam.loaded'));
  };

  const base = selected.length > 0 ? Math.floor(count / selected.length) : 0;
  const extra = selected.length > 0 ? count - base * selected.length : 0;
  const anyLocked = groups.some((group) => group.activities.some((activity) => isExamActivityLocked(activity, plan)));

  const startLabel = selected.length > 0 ? t('primary.notebook.exam.startWithCount', { count }) : t('primary.notebook.exam.start');
  const summaryLine =
    selected.length > 0
      ? t('primary.notebook.exam.summary', {
          selected: t('primary.exam.selectedCount', { count: selected.length }),
          count,
          feedback: t(config.deferred ? 'primary.notebook.exam.feedbackEnd' : 'primary.notebook.exam.feedbackEach'),
        })
      : t('primary.exam.selectedNone');

  const actions = (
    <>
      <button
        type="button"
        className="btn btn-soft"
        aria-expanded={optionsOpen}
        aria-controls="exam-options"
        data-testid="exam-options-toggle"
        onClick={() => setOptionsOpen((open) => !open)}
      >
        {t(optionsOpen ? 'primary.notebook.optionsClose' : 'primary.notebook.optionsOpen')}
      </button>
    </>
  );

  const bottomBar = (
    <>
      <p className="cx-bottom-bar-text" data-testid="exam-bottom-summary">
        {summaryLine}
      </p>
      <button type="button" className="btn btn-orange cx-bottom-start" disabled={selected.length === 0} data-testid="exam-start" onClick={onStart}>
        {startLabel}
      </button>
    </>
  );

  const settings = optionsOpen ? (
    <div className="cx-settings-block" id="exam-options" data-testid="exam-options">
      <div className="cx-settings-inline">
        <FilterPills
          label={t('primary.exam.countLabel')}
          caption={t('primary.notebook.exam.countCaption')}
          options={countOptions.map((value) => ({ value, label: String(value) }))}
          selected={[count]}
          onToggle={(value) => setConfig({ wantedCount: value })}
        />
        <label className="cx-toggle-row">
          <input
            type="checkbox"
            role="switch"
            checked={config.deferred}
            data-testid="exam-deferred"
            onChange={(event) => setConfig({ deferred: event.target.checked })}
          />
          <span>{t('primary.exam.feedbackToggle')}</span>
        </label>
      </div>
      <p className="cxt-note">{t(config.deferred ? 'primary.exam.feedbackOnHelp' : 'primary.exam.feedbackOffHelp')}</p>
      {selected.length > 5 && (
        <p className="cxt-note" data-testid="exam-count-rule">
          {t('primary.exam.countRule', { n: selected.length, min: minCount })}
        </p>
      )}
      {selected.length > 0 && (
        <p className="cxt-note" data-testid="exam-split">
          {extra === 0 ? t('primary.exam.splitEven', { count: base }) : t('primary.exam.splitExtra', { count: base, extra })}
        </p>
      )}
    </div>
  ) : null;

  return (
    <PageLayout
      title={t('primary.notebook.exam.title')}
      subtitle={<span data-testid="exam-summary-line">{summaryLine}</span>}
      backTo="/home"
      backLabel={t('primary.notebook.backHome')}
      actions={actions}
      settings={settings}
      bottomBar={bottomBar}
    >
      <p className="cx-defaults-note" data-testid="exam-defaults-note">
        {t(selected.length > 0 ? 'primary.notebook.exam.defaultsNote' : 'primary.exam.startHint')}
      </p>
      <div className="cxt-calm">
      <FilterBar>
        <SearchField
          id="exam-search"
          value={query}
          onChange={setQuery}
          label={t('primary.exam.searchLabel')}
          placeholder={t('primary.exam.searchPlaceholder')}
          onPaste={onSearchPaste}
        />
        <button
          type="button"
          className="btn btn-soft cxe-teacher-open"
          aria-expanded={teacher !== null}
          data-testid="exam-teacher-open"
          onClick={() => (teacher ? setTeacher(null) : openTeacher(''))}
        >
          {t('primary.exam.teacher.open')}
        </button>
        <FilterPills
          label={t('primary.exam.gradeFilter')}
          caption={t('primary.notebook.exam.gradeCaption')}
          options={gradeOptions}
          selected={gradeFilter}
          onToggle={toggleGrade}
        />
      </FilterBar>
      <div className="cx-workspace cxe-workspace" data-testid="exam-composer">
      <section aria-label={t('primary.exam.sectionLabel')}>
        {teacher && (
          <TeacherMessagePanel
            key={teacher.key}
            initialText={teacher.text}
            initialResult={teacher.result}
            chosenGrade={chosenGrade}
            isUsable={usableActivity}
            isLocked={lockedActivity}
            onApply={applyTeacher}
            onClose={() => setTeacher(null)}
          />
        )}
        <p className="cxt-note">{t('primary.exam.filterNote')}</p>
        {anyLocked && (
          <p className="cxt-lock-note" id="exam-lock-note" data-testid="exam-lock-note">
            {t('primary.exam.lockedNote')}
          </p>
        )}

        {tabs.length > 2 && (
          <div className="cxe-tabs" role="group" aria-label={t('primary.notebook.exam.tabsLabel')} data-testid="exam-tabs">
            {tabs.map((tab) => (
              <button
                key={tab}
                type="button"
                className={`cxe-tab${tab === activeTab ? ' is-active' : ''}`}
                aria-pressed={tab === activeTab}
                data-testid={`exam-tab-${tab === ALL_TAB ? 'all' : tab}`}
                onClick={() => setTab(tab)}
              >
                {tab === ALL_TAB ? t('primary.notebook.exam.tabAll') : tab}
              </button>
            ))}
          </div>
        )}
        <div className="cxe-list">
        {shownGroups.length > 0 ? (
          <>
            {query.trim() === '' && (
              <div className="cxe-fold-bar">
                <button type="button" className="cx-inline-link" data-testid="exam-fold-all" onClick={() => setAllFolded(allOpen)}>
                  {t(allOpen ? 'primary.exam.foldAll' : 'primary.exam.unfoldAll')}
                </button>
              </div>
            )}
            {shownGroups.map((group) => {
              const open = isOpen(group);
              const key = groupKey(group);
              const picked = group.activities.filter((activity) => selected.includes(activity.id)).length;
              return (
                <fieldset className={`cxe-group${open ? '' : ' is-folded'}`} key={key} data-subject={subjectToneForTopic(group.topicId)} data-testid={`exam-group-${group.gradeId}-${group.topicId}`}>
                  <legend className="cxe-group-title">
                    <button
                      type="button"
                      className="cxe-fold"
                      aria-expanded={open}
                      data-testid={`exam-fold-${group.gradeId}-${group.topicId}`}
                      onClick={() => toggleFold(key)}
                    >
                      <span className="cxe-fold-chevron" aria-hidden="true">{open ? '▾' : '◂'}</span>
                      <span>{t('primary.exam.groupTitle', { grade: t(`grades.${group.gradeId}`), topic: group.topicName })}</span>
                      <span className="cxe-fold-count">{picked > 0 ? t('primary.exam.foldPicked', { picked, total: group.activities.length }) : group.activities.length}</span>
                    </button>
                  </legend>
                  {open && group.activities.map((activity) => {
                    const checked = selected.includes(activity.id);
                    const locked = isExamActivityLocked(activity, plan);
                    return (
                      <label className={`cxt-option cxe-option${checked ? ' is-selected' : ''}${locked ? ' is-locked' : ''}`} key={activity.id}>
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={locked && !checked}
                          data-testid={`exam-pick-${activity.id}`}
                          aria-describedby={locked ? 'exam-lock-note' : undefined}
                          onChange={() => toggle(activity)}
                        />
                        <span className="cxt-option-name">{examActivityLabel(t, activity)}</span>
                        {locked && <LockBadge />}
                      </label>
                    );
                  })}
                </fieldset>
              );
            })}
          </>
        ) : (
          <div className="cxt-empty" data-testid="exam-empty">
            <p>{t('primary.exam.empty')}</p>
            {query && (
              <button type="button" className="cx-inline-link cxt-clear" onClick={() => setQuery('')}>
                {t('primary.exam.clearSearch')}
              </button>
            )}
          </div>
        )}
        <p className="cxt-note">{t('primary.exam.excludedNote')}</p>
        </div>
      </section>


        <SidePanel
          id="exam-panel"
          title={t('primary.notebook.exam.panelTitle')}
          badge={t('primary.notebook.exam.badge', { count: selected.length })}
          label={t('primary.exam.panelLabel')}
        >
          {error && (
            <p className="cxt-lock-note" role="alert" data-testid="exam-error">
              {error}
            </p>
          )}
          <p className="cxt-note" role="status" data-testid="exam-selected-count">
            {selected.length === 0 ? t('primary.exam.selectedNone') : t('primary.exam.selectedCount', { count: selected.length })}
          </p>
        {selected.length > 0 && (
          <ul className="cxe-selected" aria-label={t('primary.exam.selectedList')} data-testid="exam-selected">
            {selected.map((id) => {
              const activity = getExamActivity(id);
              if (!activity) return null;
              return (
                <li className="cxe-selected-item" key={id} data-subject={subjectToneForTopic(activity.topicId)} data-testid={`exam-selected-${id}`}>
                  <span className="cxe-selected-name">{examActivityLabel(t, activity)}</span>
                  <small>{t(`grades.${activity.gradeId}`)}</small>
                  <button
                    type="button"
                    className="cxe-remove"
                    aria-label={t('primary.exam.remove', { name: examActivityLabel(t, activity) })}
                    data-testid={`exam-remove-${id}`}
                    onClick={() => remove(id)}
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {limitHit && (
          <p className="cxt-lock-note" role="status" data-testid="exam-limit-note">
            {t('primary.exam.limitNote', { max: MAX_EXAM_ACTIVITIES })}
          </p>
        )}
          <div className="cxt-separator" />
          <button type="button" className="btn btn-soft cxe-secondary" disabled={selected.length === 0} data-testid="exam-save" onClick={save}>
            {t('primary.exam.save')}
          </button>
          {saved && (
            <button type="button" className="cx-inline-link cxt-more" data-testid="exam-load" onClick={load}>
              {t('primary.exam.load')}
            </button>
          )}
          <p className="cxt-note" role="status" data-testid="exam-message">
            {message ?? t('primary.notebook.exam.panelNote')}
          </p>
          <p className="cxt-note">{t('primary.notebook.exam.filterKeeps')}</p>
        </SidePanel>
      </div>
      </div>
    </PageLayout>
  );
}
