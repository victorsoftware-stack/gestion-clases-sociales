export function CartographicBackground() {
  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Subtle Atlas Grid */}
      <svg
        className="h-full w-full opacity-[0.045] dark:opacity-[0.06]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="atlas-grid"
            width="64"
            height="64"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 64 0 L 0 0 0 64"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.75"
            />
            <circle cx="32" cy="32" r="1" fill="currentColor" opacity="0.5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#atlas-grid)" />
      </svg>

      {/* Topographic Contour Curves (Top Right) */}
      <svg
        viewBox="0 0 500 500"
        className="absolute -top-24 -right-24 h-[480px] w-[480px] text-amber-800/10 dark:text-amber-400/10"
        fill="none"
      >
        <path
          d="M80,250 C100,130 220,70 330,100 C430,128 470,240 420,330 C370,420 230,450 140,390 C70,340 65,330 80,250 Z"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M120,250 C135,160 225,115 310,138 C388,160 415,245 378,312 C340,380 232,402 162,356 C108,320 108,310 120,250 Z"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M165,250 C175,190 235,160 292,175 C345,190 365,248 338,295 C312,340 240,355 190,322 C152,298 156,290 165,250 Z"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>

      {/* Minimalist Compass Rose Silhouette (Bottom Left) */}
      <svg
        viewBox="0 0 200 200"
        className="absolute -bottom-16 -left-16 h-80 w-80 text-blue-900/[0.06] dark:text-blue-400/[0.07]"
        fill="none"
      >
        <circle cx="100" cy="100" r="82" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
        <circle cx="100" cy="100" r="56" stroke="currentColor" strokeWidth="1" />
        <path d="M100 10 L114 86 L190 100 L114 114 L100 190 L86 114 L10 100 L86 86 Z" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </div>
  );
}
