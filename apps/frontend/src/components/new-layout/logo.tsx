'use client';

// Social Hub (JAM PJ) brand mark
export const Logo = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="60"
      height="60"
      viewBox="0 0 60 60"
      fill="none"
      className="mt-[8px] min-w-[60px] min-h-[60px]"
    >
      <defs>
        <linearGradient id="sh-logo-grad" x1="0" y1="0" x2="60" y2="60">
          <stop offset="0" stopColor="#7C3AED" />
          <stop offset="1" stopColor="#DB2777" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="52" height="52" rx="14" fill="url(#sh-logo-grad)" />
      <circle cx="30" cy="30" r="6" fill="white" />
      <circle cx="17" cy="19" r="4" fill="white" />
      <circle cx="43" cy="19" r="4" fill="white" />
      <circle cx="17" cy="41" r="4" fill="white" />
      <circle cx="43" cy="41" r="4" fill="white" />
      <path
        d="M20 21.5L26 27M40 21.5L34 27M20 38.5L26 33M40 38.5L34 33"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
};
