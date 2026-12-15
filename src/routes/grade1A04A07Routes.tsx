import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { GRADE1_A04_A07_PATHS as P } from '../grade1/a04a07/registry';

/** Routes of the Grade 1 units A04-A07 (numbers to 20, add/subtract to 20, first compound, word problems). Lazy, like every primary page. */
export function grade1A04A07Routes() {
  const NumbersTo20Page = lazy(() => import('../pages/grade1a04a07/Grade1Pages').then((m) => ({ default: m.NumbersTo20Page })));
  const AddSubTo20LessonPage = lazy(() => import('../pages/grade1a04a07/Grade1Pages').then((m) => ({ default: m.AddSubTo20LessonPage })));
  const AddSubTo20PracticePage = lazy(() => import('../pages/grade1a04a07/Grade1Pages').then((m) => ({ default: m.AddSubTo20PracticePage })));
  const FirstCompoundPage = lazy(() => import('../pages/grade1a04a07/Grade1Pages').then((m) => ({ default: m.FirstCompoundPage })));
  const WordProblemsPage = lazy(() => import('../pages/grade1a04a07/Grade1Pages').then((m) => ({ default: m.WordProblemsPage })));
  return [
    <Route key={P.numbersTo20} path={P.numbersTo20} element={<NumbersTo20Page />} />,
    <Route key={P.addSubTo20} path={P.addSubTo20} element={<AddSubTo20LessonPage />} />,
    <Route key={P.addSubTo20Practice} path={P.addSubTo20Practice} element={<AddSubTo20PracticePage />} />,
    <Route key={P.firstCompound} path={P.firstCompound} element={<FirstCompoundPage />} />,
    <Route key={P.wordProblems} path={P.wordProblems} element={<WordProblemsPage />} />,
  ];
}
