import { useEffect, useRef } from 'react';
import type { CharacterId } from '../types/game';
import { renderCharacterPreview } from '../render/characters';

export interface CharacterPreviewCanvasProps {
  characterId: CharacterId;
  width?: number;
  height?: number;
  className?: string;
}

export function CharacterPreviewCanvas({
  characterId,
  width = 200,
  height = 200,
  className,
}: CharacterPreviewCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    let raf = 0;
    const start = performance.now();
    const frame = (now: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      renderCharacterPreview(ctx, characterId, width, height, (now - start) / 1000);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [characterId, width, height]);

  return (
    <canvas
      ref={ref}
      className={className}
      style={{ width, height, display: 'block' }}
      aria-label={`${characterId} live preview`}
    />
  );
}

export default CharacterPreviewCanvas;
