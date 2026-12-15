import type { CSSProperties, ReactNode } from 'react';
import { Heart, Pause, Play, RotateCcw, Settings, Shield } from './Icons';
import {
  getDifficulty,
  getGameMode,
  getRankForScore,
  type GameState,
  type MouseSettings,
} from '../types/game';
import { formatKeybind } from '../input/controller';

export interface HudProps {
  state: GameState;
  settings: MouseSettings;
  isPointerLocked: boolean;
  onOpenSettings: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onReturnMenu: () => void;
}

const glass: CSSProperties = {
  background: 'rgba(6,9,19,.72)',
  border: '1px solid var(--dt-border)',
  borderRadius: 12,
  backdropFilter: 'blur(10px)',
  WebkitBackdropFilter: 'blur(10px)',
};

function formatTime(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const rem = s - m * 60;
  return `${String(m).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

function IconBtn({
  onClick,
  label,
  testId,
  children,
}: {
  onClick: () => void;
  label: string;
  testId?: string;
  children: ReactNode;
}) {
  return (
    <button
      data-testid={testId}
      aria-label={label}
      title={label}
      onClick={onClick}
      className="pointer-events-auto"
      style={{
        pointerEvents: 'auto',
        ...glass,
        width: 36,
        height: 36,
        display: 'grid',
        placeItems: 'center',
        color: 'var(--dt-text)',
      }}
    >
      {children}
    </button>
  );
}

interface AbilitySlotProps {
  label: string;
  name: string;
  cd: number;
  maxCd: number;
  color: string;
}

function AbilitySlot({ label, name, cd, maxCd, color }: AbilitySlotProps) {
  const onCd = cd > 0.001;
  const frac = maxCd > 0 ? Math.min(1, cd / maxCd) : 0;
  return (
    <div
      data-testid={`ability-${name.toLowerCase()}`}
      data-ready={!onCd}
      style={{
        position: 'relative',
        width: 58,
        height: 58,
        borderRadius: 12,
        overflow: 'hidden',
        background: 'rgba(12,18,34,.88)',
        border: `1px solid ${onCd ? 'var(--dt-border)' : color}`,
        boxShadow: onCd ? undefined : `0 0 16px ${color}77, inset 0 0 12px ${color}22`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'box-shadow .15s, border-color .15s',
      }}
    >
      {onCd && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: `${frac * 100}%`,
            background: 'rgba(148,163,184,.22)',
          }}
        />
      )}
      <span className="dt-display" style={{ fontSize: 22, fontWeight: 700, color: onCd ? 'var(--dt-text-dim)' : color, zIndex: 1 }}>
        {label}
      </span>
      <span className="dt-mono" style={{ fontSize: 10, zIndex: 1, color: onCd ? 'var(--dt-text)' : 'var(--dt-text-muted)' }}>
        {onCd ? cd.toFixed(1) : name}
      </span>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.1 }}>
      <span style={{ fontSize: 9, letterSpacing: '0.14em', color: 'var(--dt-text-dim)' }}>{k}</span>
      <span className="dt-mono" style={{ fontSize: 13, color: 'var(--dt-text)' }}>
        {v}
      </span>
    </span>
  );
}

const menuBtn: CSSProperties = {
  pointerEvents: 'auto',
  width: '100%',
  padding: '12px 16px',
  borderRadius: 10,
  fontSize: 15,
  fontWeight: 600,
  background: 'var(--dt-surface-2)',
  border: '1px solid var(--dt-border-strong)',
  color: 'var(--dt-text)',
};

export function Hud({
  state,
  settings,
  isPointerLocked,
  onOpenSettings,
  onTogglePause,
  onRestart,
  onReturnMenu,
}: HudProps) {
  const { player, stats } = state;
  const kb = settings.keybinds;
  const mode = getGameMode(state.mode);
  const diff = getDifficulty(state.difficulty);
  const rank = getRankForScore(stats.score);
  const paused = state.phase === 'paused';
  const stopLit = player.isStopped || player.stopPoseTimer > 0;
  const avgReaction = stats.reactionTimesMs.length
    ? Math.round(stats.reactionTimesMs.reduce((a, b) => a + b, 0) / stats.reactionTimesMs.length)
    : 0;
  const accuracy = stats.shotsFired > 0 ? Math.round((stats.shotsHit / stats.shotsFired) * 100) : null;
  const camLocked = state.camera.locked;

  const pips = [];
  for (let i = 0; i < player.maxHp; i++) {
    const full = i < player.hp;
    pips.push(
      <Heart
        key={i}
        size={16}
        fill={full ? 'var(--dt-danger)' : 'none'}
        color={full ? 'var(--dt-danger)' : 'var(--dt-text-dim)'}
      />,
    );
  }

  return (
    <div
      data-testid="hud"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}
    >
      {/* Top-left */}
      <div style={{ position: 'absolute', top: 14, left: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ ...glass, padding: '6px 12px', display: 'flex', gap: 10, alignItems: 'center' }}>
          <span className="dt-display" style={{ fontSize: 14, fontWeight: 700, color: mode.accentColor }}>
            {mode.name}
          </span>
          <span
            className="dt-mono"
            style={{ fontSize: 10, padding: '2px 8px', borderRadius: 999, color: diff.accentColor, border: `1px solid ${diff.accentColor}77` }}
          >
            {diff.name}
          </span>
        </div>
        <div style={{ ...glass, padding: '6px 12px', display: 'flex', gap: 5, alignItems: 'center' }} data-testid="hud-lives">
          <Shield size={14} color="var(--dt-accent)" style={{ marginRight: 4 }} />
          {pips}
          <span className="dt-mono" style={{ fontSize: 11, marginLeft: 6, color: 'var(--dt-text-muted)' }}>
            {player.hp}/{player.maxHp}
          </span>
        </div>
        <div style={{ ...glass, padding: '4px 12px' }}>
          <span className="dt-mono" data-testid="hud-timer" style={{ fontSize: 22, fontWeight: 700 }}>
            {formatTime(stats.elapsed)}
          </span>
        </div>
      </div>

      {/* Top-center */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <div
          className="dt-mono"
          data-testid="hud-score"
          style={{ fontSize: 40, fontWeight: 700, lineHeight: 1, textShadow: '0 0 18px rgba(56,242,208,.4)' }}
        >
          {Math.floor(stats.score).toLocaleString()}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <span
            className="dt-display"
            data-testid="hud-rank"
            style={{ ...glass, padding: '2px 12px', fontSize: 13, fontWeight: 700, color: rank.color, borderColor: `${rank.color}88` }}
          >
            {rank.name}
          </span>
          {stats.combo >= 2 && (
            <span
              className="dt-mono dt-pop-in"
              data-testid="hud-combo"
              style={{ ...glass, padding: '2px 12px', fontSize: 14, fontWeight: 700, color: 'var(--dt-gold)', borderColor: 'rgba(251,191,36,.6)' }}
            >
              x{stats.combo}
            </span>
          )}
        </div>
      </div>

      {/* Top-right */}
      <div style={{ position: 'absolute', top: 14, right: 14, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <IconBtn label={paused ? 'Resume' : 'Pause'} onClick={onTogglePause} testId="hud-pause-btn">
            {paused ? <Play size={16} /> : <Pause size={16} />}
          </IconBtn>
          <IconBtn label="Restart" onClick={onRestart} testId="hud-restart-btn">
            <RotateCcw size={16} />
          </IconBtn>
          <IconBtn label="Settings" onClick={onOpenSettings} testId="hud-settings-btn">
            <Settings size={16} />
          </IconBtn>
        </div>
        <div data-testid="hud-telemetry" style={{ ...glass, padding: '6px 12px', display: 'flex', gap: 14 }}>
          <Stat k="APM" v={String(Math.round(stats.currentApm))} />
          <Stat k="REACT" v={avgReaction ? `${avgReaction}ms` : '--'} />
          {accuracy !== null && <Stat k="ACC" v={`${accuracy}%`} />}
          <Stat k="GRAZE" v={String(stats.grazes)} />
          <Stat k="S-JUKE" v={String(stats.sJukes)} />
        </div>
      </div>

      {/* Bottom-center */}
      <div
        style={{
          position: 'absolute',
          bottom: 14,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
          <div
            data-testid="stop-indicator"
            data-active={stopLit}
            style={{
              width: 58,
              height: 58,
              borderRadius: 12,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: stopLit ? 'rgba(251,191,36,.28)' : 'rgba(12,18,34,.88)',
              border: `1px solid ${stopLit ? 'var(--dt-gold)' : 'var(--dt-border)'}`,
              boxShadow: stopLit ? '0 0 24px rgba(251,191,36,.8), inset 0 0 14px rgba(251,191,36,.4)' : undefined,
              color: stopLit ? '#ffe08a' : 'var(--dt-text-dim)',
              transition: 'all .08s',
            }}
          >
            <span className="dt-display" style={{ fontSize: 22, fontWeight: 700 }}>
              {formatKeybind(kb.stop)}
            </span>
            <span className="dt-mono" style={{ fontSize: 10 }}>STOP</span>
          </div>
          <div style={{ width: 1, height: 44, alignSelf: 'center', background: 'var(--dt-border)' }} />
          <AbilitySlot label={formatKeybind(kb.skillQ)} name="Bolt" cd={player.qCooldown} maxCd={player.qMaxCooldown} color="#38f2d0" />
          <AbilitySlot label={formatKeybind(kb.skillW)} name="Arc" cd={player.wCooldown} maxCd={player.wMaxCooldown} color="#a78bfa" />
          <AbilitySlot label={formatKeybind(kb.dash)} name="Dash" cd={player.dashCooldown} maxCd={player.dashMaxCooldown} color="#38bdf8" />
          <AbilitySlot label={formatKeybind(kb.blink)} name="Blink" cd={player.blinkCooldown} maxCd={player.blinkMaxCooldown} color="#f472b6" />
        </div>
        <div className="dt-mono" style={{ display: 'flex', gap: 8, fontSize: 10 }}>
          <span
            data-testid="camera-pill"
            style={{ ...glass, padding: '2px 10px', borderRadius: 999, color: camLocked ? 'var(--dt-accent)' : 'var(--dt-text-muted)' }}
          >
            {camLocked ? 'LOCKED' : 'EDGE-PAN'} · {formatKeybind(kb.toggleCameraLock)}
          </span>
          {settings.usePointerLock && (
            <span
              data-testid="pointer-lock-hint"
              style={{ ...glass, padding: '2px 10px', borderRadius: 999, color: isPointerLocked ? 'var(--dt-success)' : 'var(--dt-warning)' }}
            >
              {isPointerLocked ? 'POINTER LOCKED · ESC to release' : 'Click arena to lock pointer'}
            </span>
          )}
        </div>
      </div>

      {/* Pause overlay */}
      {paused && (
        <div
          data-testid="pause-overlay"
          className="dt-fade-in"
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            background: 'rgba(3,5,12,.6)',
            pointerEvents: 'auto',
          }}
        >
          <div className="dt-panel dt-pop-in" style={{ width: 320, padding: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 className="dt-display" style={{ fontSize: 26, textAlign: 'center', letterSpacing: '0.2em', marginBottom: 6 }}>
              Paused
            </h2>
            <button data-testid="pause-resume-btn" onClick={onTogglePause} style={{ ...menuBtn, background: 'var(--dt-accent)', color: '#03130f', borderColor: 'transparent' }}>
              Resume
            </button>
            <button data-testid="pause-settings-btn" onClick={onOpenSettings} style={menuBtn}>
              Settings
            </button>
            <button data-testid="pause-restart-btn" onClick={onRestart} style={menuBtn}>
              Restart ({formatKeybind(kb.quickRestart)})
            </button>
            <button data-testid="pause-menu-btn" onClick={onReturnMenu} style={menuBtn}>
              Main Menu
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Hud;
