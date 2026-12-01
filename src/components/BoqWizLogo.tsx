import React from 'react';

interface LogoProps {
  size?: number;
  showWordmark?: boolean;
  lightText?: boolean;
}

export const BoqWizLogo: React.FC<LogoProps> = ({
  size = 34,
  showWordmark = true,
  lightText = false,
}) => {
  return (
    <div className="inline-flex items-center gap-2.5 select-none shrink-0">
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Architectural Drafting Square */}
        <rect
          x="3"
          y="3"
          width="34"
          height="34"
          rx="8"
          fill="#0F172A"
          stroke="#2563EB"
          strokeWidth="1.5"
        />
        {/* Feet-Inch Scale Ticks */}
        <path
          d="M9 10H14M9 14H12M9 18H14M9 22H12M9 26H14"
          stroke="#94A3B8"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Geometric Isometric Corner & Calculation Crosshair */}
        <path
          d="M18 12L29 12L29 23"
          stroke="#10B981"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M19 28L28 19M20 19H28V27"
          stroke="#3B82F6"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="19" cy="28" r="2" fill="#10B981" />
      </svg>
      {showWordmark && (
        <span
          className={`font-display text-lg font-extrabold tracking-tight whitespace-nowrap ${
            lightText ? 'text-white' : 'text-[#0F172A] dark:text-white'
          }`}
        >
          BOQ <span className="text-[#2563EB]">WIZ</span>
        </span>
      )}
    </div>
  );
};
