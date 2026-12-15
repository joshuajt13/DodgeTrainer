import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_KEYBINDS,
  DEFAULT_MOUSE_SETTINGS,
  SETTING_LIMITS,
  type HighScoreEntry,
  type MouseSettings,
} from '../src/types/game';
import {
  HIGHSCORES_STORAGE_KEY,
  MAX_HIGH_SCORES,
  SETTINGS_STORAGE_KEY,
  getBestScore,
  loadHighScores,
  loadSettings,
  recordHighScore,
  resetSettings,
  sanitizeSettings,
  saveSettings,
} from '../src/settings/storage';
import {
  formatKeybind,
  screenToWorld,
  updateCamera,
} from '../src/input/controller';

function defaults(): MouseSettings {
  return {
    ...DEFAULT_MOUSE_SETTINGS,
    keybinds: { ...DEFAULT_KEYBINDS },
  };
}

beforeEach(() => {
  localStorage.clear();
});

describe('sanitizeSettings', () => {
  it('clamps out-of-range numeric settings to SETTING_LIMITS (upper bound)', () => {
    const settings = sanitizeSettings({
      cursorScale: 99,
      mouseSpeed: 99,
      cameraMoveSpeed: 99,
      sfxVolume: 99,
    });

    expect(settings.cursorScale).toBe(SETTING_LIMITS.cursorScale.max);
    expect(settings.mouseSpeed).toBe(SETTING_LIMITS.mouseSpeed.max);
    expect(settings.cameraMoveSpeed).toBe(SETTING_LIMITS.cameraMoveSpeed.max);
    expect(settings.sfxVolume).toBe(SETTING_LIMITS.sfxVolume.max);
  });

  it('clamps out-of-range numeric settings to SETTING_LIMITS (lower bound)', () => {
    const settings = sanitizeSettings({
      cursorScale: -99,
      mouseSpeed: -99,
      cameraMoveSpeed: -99,
      sfxVolume: -99,
    });

    expect(settings.cursorScale).toBe(SETTING_LIMITS.cursorScale.min);
    expect(settings.mouseSpeed).toBe(SETTING_LIMITS.mouseSpeed.min);
    expect(settings.cameraMoveSpeed).toBe(SETTING_LIMITS.cameraMoveSpeed.min);
    expect(settings.sfxVolume).toBe(SETTING_LIMITS.sfxVolume.min);
  });

  it('preserves valid keybinds and restores missing or corrupt fields to defaults', () => {
    const settings = sanitizeSettings({
      cursorScale: 'not-a-number',
      mouseSpeed: Number.NaN,
      cameraMoveSpeed: Infinity,
      sfxVolume: undefined,
      cameraLocked: 'yes',
      usePointerLock: 1,
      sfxMuted: null,
      keybinds: {
        stop: 'KeyX',
        skillQ: '  KeyZ  ',
        skillW: '',
        dash: 42,
        blink: 'Mouse4',
      },
    });

    expect(settings.cursorScale).toBe(DEFAULT_MOUSE_SETTINGS.cursorScale);
    expect(settings.mouseSpeed).toBe(DEFAULT_MOUSE_SETTINGS.mouseSpeed);
    expect(settings.cameraMoveSpeed).toBe(DEFAULT_MOUSE_SETTINGS.cameraMoveSpeed);
    expect(settings.sfxVolume).toBe(DEFAULT_MOUSE_SETTINGS.sfxVolume);
    expect(settings.cameraLocked).toBe(DEFAULT_MOUSE_SETTINGS.cameraLocked);
    expect(settings.usePointerLock).toBe(DEFAULT_MOUSE_SETTINGS.usePointerLock);
    expect(settings.sfxMuted).toBe(DEFAULT_MOUSE_SETTINGS.sfxMuted);

    expect(settings.keybinds.stop).toBe('KeyX');
    expect(settings.keybinds.skillQ).toBe('KeyZ');
    expect(settings.keybinds.skillW).toBe(DEFAULT_KEYBINDS.skillW);
    expect(settings.keybinds.dash).toBe(DEFAULT_KEYBINDS.dash);
    expect(settings.keybinds.blink).toBe('Mouse4');
    expect(settings.keybinds.centerCamera).toBe(DEFAULT_KEYBINDS.centerCamera);
    expect(settings.keybinds.toggleCameraLock).toBe(DEFAULT_KEYBINDS.toggleCameraLock);
    expect(settings.keybinds.quickRestart).toBe(DEFAULT_KEYBINDS.quickRestart);
  });

  it('returns complete defaults for non-object input or missing keybinds', () => {
    expect(sanitizeSettings(null)).toEqual(defaults());
    expect(sanitizeSettings(undefined)).toEqual(defaults());
    expect(sanitizeSettings('garbage')).toEqual(defaults());
    expect(sanitizeSettings([])).toEqual(defaults());
    expect(sanitizeSettings({ keybinds: null })).toEqual(defaults());
  });
});

describe('settings persistence', () => {
  it('round-trips saveSettings -> loadSettings', () => {
    const settings: MouseSettings = {
      ...DEFAULT_MOUSE_SETTINGS,
      cursorScale: 1.5,
      mouseSpeed: 2.0,
      cameraMoveSpeed: 0.5,
      cameraLocked: true,
      usePointerLock: true,
      clickDragMove: false,
      showHitboxes: true,
      showRangeIndicators: false,
      sfxVolume: 0.25,
      sfxMuted: true,
      keybinds: {
        ...DEFAULT_KEYBINDS,
        stop: 'KeyX',
        blink: 'Space',
        quickRestart: 'F5',
      },
    };

    saveSettings(settings);
    expect(loadSettings()).toEqual(settings);
  });

  it('saves sanitized values and falls back to defaults on missing or corrupt storage', () => {
    const dirty: MouseSettings = {
      ...DEFAULT_MOUSE_SETTINGS,
      cursorScale: 99,
      keybinds: { ...DEFAULT_KEYBINDS },
    };
    saveSettings(dirty);
    expect(loadSettings().cursorScale).toBe(SETTING_LIMITS.cursorScale.max);

    localStorage.setItem(SETTINGS_STORAGE_KEY, '{not valid json');
    expect(loadSettings()).toEqual(defaults());

    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ cursorScale: 'bad', keybinds: null }));
    expect(loadSettings()).toEqual(defaults());

    localStorage.removeItem(SETTINGS_STORAGE_KEY);
    expect(loadSettings()).toEqual(defaults());
  });

  it('resetSettings returns defaults and persists them', () => {
    saveSettings({
      ...DEFAULT_MOUSE_SETTINGS,
      cursorScale: 1.8,
      sfxMuted: true,
      keybinds: { ...DEFAULT_KEYBINDS, stop: 'KeyX' },
    });

    const reset = resetSettings();
    expect(reset).toEqual(defaults());
    expect(loadSettings()).toEqual(defaults());
  });
});

describe('high score persistence & reporting', () => {
  const base: Omit<HighScoreEntry, 'mode' | 'difficulty' | 'score'> = {
    characterId: 'vexa',
    date: '2026-12-15T00:00:00.000Z',
    rank: 'Spark',
  };

  it('sorts descending, reports isNewBest per (mode, difficulty), and tracks best scores', () => {
    let result = recordHighScore({ ...base, mode: 'skillshot-dodge', difficulty: 'standard', score: 1000 });
    expect(result.isNewBest).toBe(true);
    expect(getBestScore('skillshot-dodge', 'standard')).toBe(1000);

    result = recordHighScore({ ...base, mode: 'skillshot-dodge', difficulty: 'standard', score: 800 });
    expect(result.isNewBest).toBe(false);
    expect(getBestScore('skillshot-dodge', 'standard')).toBe(1000);

    result = recordHighScore({ ...base, mode: 'skillshot-dodge', difficulty: 'standard', score: 1500 });
    expect(result.isNewBest).toBe(true);
    expect(getBestScore('skillshot-dodge', 'standard')).toBe(1500);

    // Equal score does not beat previous best.
    result = recordHighScore({ ...base, mode: 'skillshot-dodge', difficulty: 'standard', score: 1500 });
    expect(result.isNewBest).toBe(false);

    // Different mode / different difficulty have independent bests.
    result = recordHighScore({ ...base, mode: 'pure-dodge', difficulty: 'standard', score: 500 });
    expect(result.isNewBest).toBe(true);
    result = recordHighScore({ ...base, mode: 'skillshot-dodge', difficulty: 'intense', score: 200 });
    expect(result.isNewBest).toBe(true);

    expect(getBestScore('pure-dodge', 'standard')).toBe(500);
    expect(getBestScore('skillshot-dodge', 'intense')).toBe(200);
    expect(getBestScore('barrage', 'apex')).toBe(0);

    const entries = loadHighScores();
    const scores = entries.map((e) => e.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(scores[0]).toBe(1500);
  });

  it('caps stored entries at MAX_HIGH_SCORES while keeping the highest scores', () => {
    for (let i = 1; i <= 35; i++) {
      recordHighScore({
        ...base,
        mode: 'pure-dodge',
        difficulty: 'standard',
        score: i * 100,
      });
    }

    const entries = loadHighScores();
    expect(entries.length).toBe(MAX_HIGH_SCORES);
    expect(entries[0].score).toBe(3500);
    expect(entries[entries.length - 1].score).toBe(600);
    expect(getBestScore('pure-dodge', 'standard')).toBe(3500);

    const stored = JSON.parse(localStorage.getItem(HIGHSCORES_STORAGE_KEY) ?? '[]') as unknown[];
    expect(stored.length).toBe(MAX_HIGH_SCORES);
  });
});

describe('formatKeybind', () => {
  it('formats KeyboardEvent codes into compact labels', () => {
    expect(formatKeybind('KeyS')).toBe('S');
    expect(formatKeybind('KeyQ')).toBe('Q');
    expect(formatKeybind('KeyW')).toBe('W');
    expect(formatKeybind('KeyD')).toBe('D');
    expect(formatKeybind('KeyF')).toBe('F');
    expect(formatKeybind('Space')).toBe('SPACE');
    expect(formatKeybind('Enter')).toBe('ENTER');
    expect(formatKeybind('Escape')).toBe('ESC');
    expect(formatKeybind('ArrowUp')).toBe('↑');
    expect(formatKeybind('ArrowLeft')).toBe('←');
    expect(formatKeybind('ShiftLeft')).toBe('L-SHIFT');
    expect(formatKeybind('ShiftRight')).toBe('R-SHIFT');
    expect(formatKeybind('ControlLeft')).toBe('L-CTRL');
    expect(formatKeybind('Digit4')).toBe('4');
    expect(formatKeybind('Numpad7')).toBe('NUM 7');
    expect(formatKeybind('F2')).toBe('F2');
    expect(formatKeybind('')).toBe('—');
  });
});

describe('screenToWorld', () => {
  it('maps viewport center to camera position and applies screen offsets', () => {
    const camera = { x: 500, y: 400, locked: false, shake: 0 };

    expect(screenToWorld({ x: 640, y: 360 }, camera, 1280, 720)).toEqual({ x: 500, y: 400 });
    expect(screenToWorld({ x: 740, y: 560 }, camera, 1280, 720)).toEqual({ x: 600, y: 600 });
    expect(screenToWorld({ x: 0, y: 0 }, camera, 1280, 720)).toEqual({ x: -140, y: 40 });
    expect(screenToWorld({ x: 400, y: 300 }, camera, 800, 600)).toEqual({ x: 500, y: 400 });
  });
});

describe('updateCamera', () => {
  const arenaW = 2200;
  const arenaH = 1400;
  const viewW = 1280;
  const viewH = 720;

  function settingsWith(overrides: Partial<MouseSettings>): MouseSettings {
    return { ...defaults(), ...overrides };
  }

  it('follows the player when camera is locked', () => {
    const camera = { x: 500, y: 400, locked: false, shake: 0 };
    const settings = settingsWith({ cameraLocked: true });

    updateCamera(camera, { x: 1000, y: 800 }, { x: 640, y: 360 }, viewW, viewH, settings, false, 1 / 60, arenaW, arenaH);

    expect(camera.locked).toBe(true);
    expect(camera.x).toBeGreaterThan(500);
    expect(camera.x).toBeLessThan(1000);
    expect(camera.y).toBeGreaterThan(400);
    expect(camera.y).toBeLessThan(800);

    for (let i = 0; i < 180; i++) {
      updateCamera(camera, { x: 1000, y: 800 }, { x: 640, y: 360 }, viewW, viewH, settings, false, 1 / 60, arenaW, arenaH);
    }
    expect(camera.x).toBeCloseTo(1000, 2);
    expect(camera.y).toBeCloseTo(800, 2);
  });

  it('edge-pans in every direction when unlocked, scaled by cameraMoveSpeed', () => {
    const dt = 1 / 60;
    const settings = settingsWith({ cameraLocked: false, cameraMoveSpeed: 1 });
    const expected = 1 * 820 * dt;

    // Left edge
    let cam = { x: 1000, y: 700, locked: false, shake: 0 };
    updateCamera(cam, { x: 1100, y: 700 }, { x: 0, y: 360 }, viewW, viewH, settings, false, dt, arenaW, arenaH);
    expect(cam.locked).toBe(false);
    expect(cam.x).toBeCloseTo(1000 - expected, 5);
    expect(cam.y).toBeCloseTo(700, 5);

    // Right edge
    cam = { x: 1000, y: 700, locked: false, shake: 0 };
    updateCamera(cam, { x: 1100, y: 700 }, { x: 1279, y: 360 }, viewW, viewH, settings, false, dt, arenaW, arenaH);
    expect(cam.x).toBeCloseTo(1000 + expected, 5);
    expect(cam.y).toBeCloseTo(700, 5);

    // Top edge
    cam = { x: 1000, y: 700, locked: false, shake: 0 };
    updateCamera(cam, { x: 1100, y: 700 }, { x: 640, y: 0 }, viewW, viewH, settings, false, dt, arenaW, arenaH);
    expect(cam.x).toBeCloseTo(1000, 5);
    expect(cam.y).toBeCloseTo(700 - expected, 5);

    // Bottom edge
    cam = { x: 1000, y: 700, locked: false, shake: 0 };
    updateCamera(cam, { x: 1100, y: 700 }, { x: 640, y: 719 }, viewW, viewH, settings, false, dt, arenaW, arenaH);
    expect(cam.x).toBeCloseTo(1000, 5);
    expect(cam.y).toBeCloseTo(700 + expected, 5);

    // Scaled by cameraMoveSpeed
    const fastSettings = settingsWith({ cameraLocked: false, cameraMoveSpeed: 2 });
    cam = { x: 1000, y: 700, locked: false, shake: 0 };
    updateCamera(cam, { x: 1100, y: 700 }, { x: 1279, y: 360 }, viewW, viewH, fastSettings, false, dt, arenaW, arenaH);
    expect(cam.x).toBeCloseTo(1000 + 2 * 820 * dt, 5);

    // Center cursor does not pan.
    cam = { x: 1000, y: 700, locked: false, shake: 0 };
    updateCamera(cam, { x: 1100, y: 700 }, { x: 640, y: 360 }, viewW, viewH, settings, false, dt, arenaW, arenaH);
    expect(cam.x).toBe(1000);
    expect(cam.y).toBe(700);
  });

  it('tracks the player when isCenterHeld even while unlocked', () => {
    const camera = { x: 200, y: 200, locked: false, shake: 0 };
    const settings = settingsWith({ cameraLocked: false });
    const dt = 1 / 60;
    const alpha = 1 - Math.exp(-14 * dt);

    updateCamera(camera, { x: 1000, y: 800 }, { x: 1279, y: 719 }, viewW, viewH, settings, true, dt, arenaW, arenaH);

    expect(camera.locked).toBe(false);
    expect(camera.x).toBeCloseTo(200 + (1000 - 200) * alpha, 5);
    expect(camera.y).toBeCloseTo(200 + (800 - 200) * alpha, 5);

    for (let i = 0; i < 180; i++) {
      updateCamera(camera, { x: 1000, y: 800 }, { x: 1279, y: 719 }, viewW, viewH, settings, true, dt, arenaW, arenaH);
    }
    expect(camera.x).toBeCloseTo(1000, 2);
    expect(camera.y).toBeCloseTo(800, 2);
  });

  it('decays camera shake', () => {
    const camera = { x: 1000, y: 700, locked: false, shake: 10 };
    const settings = settingsWith({ cameraLocked: false });

    updateCamera(camera, { x: 1000, y: 700 }, { x: 640, y: 360 }, viewW, viewH, settings, false, 0.1, arenaW, arenaH);
    expect(camera.shake).toBeCloseTo(10 - 38 * 0.1, 5);

    updateCamera(camera, { x: 1000, y: 700 }, { x: 640, y: 360 }, viewW, viewH, settings, false, 1, arenaW, arenaH);
    expect(camera.shake).toBe(0);
  });

  it('clamps camera inside arena bounds during edge panning', () => {
    const camera = { x: 110, y: 110, locked: false, shake: 0 };
    const settings = settingsWith({ cameraLocked: false, cameraMoveSpeed: 2 });

    updateCamera(camera, { x: 1000, y: 700 }, { x: 0, y: 0 }, viewW, viewH, settings, false, 0.5, arenaW, arenaH);
    expect(camera.x).toBe(100);
    expect(camera.y).toBe(100);
  });
});
