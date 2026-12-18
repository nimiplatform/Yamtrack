import { MEDIA_TYPE_META, POSTER_THEME_PALETTES } from '../yamtrack/config';
import type { MediaEntry } from '../yamtrack/types';

export interface MediaPosterProps {
  readonly entry: Pick<MediaEntry, 'id' | 'title' | 'mediaType' | 'year' | 'creator' | 'posterTheme'>;
  readonly compact?: boolean;
  readonly className?: string;
}

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function splitTitleLines(title: string, maxChars: number, maxLines: number): string[] {
  const words = title.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word.length > maxChars ? `${word.slice(0, maxChars - 1)}…` : word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.length > 0 ? lines : [title.slice(0, maxChars)];
}

export function MediaPoster({ entry, compact = false, className = '' }: MediaPosterProps) {
  const palette = POSTER_THEME_PALETTES[entry.posterTheme] ?? POSTER_THEME_PALETTES.obsidian;
  const meta = MEDIA_TYPE_META[entry.mediaType];
  const seed = hashSeed(`${entry.id}:${entry.title}`);
  const gradId = `yt-grad-${seed}`;
  const glowId = `yt-glow-${seed}`;

  const orbX = 48 + (seed % 104);
  const orbY = 58 + ((seed >> 4) % 72);
  const titleLines = splitTitleLines(entry.title, compact ? 12 : 16, compact ? 2 : 3);

  return (
    <svg
      viewBox="0 0 200 300"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${entry.title} poster artwork`}
      className={`block w-full h-full select-none ${className}`}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={palette.bg2} />
          <stop offset="55%" stopColor={palette.bg1} />
          <stop offset="100%" stopColor="#0f1216" />
        </linearGradient>
        <radialGradient id={glowId} cx="50%" cy="35%" r="60%">
          <stop offset="0%" stopColor={palette.glow} stopOpacity="0.48" />
          <stop offset="65%" stopColor={palette.accent} stopOpacity="0.1" />
          <stop offset="100%" stopColor={palette.bg1} stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="200" height="300" fill={`url(#${gradId})`} />
      <rect width="200" height="300" fill={`url(#${glowId})`} />

      {/* Subtle architectural frame */}
      <rect
        x="10"
        y="10"
        width="180"
        height="280"
        rx="8"
        fill="none"
        stroke={palette.accent}
        strokeOpacity="0.22"
        strokeWidth="1"
      />

      {/* Media-type signature atmospheric motif */}
      {entry.mediaType === 'movie' && (
        <g opacity="0.34" stroke={palette.accent} fill="none">
          <circle cx={orbX} cy={orbY} r="44" strokeWidth="1.5" />
          <circle cx={orbX} cy={orbY} r="28" strokeWidth="1" strokeDasharray="5 4" />
          <line x1="16" y1="158" x2="184" y2="158" strokeWidth="1" strokeOpacity="0.6" />
          <rect x="22" y="24" width="12" height="8" rx="1.5" fill={palette.accent} fillOpacity="0.35" stroke="none" />
          <rect x="40" y="24" width="12" height="8" rx="1.5" fill={palette.accent} fillOpacity="0.22" stroke="none" />
          <rect x="166" y="24" width="12" height="8" rx="1.5" fill={palette.accent} fillOpacity="0.35" stroke="none" />
        </g>
      )}

      {entry.mediaType === 'tv' && (
        <g opacity="0.35" stroke={palette.accent} fill="none">
          <rect x="34" y="54" width="132" height="86" rx="10" strokeWidth="1.5" />
          <line x1="46" y1="78" x2="154" y2="78" strokeWidth="1" strokeOpacity="0.45" />
          <line x1="46" y1="96" x2="132" y2="96" strokeWidth="1" strokeOpacity="0.35" />
          <line x1="46" y1="114" x2="146" y2="114" strokeWidth="1" strokeOpacity="0.25" />
          <circle cx="144" cy="68" r="4" fill={palette.accent} stroke="none" />
        </g>
      )}

      {entry.mediaType === 'anime' && (
        <g opacity="0.38" stroke={palette.accent} fill="none">
          <circle cx="100" cy="100" r="46" strokeWidth="1.5" />
          <ellipse cx="100" cy="100" rx="74" ry="24" transform="rotate(-22 100 100)" strokeWidth="1.2" />
          <polygon points="100,66 106,94 134,100 106,106 100,134 94,106 66,100 94,94" fill={palette.accent} fillOpacity="0.24" strokeWidth="1" />
        </g>
      )}

      {entry.mediaType === 'manga' && (
        <g opacity="0.34" stroke={palette.accent} fill="none">
          <rect x="26" y="48" width="68" height="92" rx="3" strokeWidth="1.5" />
          <rect x="102" y="48" width="72" height="44" rx="3" strokeWidth="1.5" />
          <rect x="102" y="100" width="72" height="40" rx="3" strokeWidth="1.5" />
          <line x1="26" y1="140" x2="94" y2="48" strokeWidth="1" strokeOpacity="0.45" />
          <circle cx="138" cy="70" r="10" fill={palette.accent} fillOpacity="0.28" stroke="none" />
        </g>
      )}

      {entry.mediaType === 'book' && (
        <g opacity="0.38" stroke={palette.accent} fill="none">
          <path d="M46 146 V68 C46 54 60 44 100 44 C140 44 154 54 154 68 V146" strokeWidth="1.6" />
          <line x1="100" y1="44" x2="100" y2="146" strokeWidth="1" strokeDasharray="3 4" />
          <circle cx="100" cy="90" r="18" strokeWidth="1.2" />
          <circle cx="100" cy="90" r="5" fill={palette.accent} stroke="none" />
        </g>
      )}

      {entry.mediaType === 'game' && (
        <g opacity="0.38" stroke={palette.accent} fill="none">
          <polygon points="100,44 152,96 100,148 48,96" strokeWidth="1.6" />
          <polygon points="100,62 134,96 100,130 66,96" strokeWidth="1.2" fill={palette.accent} fillOpacity="0.14" />
          <circle cx="100" cy="96" r="7" fill={palette.accent} stroke="none" />
        </g>
      )}

      {/* Bottom dark vignette for crisp title readability */}
      <rect x="0" y="160" width="200" height="140" fill="#0d1014" fillOpacity="0.72" />
      <line x1="20" y1="176" x2="54" y2="176" stroke={meta.hex} strokeWidth="2.5" strokeLinecap="round" />

      {!compact && (
        <text
          aria-hidden="true"
          x="20"
          y="168"
          fill={meta.hex}
          fontSize="9.5"
          fontWeight="700"
          letterSpacing="1.6"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          {meta.label.toUpperCase()}
          {entry.year ? ` · ${entry.year}` : ''}
        </text>
      )}

      <text
        aria-hidden="true"
        x="20"
        y={compact ? 215 : 202}
        fill="#f8fafc"
        fontSize={compact ? '18' : '16.5'}
        fontWeight="700"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {titleLines.map((line, index) => (
          <tspan key={`${line}-${index}`} x="20" dy={index === 0 ? 0 : compact ? 22 : 21}>
            {line}
          </tspan>
        ))}
      </text>

      {!compact && entry.creator && (
        <text
          aria-hidden="true"
          x="20"
          y="274"
          fill="#9ca3af"
          fontSize="10.5"
          fontWeight="500"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          {entry.creator.length > 26 ? `${entry.creator.slice(0, 25)}…` : entry.creator}
        </text>
      )}
    </svg>
  );
}
