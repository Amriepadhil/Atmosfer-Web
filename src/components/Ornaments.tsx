import { memo } from 'react';

export const BackgroundOrnaments = memo(function BackgroundOrnaments() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{ contain: 'strict' }}
    >
      <div className="atmosfer-mesh-layer absolute inset-0" />

      <svg
        className="absolute right-[8%] top-[18%] hidden h-28 w-28 opacity-16 lg:block"
        viewBox="0 0 120 120"
        fill="none"
      >
        <defs>
          <linearGradient id="atmStarSmall" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0CC47E" />
            <stop offset="100%" stopColor="#1D8FC4" />
          </linearGradient>
        </defs>
        <path
          d="M60 8 L70 46 L106 34 L82 60 L106 86 L70 74 L60 112 L50 74 L14 86 L38 60 L14 34 L50 46 Z"
          fill="url(#atmStarSmall)"
        />
      </svg>

      <svg
        className="absolute bottom-[14%] left-[6%] hidden h-24 w-24 opacity-16 lg:block"
        viewBox="0 0 120 120"
        fill="none"
      >
        <defs>
          <linearGradient id="atmFlowerSmall" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8A7CE0" />
            <stop offset="100%" stopColor="#B7D5F6" />
          </linearGradient>
        </defs>
        <ellipse cx="60" cy="30" rx="18" ry="26" fill="url(#atmFlowerSmall)" />
        <ellipse cx="60" cy="90" rx="18" ry="26" fill="url(#atmFlowerSmall)" />
        <ellipse cx="30" cy="60" rx="26" ry="18" fill="url(#atmFlowerSmall)" />
        <ellipse cx="90" cy="60" rx="26" ry="18" fill="url(#atmFlowerSmall)" />
      </svg>
    </div>
  );
});
