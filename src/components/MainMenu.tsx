import type { CSSProperties } from 'react';
import { Play, Settings } from './Icons';
import {
  CHARACTER_ROSTER,
  DIFFICULTIES,
  GAME_MODES,
  type CharacterId,
  type DifficultyId,
  type GameModeId,
  type HighScoreEntry,
  type MouseSettings,
} from '../types/game';
import { formatKeybind } from '../input/controller';
import { getBestScore } from '../settings/storage';
import { CharacterPreviewCanvas } from './CharacterPreviewCanvas';

export interface MainMenuProps {
  selectedMode: GameModeId;
  selectedDifficulty: DifficultyId;
  selectedCharacter: CharacterId;
  highScores: HighScoreEntry[];
  settings: MouseSettings;
  onSelectMode: (m: GameModeId) => void;
  onSelectDifficulty: (d: DifficultyId) => void;
  onSelectCharacter: (c: CharacterId) => void;
  onStart: () => void;
  onOpenSettings: () => void;
}

const sectionTitle: CSSProperties = {
  fontSize: 12,
  letterSpacing: '0.22em',
  color: 'var(--dt-text-muted)',
  margin: '0 0 8px',
};

function Bar({ value, color, label }: { value: number; color: string; label: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 10 }}>
      <span className="dt-mono" style={{ width: 46, color: 'var(--dt-text-dim)' }}>
        {label}
      </span>
      <div style={{ flex: 1, height: 4, borderRadius: 999, background: 'rgba(148,163,184,.18)' }}>
        <div
          style={{
            width: `${Math.max(4, Math.min(100, value * 100))}%`,
            height: '100%',
            borderRadius: 999,
            background: color,
            boxShadow: `0 0 8px ${color}`,
          }}
        />
      </div>
    </div>
  );
}

export function MainMenu(props: MainMenuProps) {
  const {
    selectedMode,
    selectedDifficulty,
    selectedCharacter,
    highScores,
    settings,
    onSelectMode,
    onSelectDifficulty,
    onSelectCharacter,
    onStart,
    onOpenSettings,
  } = props;
  const kb = settings.keybinds;
  const legend: [string, string][] = [
    ['RMB', 'Move'],
    [formatKeybind(kb.stop), 'Stop'],
    [`${formatKeybind(kb.skillQ)} / ${formatKeybind(kb.skillW)}`, 'Skillshots'],
    [formatKeybind(kb.dash), 'Dash'],
    [formatKeybind(kb.blink), 'Blink'],
    [formatKeybind(kb.centerCamera), 'Camera'],
    [formatKeybind(kb.quickRestart), 'Restart'],
  ];
  const maxSpeed = Math.max(...CHARACTER_ROSTER.map((c) => c.baseSpeed));
  const maxHit = Math.max(...CHARACTER_ROSTER.map((c) => c.hitboxRadius));

  return (
    <div
      data-testid="main-menu"
      className="dt-fade-in"
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        padding: '16px 28px 12px',
        overflow: 'auto',
        background:
          'radial-gradient(900px 500px at 50% 0%, rgba(56,242,208,.07), transparent 70%), rgba(3,5,12,.88)',
      }}
    >
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              display: 'grid',
              placeItems: 'center',
              border: '1px solid var(--dt-accent)',
              boxShadow: 'var(--dt-glow-accent)',
              color: 'var(--dt-accent)',
              fontWeight: 700,
            }}
            className="dt-display"
          >
            DT
          </div>
          <h1
            className="dt-display"
            style={{ fontSize: 28, fontWeight: 700, letterSpacing: '0.16em', color: 'var(--dt-text)' }}
          >
            DODGE<span style={{ color: 'var(--dt-accent)' }}>TRAINER</span>
          </h1>
        </div>
        <button
          data-testid="menu-settings-btn"
          onClick={onOpenSettings}
          className="dt-panel"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 14px',
            borderRadius: 10,
            fontSize: 13,
          }}
        >
          <Settings size={16} /> Settings
        </button>
      </header>

      <section>
        <h2 className="dt-display" style={sectionTitle}>
          Choose Your Runner
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
          {CHARACTER_ROSTER.map((c) => {
            const active = c.id === selectedCharacter;
            return (
              <button
                key={c.id}
                data-testid={`character-${c.id}`}
                aria-pressed={active}
                onClick={() => onSelectCharacter(c.id)}
                className="dt-panel"
                style={{
                  textAlign: 'left',
                  padding: 10,
                  display: 'flex',
                  gap: 10,
                  borderColor: active ? c.primaryColor : undefined,
                  boxShadow: active
                    ? `0 0 0 1px ${c.primaryColor}, 0 0 28px ${c.primaryColor}55`
                    : undefined,
                  transition: 'box-shadow .2s, border-color .2s, transform .2s',
                  transform: active ? 'translateY(-2px)' : undefined,
                }}
              >
                <div
                  style={{
                    borderRadius: 10,
                    overflow: 'hidden',
                    background: `radial-gradient(circle at 50% 60%, ${c.primaryColor}22, transparent 70%)`,
                    flexShrink: 0,
                  }}
                >
                  <CharacterPreviewCanvas characterId={c.id} width={110} height={130} />
                </div>
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div className="dt-display" style={{ fontSize: 20, fontWeight: 700, color: c.primaryColor }}>
                    {c.name}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--dt-text-muted)' }}>{c.title}</div>
                  <span
                    className="dt-mono"
                    style={{
                      alignSelf: 'flex-start',
                      fontSize: 10,
                      padding: '2px 8px',
                      borderRadius: 999,
                      border: `1px solid ${c.primaryColor}88`,
                      color: c.accentColor,
                    }}
                  >
                    {c.archetype}
                  </span>
                  <div style={{ marginTop: 'auto', display: 'grid', gap: 4 }}>
                    <Bar label="SPEED" value={c.baseSpeed / maxSpeed} color={c.primaryColor} />
                    <Bar label="HITBOX" value={c.hitboxRadius / maxHit} color={c.accentColor} />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="dt-display" style={sectionTitle}>
          Training Mode
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 }}>
          {GAME_MODES.map((m) => {
            const active = m.id === selectedMode;
            const best = getBestScore(m.id, selectedDifficulty, highScores);
            return (
              <button
                key={m.id}
                data-testid={`mode-${m.id}`}
                aria-pressed={active}
                onClick={() => onSelectMode(m.id)}
                className="dt-panel"
                style={{
                  textAlign: 'left',
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  borderColor: active ? m.accentColor : undefined,
                  boxShadow: active ? `0 0 0 1px ${m.accentColor}, 0 0 22px ${m.accentColor}44` : undefined,
                  transition: 'box-shadow .2s, border-color .2s',
                }}
              >
                <div className="dt-display" style={{ fontSize: 16, fontWeight: 700, color: active ? m.accentColor : 'var(--dt-text)' }}>
                  {m.name}
                </div>
                <div style={{ fontSize: 11, color: m.accentColor }}>{m.subtitle}</div>
                <p style={{ fontSize: 11, lineHeight: 1.4, color: 'var(--dt-text-muted)' }}>{m.description}</p>
                <span
                  className="dt-mono"
                  style={{
                    marginTop: 'auto',
                    alignSelf: 'flex-start',
                    fontSize: 11,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: 'rgba(251,191,36,.12)',
                    color: 'var(--dt-gold)',
                  }}
                >
                  BEST {best.toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 8 }} role="group" aria-label="Difficulty">
          {DIFFICULTIES.map((d) => {
            const active = d.id === selectedDifficulty;
            return (
              <button
                key={d.id}
                data-testid={`difficulty-${d.id}`}
                aria-pressed={active}
                title={d.description}
                onClick={() => onSelectDifficulty(d.id)}
                className="dt-display"
                style={{
                  padding: '10px 20px',
                  borderRadius: 10,
                  fontSize: 15,
                  fontWeight: 700,
                  border: `1px solid ${active ? d.accentColor : 'var(--dt-border)'}`,
                  color: active ? d.accentColor : 'var(--dt-text-muted)',
                  background: active ? `${d.accentColor}1c` : 'rgba(12,18,34,.8)',
                  boxShadow: active ? `0 0 16px ${d.accentColor}44` : undefined,
                }}
              >
                {d.name}
              </button>
            );
          })}
        </div>
        <button
          data-testid="start-game-btn"
          onClick={onStart}
          className="dt-display"
          style={{
            marginLeft: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '14px 44px',
            borderRadius: 12,
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: '0.14em',
            color: '#03130f',
            background: 'linear-gradient(180deg, #7dfbe5, var(--dt-accent))',
            animation: 'dt-pulse-glow 2.2s ease-in-out infinite',
          }}
        >
          <Play size={20} fill="currentColor" /> LAUNCH ARENA
        </button>
      </section>

      <footer
        className="dt-mono"
        style={{
          marginTop: 'auto',
          display: 'flex',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: 16,
          fontSize: 11,
          color: 'var(--dt-text-muted)',
          paddingTop: 4,
        }}
      >
        {legend.map(([k, label]) => (
          <span key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <kbd
              style={{
                padding: '1px 7px',
                borderRadius: 5,
                border: '1px solid var(--dt-border-strong)',
                background: 'var(--dt-surface-2)',
                color: 'var(--dt-text)',
                fontFamily: 'inherit',
              }}
            >
              {k}
            </kbd>
            {label}
          </span>
        ))}
      </footer>
    </div>
  );
}

export default MainMenu;
