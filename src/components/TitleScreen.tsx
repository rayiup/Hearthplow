import { HearthplowLogo } from './Icons';

interface TitleScreenProps {
  bestScore: number;
  stage: number;
  onStart: () => void;
}

export function TitleScreen({ bestScore, stage, onStart }: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-7 sm:p-11">
      {/* Upper-left calm negative space lockup over the sunlit alpine sky/snow */}
      <div className="max-w-md pointer-events-auto">
        <HearthplowLogo />
        <p
          className="mt-3 text-[15px] leading-relaxed font-semibold text-[#1c2836] max-w-[34ch]"
          style={{ textShadow: '0 1px 10px rgba(242, 247, 252, 0.88)' }}
        >
          Clear the cobblestone lanes, chain snow-drift combos, and tune your alpine plow.
        </p>

        <div className="mt-6 flex items-center gap-4">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-7 py-3 rounded-lg bg-[#d94d26] hover:bg-[#c4411d] active:scale-[0.98] text-[#fff8ee] text-[15px] font-semibold tracking-wide shadow-[0_6px_18px_rgba(180,58,24,0.34)] transition-transform transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e2938] cursor-pointer whitespace-nowrap"
          >
            Play
          </button>
          {bestScore > 0 && (
            <div className="text-[13px] font-medium text-[#35465c] tabular-nums">
              <span>Shift {stage}</span>
              <span aria-hidden="true" className="mx-1.5 opacity-50">·</span>
              <span>Best {bestScore.toLocaleString()}</span>
            </div>
          )}
        </div>
      </div>

      {/* Single flat borderless control hint in bottom safe margin */}
      <div className="text-[13px] font-medium text-[#253345] tracking-[0.01em] hud-text-shadow">
        WASD / Arrows Drive <span aria-hidden="true" className="mx-1.5 opacity-50">·</span> Space Boost{' '}
        <span aria-hidden="true" className="mx-1.5 opacity-50">·</span> 1–4 Upgrade{' '}
        <span aria-hidden="true" className="mx-1.5 opacity-50">·</span> Esc Pause
      </div>
    </div>
  );
}
