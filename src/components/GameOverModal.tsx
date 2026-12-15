import { Trophy } from './Icons';
import { getDifficulty, getGameMode, getRankForScore, type GameState } from '../types/game';

export interface GameOverModalProps {
  state: GameState;
  isNewBest: boolean;
  bestScore: number;
  onRestart: () => void;
  onReturnMenu: () => void;
  onOpenSettings: () => void;
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  return `${String(m).padStart(2, '0')}:${(sec - m * 60).toFixed(1).padStart(4, '0')}`;
}

export function GameOverModal({
  state,
  isNewBest,
  bestScore,
  onRestart,
  onReturnMenu,
  onOpenSettings,
}: GameOverModalProps) {
  const s = state.stats;
  const rank = getRankForScore(s.score);
  const avgReaction = s.reactionTimesMs.length
    ? Math.round(s.reactionTimesMs.reduce((a, b) => a + b, 0) / s.reactionTimesMs.length)
    : 0;
  const accuracy = s.shotsFired > 0 ? `${Math.round((s.shotsHit / s.shotsFired) * 100)}%` : '--';
  const stats: [string, string][] = [
    ['Time Survived', fmtTime(s.elapsed)],
    ['Dodges', String(s.dodges)],
    ['Pixel-Dodges', String(s.grazes)],
    ['S-Key Jukes', String(s.sJukes)],
    ['Accuracy', accuracy],
    ['Avg Reaction', avgReaction ? `${avgReaction} ms` : '--'],
    ['Peak APM', String(Math.round(s.peakApm))],
    ['Max Combo', `x${s.maxCombo}`],
  ];
  const btn = {
    padding: '12px 18px',
    borderRadius: 10,
    fontSize: 14,
    fontWeight: 600,
    border: '1px solid var(--dt-border-strong)',
    background: 'var(--dt-surface-2)',
    color: 'var(--dt-text)',
  } as const;

  return (
    <div
      className="dt-fade-in"
      style={{
        position: 'absolute',
        inset: 0,
        display: 'grid',
        placeItems: 'center',
        background: 'rgba(3,5,12,.74)',
        zIndex: 30,
      }}
    >
      <div
        data-testid="gameover-modal"
        className="dt-panel dt-pop-in"
        style={{ width: 'min(560px, 92vw)', padding: 28, display: 'flex', flexDirection: 'column', gap: 18 }}
      >
        <div style={{ textAlign: 'center' }}>
          <div className="dt-mono" style={{ fontSize: 11, letterSpacing: '0.22em', color: 'var(--dt-text-dim)' }}>
            RUN COMPLETE · {getGameMode(state.mode).name.toUpperCase()} · {getDifficulty(state.difficulty).name.toUpperCase()}
          </div>
          <div
            style={{
              margin: '14px auto 8px',
              width: 76,
              height: 76,
              display: 'grid',
              placeItems: 'center',
              borderRadius: '50%',
              border: `2px solid ${rank.color}`,
              boxShadow: `0 0 28px ${rank.color}88, inset 0 0 18px ${rank.color}33`,
              color: rank.color,
            }}
          >
            <Trophy size={32} />
          </div>
          <div className="dt-display" data-testid="gameover-rank" style={{ fontSize: 22, fontWeight: 700, color: rank.color }}>
            {rank.name}
          </div>
          <div className="dt-mono" data-testid="gameover-score" style={{ fontSize: 52, fontWeight: 700, lineHeight: 1.1 }}>
            {Math.floor(s.score).toLocaleString()}
          </div>
          {isNewBest ? (
            <span
              data-testid="new-best-badge"
              className="dt-display dt-pop-in"
              style={{
                display: 'inline-block',
                marginTop: 6,
                padding: '3px 14px',
                borderRadius: 999,
                fontSize: 13,
                fontWeight: 700,
                letterSpacing: '0.14em',
                color: '#1a1100',
                background: 'linear-gradient(90deg, #fbbf24, #fde68a)',
                boxShadow: '0 0 20px rgba(251,191,36,.6)',
              }}
            >
              NEW HIGH SCORE
            </span>
          ) : (
            <div className="dt-mono" style={{ fontSize: 12, color: 'var(--dt-text-muted)', marginTop: 4 }}>
              BEST {bestScore.toLocaleString()}
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {stats.map(([k, v]) => (
            <div
              key={k}
              style={{ padding: '10px 8px', borderRadius: 10, background: 'rgba(12,18,34,.8)', border: '1px solid var(--dt-border)', textAlign: 'center' }}
            >
              <div className="dt-mono" style={{ fontSize: 17, fontWeight: 700 }}>
                {v}
              </div>
              <div style={{ fontSize: 10, color: 'var(--dt-text-muted)', marginTop: 2 }}>{k}</div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            data-testid="play-again-btn"
            onClick={onRestart}
            className="dt-display"
            style={{
              ...btn,
              flex: 1.4,
              fontSize: 16,
              fontWeight: 700,
              color: '#03130f',
              background: 'linear-gradient(180deg, #7dfbe5, var(--dt-accent))',
              border: 'none',
              animation: 'dt-pulse-glow 2.2s ease-in-out infinite',
            }}
          >
            Play Again (R)
          </button>
          <button data-testid="gameover-menu-btn" onClick={onReturnMenu} style={{ ...btn, flex: 1 }}>
            Change Loadout / Menu
          </button>
          <button data-testid="gameover-settings-btn" onClick={onOpenSettings} style={btn}>
            Settings
          </button>
        </div>
      </div>
    </div>
  );
}

export default GameOverModal;
