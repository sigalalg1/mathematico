import { useTranslation } from 'react-i18next';

/**
 * The home hero of the owner's colorful-notebook prototype: an orange character playing tennis on notebook squares
 * (net, dotted ball arc, a "+" and a "=" card), plus two hand-written notes. The artwork is the owner's own design.
 * The scene is decorative apart from its short accessible label.
 */
export function CourtScene() {
  const { t } = useTranslation();
  const label = t('primary.notebook.home.courtLabel');
  return (
    <div className="cx-tennis-scene" role="group" aria-label={t('primary.notebook.home.sceneLabel')}>
      <div className="cx-scribble" aria-hidden="true">
        {t('primary.notebook.home.scribbleLine1')}
        <br />
        {t('primary.notebook.home.scribbleLine2')}
      </div>
      <span className="cx-scribble-ball" aria-hidden="true">
        {t('primary.notebook.home.scribbleBall')}
      </span>
      <svg className="cx-court-art" viewBox="0 0 1160 250" role="img" aria-label={label}><defs><pattern id="cx-net-grid" width="15" height="13" patternUnits="userSpaceOnUse"><path d="M15 0H0V13" fill="none" stroke="#4F8580" strokeWidth="1"/></pattern><pattern id="cx-racket-mesh" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M9 0H0V9" stroke="#77A49D" fill="none" strokeWidth=".8"/></pattern></defs><path d="M150 239H1050M205 210H1007M247 180H969M285 150H933M325 123H893M362 99H857M401 77H819M198 239 410 77M301 239 475 77M405 239 540 77M510 239 605 77M615 239 670 77M720 239 735 77M825 239 800 77M930 239 865 77" stroke="#C7DAD4" strokeWidth="1.4" opacity=".55" fill="none"/><path d="M320 135Q520-20 852 63" fill="none" stroke="#39736E" strokeWidth="4" strokeDasharray="1 12" strokeLinecap="round"/>
<g className="cx-game-ball"><circle cx="852" cy="63" r="21" fill="#B8D736"/><path d="M844 44c17 10 22 13 7 22s-15 12-8 16" stroke="white" strokeWidth="3" fill="none"/></g>
<g transform="translate(588 125)"><path d="M0 0 174 24V104L0 75Z" fill="url(#cx-net-grid)" stroke="#4F8580" strokeWidth="2"/><path d="M0 0 174 24" stroke="#39736E" strokeWidth="5"/><path d="M0-10V97m174-79v107" stroke="#4F8580" strokeWidth="9" strokeLinecap="round"/></g>
<g transform="translate(438 169) rotate(-7)"><path d="M0 0h66l-8 46H-8Z" fill="#FFFFFF" stroke="#4F8580" strokeWidth="2"/><path d="M24 11v25M12 23h25" stroke="#39736E" strokeWidth="8" strokeLinecap="round"/></g>
<g transform="translate(855 155) rotate(5)"><path d="M0 0h61l-4 57H-7Z" fill="#FFFFFF" stroke="#4F8580" strokeWidth="2"/><path d="m13 21 26-2m-28 15 26-2" stroke="#39736E" strokeWidth="7" strokeLinecap="round"/><path d="M61 0 78 57H57Z" fill="#C7DAD4" stroke="#4F8580" strokeWidth="1.5"/></g>
<g className="cx-mascot-body"><ellipse cx="306" cy="220" rx="59" ry="7" fill="#C7DAD4" opacity=".7"/><path d="m294 177-21 27-12 1m66-24 14 22 16-2" fill="none" stroke="#39736E" strokeWidth="12" strokeLinecap="round"/><path d="m280 128-22 11-16-4m92-16 24-17 9-16" fill="none" stroke="#39736E" strokeWidth="10" strokeLinecap="round"/><g transform="rotate(9 307 131)"><rect x="278" y="67" width="65" height="119" rx="31" fill="#F4AB60"/><path d="M280 91 338 77" stroke="#8BC1B2" strokeWidth="13" strokeLinecap="round"/><path d="m290 111 7-2m22-4 7 2" stroke="#233B39" strokeWidth="3" strokeLinecap="round"/><ellipse cx="295" cy="118" rx="2.7" ry="3.8" fill="#233B39"/><ellipse cx="322" cy="114" rx="2.7" ry="3.8" fill="#233B39"/><path d="M296 134q14 13 26-2" stroke="#233B39" strokeWidth="3" fill="none" strokeLinecap="round"/></g><g transform="rotate(29 384 59)"><ellipse cx="384" cy="52" rx="24" ry="34" fill="url(#cx-racket-mesh)" stroke="#F4AB60" strokeWidth="4"/><path d="M384 85v28" stroke="#39736E" strokeWidth="8" strokeLinecap="round"/></g></g></svg>
    </div>
  );
}
