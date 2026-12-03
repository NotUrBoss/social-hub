import React from 'react';

// Social Hub (JAM PJ) wordmark
export const LogoTextComponent = () => {
  return (
    <svg
      width="150"
      height="33"
      viewBox="0 0 150 33"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="sh-text-grad" x1="0" y1="0" x2="28" y2="28">
          <stop offset="0" stopColor="#7C3AED" />
          <stop offset="1" stopColor="#DB2777" />
        </linearGradient>
      </defs>
      <rect x="2" y="3" width="27" height="27" rx="7" fill="url(#sh-text-grad)" />
      <circle cx="15.5" cy="16.5" r="3" fill="white" />
      <circle cx="9" cy="10" r="2" fill="white" />
      <circle cx="22" cy="10" r="2" fill="white" />
      <circle cx="9" cy="23" r="2" fill="white" />
      <circle cx="22" cy="23" r="2" fill="white" />
      <text
        x="37"
        y="23"
        fill="currentColor"
        fontFamily="Inter, Helvetica, Arial, sans-serif"
        fontSize="19"
        fontWeight="700"
      >
        Social Hub
      </text>
    </svg>
  );
};
