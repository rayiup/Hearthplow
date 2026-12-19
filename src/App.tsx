import { useEffect, useRef, useState } from 'react';
import { HearthplowEngine, type HudSnapshot } from './game/engine';
import { createInitialUpgrades, getStageName, getTargetClearPct } from './game/rules';
import { TitleScreen } from './components/TitleScreen';
import { GameHud } from './components/GameHud';
import { StatusModal } from './components/StatusModal';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  stage: 1,
  stageName: getStageName(1),
  clearedPct: 0,
  targetPct: getTargetClearPct(1),
  timeRemaining: 96,
  coins: 0,
  score: 0,
  bestScore: 0,
  comboMult: 1,
  comboStreak: 0,
  upgrades: createInitialUpgrades(),
  muted: false,
  boosting: false,
  driftsCleared: 0,
  lastUpgradeFlash: null,
  toastText: null,
  runSnapshot: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HearthplowEngine | null>(null);
  const boostBarRef = useRef<HTMLDivElement | null>(null);
  const comboBarRef = useRef<HTMLDivElement | null>(null);
  const comboLabelRef = useRef<HTMLDivElement | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new HearthplowEngine(mount, {
      onHudUpdate: (snap) => setHud(snap),
      boostBarRef,
      comboBarRef,
      comboLabelRef,
    });
    engineRef.current = engine;

    const canvas = mount.querySelector('canvas');
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    canvas?.addEventListener('webglcontextlost', onLost);
    canvas?.addEventListener('webglcontextrestored', onRestored);

    return () => {
      canvas?.removeEventListener('webglcontextlost', onLost);
      canvas?.removeEventListener('webglcontextrestored', onRestored);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#cfdbe8]">
      {/* Isolated WebGL mount container so React state updates never touch the canvas */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {contextLost && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#cfdbe8] text-[#1e2938] p-6 text-center">
          <div>
            <h2 className="font-display text-2xl font-bold">Graphics context interrupted</h2>
            <p className="mt-2 text-sm text-[#4e5d70]">Restoring the winter village view…</p>
          </div>
        </div>
      )}

      {hud.phase === 'title' && (
        <TitleScreen
          bestScore={hud.bestScore}
          stage={hud.stage}
          onStart={() => engineRef.current?.startGame()}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <GameHud
          hud={hud}
          boostBarRef={boostBarRef}
          comboBarRef={comboBarRef}
          comboLabelRef={comboLabelRef}
          onBuyUpgrade={(id) => engineRef.current?.buyUpgrade(id)}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onTogglePause={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.restartStage()}
          onTouchInput={(dx, dy, boost) => engineRef.current?.setTouchInput(dx, dy, boost)}
        />
      )}

      <StatusModal
        phase={hud.phase}
        snapshot={hud.runSnapshot}
        coins={hud.coins}
        upgrades={hud.upgrades}
        onResume={() => engineRef.current?.togglePause()}
        onRestart={() => engineRef.current?.restartStage()}
        onNextStage={() => engineRef.current?.nextStage()}
        onTitle={() => engineRef.current?.returnToTitle()}
        onBuyUpgrade={(id) => engineRef.current?.buyUpgrade(id)}
      />
    </main>
  );
}
