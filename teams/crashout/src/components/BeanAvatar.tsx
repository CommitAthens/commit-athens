import type { PersonalityId } from '../types/todo.ts'

interface BeanAvatarProps {
  personality: PersonalityId
  /** 0 = calm, 1 = warning/sweating, 2 = full panic */
  panicLevel?: 0 | 1 | 2
  isSpeaking?: boolean
  crashedOut?: boolean
  className?: string
}

const BEAN_COLORS: Record<PersonalityId, { body: string; cheek: string; bg: string }> = {
  happy: { body: '#FFD93D', cheek: '#FF9E9E', bg: '#FFF7D6' },
  sad: { body: '#7EC8E3', cheek: '#B4E4FF', bg: '#E6F5FF' },
  supportive: { body: '#6EE7B7', cheek: '#FDA4AF', bg: '#E6FFF4' },
  passive_aggressive: { body: '#FF85A1', cheek: '#FFB3C6', bg: '#FFE8EE' },
  angry: { body: '#FF5C5C', cheek: '#FF8E8E', bg: '#FFE5E5' },
  micromanager: { body: '#9FA8DA', cheek: '#F48FB1', bg: '#EEF0FF' },
}

export function BeanAvatar({
  personality,
  panicLevel = 0,
  isSpeaking = false,
  crashedOut = false,
  className = 'w-full h-full',
}: BeanAvatarProps) {
  const palette = BEAN_COLORS[personality]

  const motionClass = crashedOut
    ? ''
    : panicLevel === 2
      ? 'animate-shake-hard'
      : panicLevel === 1 || isSpeaking
        ? 'animate-wiggle-mild'
        : 'animate-bean-bounce'

  return (
    <svg
      viewBox="0 0 280 240"
      className={className}
      role="img"
      aria-label={`Cute bean character (${personality})`}
    >
      {/* Pastel backdrop */}
      <rect
        width="280"
        height="240"
        rx="24"
        fill={crashedOut ? '#FFE2E0' : panicLevel === 2 ? '#FFD9E2' : palette.bg}
      />

      {/* Soft ground shadow */}
      <ellipse cx="140" cy="212" rx="64" ry="12" fill="rgba(35, 49, 66, 0.12)" />

      {/* Panic speed/alarm lines */}
      {!crashedOut && panicLevel >= 1 && (
        <g stroke="#C42B56" strokeWidth="4" strokeLinecap="round">
          <line x1="36" y1="54" x2="54" y2="66" />
          <line x1="28" y1="88" x2="48" y2="90" />
          <line x1="244" y1="54" x2="226" y2="66" />
          <line x1="252" y1="88" x2="232" y2="90" />
        </g>
      )}

      {/* Bean body group */}
      <g className={motionClass} style={{ transformOrigin: '140px 150px' }}>
        {/* Little stubby legs */}
        <path
          d="M116 190 L112 208 M164 190 L168 208"
          stroke="#233142"
          strokeWidth="8"
          strokeLinecap="round"
        />

        {/* Little stubby arms */}
        {crashedOut ? (
          <path
            d="M84 148 Q64 166 72 178 M196 148 Q216 166 208 178"
            stroke="#233142"
            strokeWidth="8"
            strokeLinecap="round"
            fill="none"
          />
        ) : panicLevel === 2 || personality === 'angry' ? (
          <path
            d="M84 138 Q62 110 70 94 M196 138 Q218 110 212 94"
            stroke="#233142"
            strokeWidth="8"
            strokeLinecap="round"
            fill="none"
          />
        ) : (
          <path
            d="M84 146 Q68 156 76 168 M196 146 Q214 140 218 124"
            stroke="#233142"
            strokeWidth="8"
            strokeLinecap="round"
            fill="none"
          />
        )}

        {/* Lineless rounded Bean body */}
        <rect
          x="84"
          y="58"
          width="112"
          height="140"
          rx="56"
          fill={palette.body}
        />

        {/* Soft highlight on top-left */}
        <ellipse
          cx="112"
          cy="86"
          rx="14"
          ry="8"
          transform="rotate(-28 112 86)"
          fill="rgba(255,255,255,0.45)"
        />

        {/* Micromanager tiny tie */}
        {personality === 'micromanager' && (
          <g>
            <polygon points="140,152 133,162 140,186 147,162" fill="#C42B56" />
            <polygon points="134,150 146,150 140,158" fill="#8E1C3C" />
          </g>
        )}

        {/* Cheeks */}
        <ellipse cx="106" cy="134" rx="10" ry="6" fill={palette.cheek} opacity="0.7" />
        <ellipse cx="174" cy="134" rx="10" ry="6" fill={palette.cheek} opacity="0.7" />

        {/* Eyes */}
        {crashedOut ? (
          <g stroke="#233142" strokeWidth="5" strokeLinecap="round">
            <line x1="112" y1="110" x2="126" y2="124" />
            <line x1="126" y1="110" x2="112" y2="124" />
            <line x1="154" y1="110" x2="168" y2="124" />
            <line x1="168" y1="110" x2="154" y2="124" />
          </g>
        ) : panicLevel === 2 ? (
          <g>
            <circle cx="119" cy="116" r="11" fill="#FFFFFF" />
            <circle cx="161" cy="116" r="11" fill="#FFFFFF" />
            <circle cx="119" cy="116" r="4" fill="#233142" />
            <circle cx="161" cy="116" r="4" fill="#233142" />
          </g>
        ) : personality === 'happy' ? (
          <g stroke="#233142" strokeWidth="5" strokeLinecap="round" fill="none">
            <path d="M111 118 Q119 106 127 118" />
            <path d="M153 118 Q161 106 169 118" />
          </g>
        ) : personality === 'passive_aggressive' ? (
          <g>
            <circle cx="119" cy="117" r="7" fill="#FFFFFF" />
            <circle cx="161" cy="117" r="7" fill="#FFFFFF" />
            <circle cx="122" cy="117" r="3.5" fill="#233142" />
            <circle cx="164" cy="117" r="3.5" fill="#233142" />
            {/* Half-lidded side-eye */}
            <rect x="110" y="109" width="18" height="6" fill={palette.body} />
            <rect x="152" y="109" width="18" height="6" fill={palette.body} />
            <line x1="110" y1="114" x2="128" y2="114" stroke="#233142" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="152" y1="114" x2="170" y2="114" stroke="#233142" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        ) : (
          <g>
            <circle cx="119" cy="117" r="6.5" fill="#233142" />
            <circle cx="161" cy="117" r="6.5" fill="#233142" />
            <circle cx="117" cy="115" r="2" fill="#FFFFFF" />
            <circle cx="159" cy="115" r="2" fill="#FFFFFF" />
          </g>
        )}

        {/* Eyebrows for angry / micromanager / sad */}
        {!crashedOut && (personality === 'angry' || personality === 'micromanager') && (
          <g stroke="#233142" strokeWidth="5" strokeLinecap="round">
            <line x1="109" y1="103" x2="129" y2="109" />
            <line x1="171" y1="103" x2="151" y2="109" />
          </g>
        )}
        {!crashedOut && personality === 'sad' && (
          <g stroke="#233142" strokeWidth="4" strokeLinecap="round">
            <line x1="109" y1="108" x2="127" y2="103" />
            <line x1="171" y1="108" x2="153" y2="103" />
          </g>
        )}

        {/* Mouth */}
        {crashedOut ? (
          <g>
            <path
              d="M126 146 Q140 138 154 146"
              stroke="#233142"
              strokeWidth="4.5"
              strokeLinecap="round"
              fill="none"
            />
            <path d="M142 144 Q152 158 140 162 Q132 158 138 144 Z" fill="#FF6B8B" />
          </g>
        ) : panicLevel === 2 || isSpeaking ? (
          <ellipse cx="140" cy="144" rx="13" ry="11" fill="#233142" />
        ) : personality === 'sad' ? (
          <path
            d="M128 146 Q140 136 152 146"
            stroke="#233142"
            strokeWidth="4.5"
            strokeLinecap="round"
            fill="none"
          />
        ) : personality === 'angry' ? (
          <path
            d="M126 146 Q140 136 154 146 Z"
            fill="#233142"
          />
        ) : personality === 'passive_aggressive' ? (
          <path
            d="M128 142 Q140 144 152 138"
            stroke="#233142"
            strokeWidth="4.5"
            strokeLinecap="round"
            fill="none"
          />
        ) : (
          <path
            d="M126 138 Q140 152 154 138"
            stroke="#233142"
            strokeWidth="4.5"
            strokeLinecap="round"
            fill="none"
          />
        )}

        {/* Sweat drop when warning or panic */}
        {!crashedOut && panicLevel >= 1 && (
          <path
            d="M180 86 Q188 98 180 104 Q172 98 180 86 Z"
            fill="#7CD6FF"
          />
        )}

        {/* Cute Pastel Megaphone for angry / micromanager / speaking */}
        {!crashedOut && (personality === 'angry' || personality === 'micromanager' || isSpeaking) && (
          <g transform="translate(198, 92) rotate(-14)">
            <polygon points="0,16 32,0 32,36 0,20" fill="#FFE45E" />
            <ellipse cx="32" cy="18" rx="5" ry="18" fill="#FF6B8B" />
            <rect x="-6" y="14" width="10" height="10" rx="4" fill="#233142" />
            <rect x="6" y="22" width="6" height="16" rx="3" fill="#233142" />
          </g>
        )}

        {/* Spinning stars on crashout */}
        {crashedOut && (
          <g fill="#FFE45E" stroke="#C42B56" strokeWidth="2">
            <text x="88" y="48" fontSize="22">✦</text>
            <text x="132" y="38" fontSize="26">★</text>
            <text x="174" y="50" fontSize="22">✦</text>
          </g>
        )}
      </g>
    </svg>
  )
}
