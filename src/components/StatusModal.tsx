import {
  UPGRADE_DEFS,
  UPGRADE_ORDER,
  type GamePhase,
  type RunSnapshot,
  type UpgradeId,
  type UpgradeState,
  canAffordUpgrade,
  formatTimer,
  getUpgradeCost,
} from '../game/rules';
import { CoinIcon, UpgradeIcon } from './Icons';

interface StatusModalProps {
  phase: GamePhase;
  snapshot: RunSnapshot | null;
  coins: number;
  upgrades: UpgradeState;
  onResume: () => void;
  onRestart: () => void;
  onNextStage: () => void;
  onTitle: () => void;
  onBuyUpgrade: (id: UpgradeId) => void;
}

export function StatusModal({
  phase,
  snapshot,
  coins,
  upgrades,
  onResume,
  onRestart,
  onNextStage,
  onTitle,
  onBuyUpgrade,
}: StatusModalProps) {
  if (phase !== 'paused' && phase !== 'victory' && phase !== 'timeout') return null;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(24, 34, 48, 0.56)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-[440px] rounded-2xl p-6 sm:p-7 border border-[#d6cfc2] shadow-[0_24px_60px_rgba(14,22,34,0.38)]"
        style={{ backgroundColor: '#f8f3ea' }}
      >
        {phase === 'paused' && (
          <>
            <h2 className="font-display text-[30px] leading-tight font-bold text-[#1e2938]">
              Paused
            </h2>
            <p className="mt-1 text-[14px] text-[#566477]">
              Catch your breath by the lodge fire.
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="w-full py-3 rounded-lg bg-[#d94d26] hover:bg-[#c4411d] text-[#fff8ee] text-[15px] font-semibold cursor-pointer transition-colors"
              >
                Resume
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onRestart}
                  className="py-2.5 rounded-lg bg-[#e6dfd2] hover:bg-[#dcd3c4] text-[#1e2938] text-[14px] font-semibold cursor-pointer transition-colors"
                >
                  Restart
                </button>
                <button
                  type="button"
                  onClick={onTitle}
                  className="py-2.5 rounded-lg bg-[#e6dfd2] hover:bg-[#dcd3c4] text-[#1e2938] text-[14px] font-semibold cursor-pointer transition-colors"
                >
                  Title
                </button>
              </div>
            </div>
          </>
        )}

        {(phase === 'victory' || phase === 'timeout') && snapshot && (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-[30px] leading-tight font-bold text-[#1e2938]">
                  {phase === 'victory' ? 'Roads Clear' : 'Shift Complete'}
                </h2>
                <p className="mt-1 text-[14px] text-[#566477]">
                  Shift {snapshot.stage} · {snapshot.stageName}
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-[16px] font-bold text-[#1e2938] tabular-nums pt-1">
                <CoinIcon className="w-5 h-5" />
                <span>{coins.toLocaleString()}</span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              <div className="rounded-lg bg-[#ece6da] p-3 text-center">
                <div className="text-[11px] font-semibold text-[#5b697c]">Score</div>
                <div className="mt-0.5 text-[19px] font-bold text-[#1e2938] tabular-nums">
                  {snapshot.score.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg bg-[#ece6da] p-3 text-center">
                <div className="text-[11px] font-semibold text-[#5b697c]">
                  {phase === 'victory' ? 'Time Left' : 'Cleared'}
                </div>
                <div className="mt-0.5 text-[19px] font-bold text-[#1e2938] tabular-nums">
                  {phase === 'victory'
                    ? formatTimer(snapshot.timeRemaining)
                    : `${snapshot.clearedPct}%`}
                </div>
              </div>
              <div className="rounded-lg bg-[#ece6da] p-3 text-center">
                <div className="text-[11px] font-semibold text-[#5b697c]">Best Combo</div>
                <div className="mt-0.5 text-[19px] font-bold text-[#c94722] tabular-nums">
                  {snapshot.maxCombo}x
                </div>
              </div>
            </div>

            {/* Between-shift quick garage upgrades */}
            <div className="mt-4 pt-4 border-t border-[#ded7c9]">
              <div className="text-[12px] font-semibold text-[#4e5d70] mb-2">
                Garage Upgrades · Best {snapshot.bestScore.toLocaleString()}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {UPGRADE_ORDER.map((id) => {
                  const def = UPGRADE_DEFS[id];
                  const lvl = upgrades[id];
                  const maxed = lvl >= def.maxLevel;
                  const cost = getUpgradeCost(id, lvl);
                  const affordable = canAffordUpgrade(coins, id, lvl);
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={!affordable}
                      onClick={() => onBuyUpgrade(id)}
                      className={`p-2.5 rounded-lg border text-left transition-colors ${
                        affordable
                          ? 'bg-white border-[#d98c42] hover:bg-[#fff6e8] cursor-pointer'
                          : 'bg-[#e9e3d8] border-transparent opacity-75 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <UpgradeIcon id={id} className="w-4 h-4 shrink-0" />
                          <span className="text-[12px] font-semibold text-[#1e2938] truncate">
                            {def.label}
                          </span>
                        </div>
                        <span className="text-[11px] font-bold tabular-nums text-[#c94722] shrink-0">
                          {maxed ? 'Max' : `${cost}c`}
                        </span>
                      </div>
                      <div className="mt-1 text-[10px] font-medium text-[#606f82]">
                        Lv.{lvl}/{def.maxLevel} · {def.effectLabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={phase === 'victory' ? onNextStage : onRestart}
                className="flex-1 py-3 rounded-lg bg-[#d94d26] hover:bg-[#c4411d] text-[#fff8ee] text-[15px] font-semibold cursor-pointer transition-colors"
              >
                {phase === 'victory' ? 'Next Storm' : 'Try Again'}
              </button>
              <button
                type="button"
                onClick={onTitle}
                className="px-4 py-3 rounded-lg bg-[#e6dfd2] hover:bg-[#dcd3c4] text-[#1e2938] text-[14px] font-semibold cursor-pointer transition-colors"
              >
                Title
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
