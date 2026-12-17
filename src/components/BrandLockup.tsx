interface BrandLockupProps {
  compact?: boolean;
}

export function BrandLockup({ compact = false }: BrandLockupProps) {
  return (
    <div className="inline-flex items-center gap-3.5 select-none">
      <svg
        width={compact ? 34 : 44}
        height={compact ? 34 : 44}
        viewBox="0 0 44 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Perforated postage frame */}
        <rect
          x="3"
          y="3"
          width="38"
          height="38"
          rx="4"
          stroke="#F2F1EC"
          strokeWidth="1.5"
          strokeDasharray="3 2.5"
          strokeOpacity="0.7"
        />
        <rect
          x="7.5"
          y="7.5"
          width="29"
          height="29"
          rx="2"
          fill="#1B1F23"
          stroke="#D94A38"
          strokeWidth="1.5"
        />
        {/* Horizon & compass star */}
        <path
          d="M11.5 27.5C15.5 23.8 19.5 22.8 22 22.8C24.5 22.8 28.5 23.8 32.5 27.5"
          stroke="#F2F1EC"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M22 12L23.9 18.1L30 20L23.9 21.9L22 28L20.1 21.9L14 20L20.1 18.1L22 12Z"
          fill="#D94A38"
        />
        <circle cx="22" cy="20" r="1.6" fill="#F2F1EC" />
      </svg>

      <div className="flex flex-col">
        <svg
          width={compact ? 142 : 196}
          height={compact ? 26 : 36}
          viewBox="0 0 196 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Driftpost"
        >
          <text
            x="0"
            y="28"
            fill="#F6F4EE"
            fontFamily="Fraunces, Georgia, serif"
            fontSize="31"
            fontWeight="600"
            letterSpacing="0.06em"
          >
            DRIFTPOST
          </text>
        </svg>
        {!compact && (
          <span className="text-[11px] font-medium tracking-[0.22em] text-[#C8C6BE] uppercase mt-0.5">
            Playable World Postcard Studio
          </span>
        )}
      </div>
    </div>
  );
}
