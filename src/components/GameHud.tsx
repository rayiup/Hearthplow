import { useState, useEffect, type RefObject } from 'react';
import {
  UPGRADE_DEFS,
  UPGRADE_ORDER,
  type UpgradeId,
  canAffordUpgrade,
  formatTimer,
  getUpgradeCost,
} from '../game/rules';
import type { HudSnapshot } from '../game/engine';
import { CoinIcon, MuteIcon, PauseIcon, RestartIcon, SnowIcon, UpgradeIcon } from './Icons';

interface GameHudProps {
  hud: HudSnapshot;
  boostBarRef: RefObject<HTMLDivElement | null>;
  comboBarRef: RefObject<HTMLDivElement | null>;
  comboLabelRef: RefObject<HTMLDivElement | null>;
  onBuyUpgrade: (id: UpgradeId) => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onTouchInput: (dx: number, dy: number, boost: boolean) => void;
}

export function GameHud({
  hud,
  boostBarRef,
  comboBarRef,
  comboLabelRef,
  onBuyUpgrade,
  onToggleMute,
  onTogglePause,
  onRestart,
  onTouchInput,
}: GameHudProps) {
  const [dockOpen, setDockOpen] = useState(true);
  const [touchState, setTouchState] = useState({ x: 0, y: 0, boost: false });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.repeat && e.code === 'KeyH') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const pushTouch = (x: number, y: number, boost: boolean) => {
    setTouchState({ x, y, boost });
    onTouchInput(x, y, boost);
  };

  const progressRatio = Math.min(1, hud.clearedPct / Math.max(1, hud.targetPct));
  const timerUrgent = hud.timeRemaining <= 15;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3.5 sm:p-5">
      {/* Top Perimeter Clusters — NO backdrop-filter over WebGL */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Progress & Shift Timer */}
        <div
          className="rounded-lg px-2.5 sm:px-3.5 py-2 sm:py-2.5 min-w-[144px] sm:min-w-[220px] shadow-[0_6px_18px_rgba(24,35,48,0.18)] border border-[#d6cfc2]"
          style={{ backgroundColor: 'rgba(248, 243, 234, 0.95)' }}
        >
          <div className="flex items-baseline justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-1 sm:gap-1.5">
              <SnowIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="text-[19px] sm:text-[25px] leading-none font-bold text-[#1e2938] tabular-nums">
                {hud.clearedPct}%
              </span>
              <span className="text-[10px] sm:text-[11px] font-semibold text-[#5b697c] tabular-nums">
                /{hud.targetPct}%
              </span>
            </div>
            <div
              className={`text-[15px] sm:text-[18px] leading-none font-bold tabular-nums ${
                timerUrgent ? 'text-[#c93e1e]' : 'text-[#283546]'
              }`}
              data-testid="hud-timer"
            >
              {formatTimer(hud.timeRemaining)}
            </div>
          </div>
          <div className="mt-1.5 sm:mt-2 h-1.5 sm:h-2 w-full rounded-full bg-[#d8e0e9] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#e2532c] transition-transform duration-150 origin-left"
              style={{ transform: `scaleX(${progressRatio.toFixed(3)})` }}
            />
          </div>
          <div className="mt-1 sm:mt-1.5 text-[10px] sm:text-[11px] font-medium text-[#556376] truncate">
            Shift {hud.stage} · {hud.stageName}
          </div>
        </div>

        {/* Top-Right: Coins, Score, Combo & Utility Icon Buttons */}
        <div className="flex flex-col items-end gap-1.5 sm:gap-2 min-w-0">
          <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1.5 sm:gap-2">
            <div
              className="rounded-lg px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex items-center gap-2.5 sm:gap-4 shadow-[0_6px_18px_rgba(24,35,48,0.18)] border border-[#d6cfc2]"
              style={{ backgroundColor: 'rgba(248, 243, 234, 0.95)' }}
            >
              <div className="flex items-center gap-1 sm:gap-1.5" data-testid="hud-coins">
                <CoinIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span className="text-[16px] sm:text-[20px] leading-none font-bold text-[#1e2938] tabular-nums">
                  {hud.coins.toLocaleString()}
                </span>
              </div>
              <div className="h-5 sm:h-6 w-px bg-[#d6cfc2]" aria-hidden="true" />
              <div className="text-right leading-none" data-testid="hud-score">
                <div className="text-[9px] sm:text-[10px] font-semibold text-[#647285] uppercase tracking-[0.06em]">
                  Score
                </div>
                <div className="mt-0.5 text-[14px] sm:text-[17px] font-bold text-[#1e2938] tabular-nums">
                  {hud.score.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Compact Square Utility Controls */}
            <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
              <button
                type="button"
                tabIndex={-1}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                title="Mute [M]"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center text-[#1e2938] hover:text-[#d94d26] border border-[#d6cfc2] shadow-[0_4px_12px_rgba(24,35,48,0.14)] cursor-pointer transition-colors"
                style={{ backgroundColor: 'rgba(248, 243, 234, 0.95)' }}
              >
                <MuteIcon muted={hud.muted} />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause game"
                title="Pause [P]"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTogglePause();
                }}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center text-[#1e2938] hover:text-[#d94d26] border border-[#d6cfc2] shadow-[0_4px_12px_rgba(24,35,48,0.14)] cursor-pointer transition-colors"
                style={{ backgroundColor: 'rgba(248, 243, 234, 0.95)' }}
              >
                <PauseIcon />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Restart shift"
                title="Restart [R]"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center text-[#1e2938] hover:text-[#d94d26] border border-[#d6cfc2] shadow-[0_4px_12px_rgba(24,35,48,0.14)] cursor-pointer transition-colors"
                style={{ backgroundColor: 'rgba(248, 243, 234, 0.95)' }}
              >
                <RestartIcon />
              </button>
            </div>
          </div>

          {/* Dynamic Combo Multiplier Callout */}
          <div
            ref={comboLabelRef}
            className={`rounded-lg px-3 py-1.5 border shadow-[0_4px_12px_rgba(24,35,48,0.14)] transition-opacity duration-150 ${
              hud.comboMult > 1 ? 'opacity-100 border-[#e0a241]' : 'opacity-0 border-transparent'
            }`}
            style={{ backgroundColor: 'rgba(34, 46, 62, 0.92)' }}
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[11px] font-semibold text-[#e6c486] uppercase tracking-[0.06em]">
                Combo
              </span>
              <span className="text-[20px] leading-none font-bold text-[#ffd479] tabular-nums">
                {hud.comboMult}x
              </span>
            </div>
            <div className="mt-1 h-1.5 w-28 rounded-full bg-[#43546b] overflow-hidden">
              <div
                ref={comboBarRef}
                className="h-full rounded-full bg-[#f5b942] origin-left"
                style={{ transform: 'scaleX(0)' }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Subtle centered pickup/upgrade toast */}
      {hud.toastText && (
        <div className="self-center -mt-12 rounded-lg px-4 py-1.5 text-[13px] font-semibold text-[#fff7ea] bg-[#243242] shadow-[0_6px_16px_rgba(20,30,42,0.28)]">
          {hud.toastText}
        </div>
      )}

      {/* Bottom Area: Touch Controls (mobile only) + Collapsible Upgrade & Boost Dock */}
      <div className="flex flex-col items-center gap-2">
        {/* Compact Touch D-pad & Boost strictly on small viewports */}
        <div className="flex md:hidden w-full items-end justify-between px-1 mb-1 pointer-events-auto">
          <div className="grid grid-cols-3 gap-1">
            <div />
            <button
              type="button"
              aria-label="Drive up"
              onPointerDown={() => pushTouch(0, 1, touchState.boost)}
              onPointerUp={() => pushTouch(0, 0, touchState.boost)}
              onPointerCancel={() => pushTouch(0, 0, touchState.boost)}
              className="w-11 h-11 rounded-lg bg-[#f8f3ea]/90 border border-[#d6cfc2] text-[#1e2938] font-bold text-base shadow"
            >
              ↑
            </button>
            <div />
            <button
              type="button"
              aria-label="Drive left"
              onPointerDown={() => pushTouch(-1, 0, touchState.boost)}
              onPointerUp={() => pushTouch(0, 0, touchState.boost)}
              onPointerCancel={() => pushTouch(0, 0, touchState.boost)}
              className="w-11 h-11 rounded-lg bg-[#f8f3ea]/90 border border-[#d6cfc2] text-[#1e2938] font-bold text-base shadow"
            >
              ←
            </button>
            <button
              type="button"
              aria-label="Drive down"
              onPointerDown={() => pushTouch(0, -1, touchState.boost)}
              onPointerUp={() => pushTouch(0, 0, touchState.boost)}
              onPointerCancel={() => pushTouch(0, 0, touchState.boost)}
              className="w-11 h-11 rounded-lg bg-[#f8f3ea]/90 border border-[#d6cfc2] text-[#1e2938] font-bold text-base shadow"
            >
              ↓
            </button>
            <button
              type="button"
              aria-label="Drive right"
              onPointerDown={() => pushTouch(1, 0, touchState.boost)}
              onPointerUp={() => pushTouch(0, 0, touchState.boost)}
              onPointerCancel={() => pushTouch(0, 0, touchState.boost)}
              className="w-11 h-11 rounded-lg bg-[#f8f3ea]/90 border border-[#d6cfc2] text-[#1e2938] font-bold text-base shadow"
            >
              →
            </button>
          </div>
          <button
            type="button"
            aria-label="Turbo boost"
            onPointerDown={() => pushTouch(touchState.x, touchState.y, true)}
            onPointerUp={() => pushTouch(touchState.x, touchState.y, false)}
            onPointerCancel={() => pushTouch(touchState.x, touchState.y, false)}
            className="h-14 px-5 rounded-lg bg-[#e2532c] text-[#fff8ee] text-sm font-semibold shadow-lg active:scale-95"
          >
            Boost
          </button>
        </div>

        {/* Collapsible Toggle Tab */}
        <div className="flex items-center gap-3 pointer-events-auto">
          <div
            className="rounded-md px-2.5 py-1 flex items-center gap-2 border border-[#d6cfc2] shadow-[0_3px_10px_rgba(24,35,48,0.12)]"
            style={{ backgroundColor: 'rgba(248, 243, 234, 0.94)' }}
          >
            <span className="text-[10px] font-semibold text-[#556376] uppercase tracking-[0.06em]">
              Boost
            </span>
            <div className="w-20 sm:w-24 h-2 rounded-full bg-[#d8e0e9] overflow-hidden">
              <div
                ref={boostBarRef}
                className="h-full rounded-full bg-[#e69a28] origin-left"
                style={{ transform: 'scaleX(1)' }}
              />
            </div>
          </div>

          <button
            type="button"
            tabIndex={-1}
            aria-expanded={dockOpen}
            onClick={(e) => {
              e.currentTarget.blur();
              setDockOpen((prev) => !prev);
            }}
            className="px-2.5 py-1 rounded-md text-[11px] font-semibold text-[#2a384b] border border-[#d6cfc2] shadow-[0_3px_10px_rgba(24,35,48,0.12)] cursor-pointer hover:text-[#d94d26]"
            style={{ backgroundColor: 'rgba(248, 243, 234, 0.94)' }}
          >
            {dockOpen ? '▾ Hide Upgrades' : '▴ Upgrades [H]'}
          </button>
        </div>

        {/* Bottom Center Unified Upgrade Dock */}
        {dockOpen && (
          <div
            className="pointer-events-auto max-w-[94vw] rounded-xl p-1.5 flex items-center gap-1.5 border border-[#d6cfc2] shadow-[0_10px_26px_rgba(22,32,46,0.2)] overflow-x-auto"
            style={{ backgroundColor: 'rgba(248, 243, 234, 0.95)' }}
          >
            {UPGRADE_ORDER.map((id) => {
              const def = UPGRADE_DEFS[id];
              const lvl = hud.upgrades[id];
              const maxed = lvl >= def.maxLevel;
              const cost = getUpgradeCost(id, lvl);
              const affordable = canAffordUpgrade(hud.coins, id, lvl);
              const flash = hud.lastUpgradeFlash === id;

              return (
                <button
                  key={id}
                  type="button"
                  tabIndex={-1}
                  disabled={!affordable}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onBuyUpgrade(id);
                  }}
                  aria-label={`Upgrade ${def.label} level ${lvl + 1}${maxed ? ' maxed' : ` for ${cost} coins`}`}
                  className={`min-w-[116px] sm:min-w-[146px] px-2.5 py-2 rounded-lg text-left transition-colors duration-150 border ${
                    flash
                      ? 'bg-[#ffe8b8] border-[#d99a36] cursor-pointer'
                      : affordable
                        ? 'bg-[#ffffff] border-[#d98c42] hover:bg-[#fff6e8] cursor-pointer'
                        : 'bg-[#ebe6dc] border-transparent opacity-80 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <UpgradeIcon id={id} className="w-4 h-4 shrink-0" />
                      <span className="text-[12px] font-semibold text-[#1e2938] truncate">
                        {def.label}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-[#617082] shrink-0">[{def.key}]</span>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-0.5" aria-hidden="true">
                      {Array.from({ length: def.maxLevel }).map((_, i) => (
                        <span
                          key={i}
                          className={`w-2.5 h-1.5 rounded-[2px] ${
                            i < lvl ? 'bg-[#e2532c]' : 'bg-[#d0d8e2]'
                          }`}
                        />
                      ))}
                    </div>
                    <span
                      className={`text-[11px] font-bold tabular-nums whitespace-nowrap ${
                        maxed ? 'text-[#4f7c61]' : affordable ? 'text-[#c94722]' : 'text-[#6c7a8c]'
                      }`}
                    >
                      {maxed ? 'Max' : `${cost}c`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
