import React from 'react';

interface LogoLoaderProps {
  fullScreen?: boolean;
}

export const LogoLoader: React.FC<LogoLoaderProps> = ({ fullScreen = false }) => (
  <div
    className={
      fullScreen
        ? 'h-screen w-screen flex flex-col items-center justify-center bg-[var(--background)] text-[var(--foreground)] select-none'
        : 'min-h-[50vh] w-full flex flex-col items-center justify-center bg-[var(--background)] text-[var(--foreground)] select-none'
    }
  >
    <div className="flex flex-col items-center gap-3 animate-in fade-in duration-300">
      <div className="w-16 h-16 flex items-center justify-center drop-shadow-md animate-pulse">
        <img
          src="/deskfloow-logo.png"
          alt="DeskFloow Logo"
          className="w-full h-full object-contain select-none"
        />
      </div>
      <span className="font-extrabold text-base tracking-tight text-[var(--foreground)]">
        Desk<span className="text-[var(--primary)] font-black">Floow</span>
      </span>
      <div className="w-24 h-1.5 bg-[var(--muted)] rounded-full overflow-hidden mt-1">
        <div className="w-1/2 h-full bg-[var(--primary)] rounded-full animate-[pulse_1s_ease-in-out_infinite]" />
      </div>
    </div>
  </div>
);
