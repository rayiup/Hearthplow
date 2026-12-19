import type { UpgradeId } from '../game/rules';

export function HearthplowLogo() {
  return (
    <div className="title-lockup-shadow flex items-center gap-3.5">
      <svg
        width="58"
        height="58"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Warm alpine timber shield silhouette */}
        <path
          d="M32 4L56 14V34C56 47.5 45.2 56.8 32 60C18.8 56.8 8 47.5 8 34V14L32 4Z"
          fill="#263344"
          stroke="#f3e9d8"
          strokeWidth="3"
        />
        <path
          d="M32 9L51 17V33.5C51 44.3 42.3 51.9 32 54.6C21.7 51.9 13 44.3 13 33.5V17L32 9Z"
          fill="#35475e"
        />
        {/* Snowy mountain ridge */}
        <path d="M16 36L27 21L35 31L41 24L49 36H16Z" fill="#dce8f5" />
        <path d="M27 21L31.4 27L28.5 28.4L26.2 26.6L23.5 28.2L27 21Z" fill="#ffffff" />
        {/* Stylized vermilion plow blade sweep */}
        <path
          d="M15 41C23 44.5 39 44.5 49 39.5L47 45.5C37 49.5 24 49.5 17 46L15 41Z"
          fill="#e2532c"
          stroke="#f8efe2"
          strokeWidth="1.5"
        />
        {/* Brass sun glint above peak */}
        <circle cx="41" cy="17.5" r="4" fill="#f4be5e" />
      </svg>
      <div className="leading-none">
        <h1 className="font-display text-[clamp(2.4rem,4.6vw,3.65rem)] font-bold tracking-tight text-[#1e2938]">
          Hearthplow
        </h1>
      </div>
    </div>
  );
}

export function CoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#d99a36" stroke="#2c333c" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="6.8" fill="#f3c55f" />
      <path d="M12 7.5L13.6 10.6L16.5 12L13.6 13.4L12 16.5L10.4 13.4L7.5 12L10.4 10.6L12 7.5Z" fill="#fff3d1" />
    </svg>
  );
}

export function SnowIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M12 3V21M4.2 7.5L19.8 16.5M19.8 7.5L4.2 16.5"
        stroke="#4f8ec4"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="2.8" fill="#e9f4fc" stroke="#315c82" strokeWidth="1.5" />
    </svg>
  );
}

export function UpgradeIcon({ id, className = 'w-5 h-5' }: { id: UpgradeId; className?: string }) {
  if (id === 'blade') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path
          d="M3 16.5C7 10 15.5 8 21 9.5L19.5 17.5C13.5 16 8 16.5 4.5 19.5L3 16.5Z"
          fill="#d4ad59"
          stroke="#26313d"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M6.5 13L17.5 11.2" stroke="#fff3cf" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'engine') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <rect x="4" y="8" width="16" height="10" rx="2" fill="#e2532c" stroke="#26313d" strokeWidth="1.8" />
        <path d="M8 8V5H16V8" stroke="#26313d" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="9.5" cy="13" r="2" fill="#f6c762" />
        <path d="M14 11.5H17M14 14.5H17" stroke="#f8efe2" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'boost') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path
          d="M13 2.8L5.5 13.2H11.5L10.8 21.2L18.5 10.8H12.5L13 2.8Z"
          fill="#f2b84b"
          stroke="#26313d"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.2" fill="#ffe1a3" stroke="#26313d" strokeWidth="1.8" />
      <circle cx="9" cy="10" r="1.4" fill="#d97b29" />
      <circle cx="14.8" cy="9.5" r="1.3" fill="#d97b29" />
      <circle cx="12.2" cy="14.4" r="1.5" fill="#d97b29" />
    </svg>
  );
}

export function MuteIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
      <path d="M4 9.5H8L13 5V19L8 14.5H4V9.5Z" fill="currentColor" />
      {muted ? (
        <path d="M16.5 9.5L21 14.5M21 9.5L16.5 14.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      ) : (
        <path
          d="M16.2 8.8C17.4 10.2 17.4 13.8 16.2 15.2M18.9 6.5C21 9.2 21 14.8 18.9 17.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
      <rect x="6" y="5" width="4.5" height="14" rx="1" fill="currentColor" />
      <rect x="13.5" y="5" width="4.5" height="14" rx="1" fill="currentColor" />
    </svg>
  );
}

export function RestartIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
      <path
        d="M19 12A7 7 0 1 1 16.6 6.7M19 4V8.5H14.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
