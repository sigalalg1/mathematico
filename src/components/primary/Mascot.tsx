import { useId, type SVGProps } from 'react';

/*
 * Cheshbonix mascot: an original orange rounded-square character with a face,
 * arms, legs and purple shoes. PLACEHOLDER artwork drawn in code so the screens
 * do not depend on bitmap assets; the owner can swap it for final illustration
 * (keep the `Mascot` / `MascotHero` component API and nothing else changes).
 * Purely decorative by default (aria-hidden); pass `title` to expose it.
 */

export type MascotPose = 'cheer' | 'flag' | 'happy' | 'celebrate' | 'encourage';

interface MascotProps extends Omit<SVGProps<SVGSVGElement>, 'title'> {
  pose?: MascotPose;
  /** Accessible name. Omit for decorative use. */
  title?: string;
}

const ORANGE = '#f77f1f';
const ORANGE_DARK = '#d9650d';
const PURPLE = '#7a5be8';
const PURPLE_DARK = '#4529b8';
const INK = '#1b1a3d';

function PlusSign({ x, y, size, rotate = 0 }: { x: number; y: number; size: number; rotate?: number }) {
  const arm = size / 2.6;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`} fill={PURPLE}>
      <rect x={-size / 2} y={-arm / 2} width={size} height={arm} rx={arm / 3} />
      <rect x={-arm / 2} y={-size / 2} width={arm} height={size} rx={arm / 3} />
    </g>
  );
}

export function Mascot({ pose = 'cheer', title, ...rest }: MascotProps) {
  const clipId = useId();
  const label = title ? { role: 'img' as const, 'aria-label': title } : { 'aria-hidden': true as const };
  return (
    <svg viewBox="0 0 240 240" focusable="false" {...label} {...rest}>
      <ellipse cx="124" cy="226" rx="70" ry="9" fill="#2a1a6b" opacity="0.1" />

      {/* legs */}
      <g fill="none" stroke={ORANGE} strokeWidth="10" strokeLinecap="round">
        <path d="M108 158 Q104 186 92 206" />
        <path d="M148 154 Q166 170 176 190" />
      </g>
      {/* shoes */}
      <g>
        <g transform="rotate(-8 86 212)">
          <ellipse cx="84" cy="213" rx="21" ry="11" fill={PURPLE_DARK} />
          <path d="M66 218 Q84 226 104 217" stroke="#f4f0ff" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M80 205 l8 4 M76 210 l8 4" stroke="#f4f0ff" strokeWidth="2.5" strokeLinecap="round" />
        </g>
        <g transform="rotate(-24 182 194)">
          <ellipse cx="182" cy="195" rx="21" ry="11" fill={PURPLE_DARK} />
          <path d="M163 201 Q182 208 202 198" stroke="#f4f0ff" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M178 187 l8 4 M174 192 l8 4" stroke="#f4f0ff" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      </g>

      {/* arms */}
      <g fill="none" stroke={ORANGE} strokeWidth="10" strokeLinecap="round">
        {pose === 'celebrate' ? (
          <>
            <path d="M176 104 Q206 92 206 60" />
            <path d="M70 112 Q42 98 44 66" />
          </>
        ) : pose === 'happy' || pose === 'encourage' ? (
          <>
            <path d="M176 104 Q202 104 208 84" />
            <path d="M70 112 Q48 112 42 92" />
          </>
        ) : (
          <>
            <path d="M174 96 Q200 80 204 52" />
            <path d="M72 112 Q50 124 52 100" />
          </>
        )}
      </g>
      <g fill={ORANGE}>
        {pose === 'celebrate' ? (
          <>
            <circle cx="206" cy="55" r="10" />
            <circle cx="44" cy="60" r="10" />
          </>
        ) : pose === 'happy' || pose === 'encourage' ? (
          <>
            <circle cx="208" cy="80" r="10" />
            <circle cx="42" cy="88" r="10" />
          </>
        ) : (
          <>
            <circle cx="205" cy="47" r="10" />
            <circle cx="52" cy="95" r="10" />
          </>
        )}
      </g>

      {/* held item */}
      {pose === 'cheer' && <PlusSign x={207} y={26} size={40} rotate={-8} />}
      {pose === 'flag' && (
        <g>
          <path d="M207 48 V6" stroke={PURPLE_DARK} strokeWidth="4" strokeLinecap="round" />
          <path d="M207 8 H238 L230 20 L238 32 H207 Z" fill={PURPLE} />
          <PlusSign x={221} y={20} size={11} />
        </g>
      )}

      {pose === 'celebrate' && (
        <g>
          <g fill="#a6d41c">
            <rect x="22" y="22" width="12" height="6" rx="3" transform="rotate(-30 28 25)" />
            <circle cx="120" cy="14" r="5" />
            <rect x="214" y="110" width="12" height="6" rx="3" transform="rotate(35 220 113)" />
          </g>
          <g fill="#ffc928">
            <circle cx="86" cy="22" r="5" />
            <rect x="14" y="120" width="12" height="6" rx="3" transform="rotate(20 20 123)" />
            <circle cx="170" cy="20" r="4.5" />
          </g>
          <g stroke="#7a5be8" strokeWidth="4" strokeLinecap="round">
            <path d="M52 34l8 8M60 34l-8 8M196 24l7 7M203 24l-7 7" />
          </g>
        </g>
      )}
      {pose === 'encourage' && (
        <g stroke="#a6d41c" strokeWidth="5" strokeLinecap="round">
          <path d="M40 54l-9-6M46 40l-4-9M214 70l10-4" />
        </g>
      )}

      {/* body */}
      <g transform="rotate(-12 125 105)">
        <clipPath id={clipId}>
          <rect x="68" y="48" width="112" height="112" rx="32" />
        </clipPath>
        <rect x="68" y="48" width="112" height="112" rx="32" fill={ORANGE} />
        <rect x="60" y="138" width="128" height="30" fill={ORANGE_DARK} opacity="0.35" clipPath={`url(#${clipId})`} />
        <rect x="76" y="54" width="96" height="36" rx="20" fill="#fff" opacity="0.16" />

        {/* eyebrows */}
        <path d="M92 72 q12 -9 26 -2" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M134 68 q12 -7 24 2" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
        {/* eyes */}
        <ellipse cx="105" cy="94" rx="13" ry="15" fill="#fff" />
        <ellipse cx="146" cy="92" rx="13" ry="15" fill="#fff" />
        <circle cx="109" cy="96" r="6.5" fill={INK} />
        <circle cx="150" cy="94" r="6.5" fill={INK} />
        <circle cx="111" cy="93" r="2.2" fill="#fff" />
        <circle cx="152" cy="91" r="2.2" fill="#fff" />
        {/* mouth */}
        <path d="M106 121 Q128 152 152 119 Q129 127 106 121 Z" fill="#5a1530" />
        <ellipse cx="129" cy="136" rx="10" ry="5.5" fill="#ff7da0" />
      </g>
    </svg>
  );
}

/** Mascot standing on purple steps with a cone, ball and cube: the welcome-screen hero. */
export function MascotHero({ title, ...rest }: Omit<SVGProps<SVGSVGElement>, 'title'> & { title?: string }) {
  const label = title ? { role: 'img' as const, 'aria-label': title } : { 'aria-hidden': true as const };
  return (
    <svg viewBox="0 0 520 470" focusable="false" {...label} {...rest}>
      {/* background grid card */}
      <g transform="rotate(-6 70 330)">
        <rect x="22" y="240" width="170" height="170" rx="18" fill="#efe9ff" stroke="#cfc4f5" strokeWidth="3" />
        <g stroke="#cfc4f5" strokeWidth="2">
          <path d="M22 282 H192 M22 324 H192 M22 366 H192 M64 240 V410 M106 240 V410 M148 240 V410" />
        </g>
      </g>
      {/* floating signs */}
      <g>
        <path d="M120 170 q10 -70 90 -86" stroke="#bfb2f0" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" fill="none" />
        <g fill="#a6d41c">
          <rect x="30" y="98" width="46" height="10" rx="5" />
          <circle cx="53" cy="82" r="6" />
          <circle cx="53" cy="124" r="6" />
        </g>
        <g stroke="#7a5be8" strokeWidth="11" strokeLinecap="round">
          <path d="M62 190 l32 32 M94 190 l-32 32" />
        </g>
        <rect x="330" y="150" width="50" height="14" rx="7" fill="#f47b20" transform="rotate(-8 355 157)" />
        <g fill="#7a5be8">
          <rect x="296" y="236" width="52" height="9" rx="4.5" />
          <rect x="296" y="254" width="52" height="9" rx="4.5" />
        </g>
        <g stroke="#a6d41c" strokeWidth="6" strokeLinecap="round">
          <path d="M290 30 l8 -18 M312 38 l16 -12 M268 24 l0 -16" />
        </g>
      </g>

      {/* steps */}
      <g>
        <rect x="150" y="390" width="250" height="40" rx="10" fill="#8f77ee" />
        <rect x="150" y="372" width="250" height="26" rx="10" fill="#b4a1f6" />
        <rect x="210" y="338" width="190" height="40" rx="10" fill="#8f77ee" />
        <rect x="210" y="322" width="190" height="24" rx="10" fill="#b4a1f6" />
        <rect x="270" y="286" width="130" height="44" rx="10" fill="#8f77ee" />
        <rect x="270" y="270" width="130" height="24" rx="10" fill="#b4a1f6" />
      </g>
      {/* cone, ball, cubes */}
      <polygon points="60,420 112,420 86,340" fill="#ffc928" />
      <polygon points="86,340 112,420 96,420" fill="#e8a900" opacity="0.5" />
      <circle cx="168" cy="400" r="30" fill="#a6d41c" />
      <circle cx="158" cy="390" r="9" fill="#fff" opacity="0.35" />
      <rect x="392" y="330" width="84" height="96" rx="8" fill="#a6d41c" />
      <rect x="392" y="330" width="84" height="22" rx="8" fill="#c5e65a" />
      <rect x="340" y="388" width="54" height="42" rx="6" fill="#8f77ee" />

      <Mascot pose="cheer" x="130" y="30" width="330" height="330" />
    </svg>
  );
}
