import { useEffect } from 'react';
import { DsButton } from './DsButton';
import { PixelPokeballIcon } from './PixelIcons';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutModal({ open, onClose }: AboutModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0F17]/80 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ds-window w-full max-w-lg p-6 space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#263045] pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <PixelPokeballIcon className="h-7 w-7 shrink-0" />
            <div>
              <h2 id="about-modal-title" className="font-pixel text-base sm:text-xl font-bold text-[#E6EAF2]">
                UNOVA SHOWDOWN
              </h2>
              <p className="text-xs text-[#8A94A8]">Gen 5 Random Battles Simulator</p>
            </div>
          </div>
          <DsButton size="sm" variant="ghost" onClick={onClose} aria-label="Close about dialog">
            Close
          </DsButton>
        </div>

        <div className="space-y-4 text-sm text-[#E6EAF2]">
          <p className="text-[#8A94A8] leading-relaxed">
            A competitive Gen 5 (Black 2 &amp; White 2) battle simulator powered by Pokémon Showdown mechanics,
            balanced random team generation (#001–#649), and four progressive AI challengers.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="ds-well p-4 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8]">Features</div>
              <ul className="space-y-1 text-xs text-[#E6EAF2]">
                <li>• Authentic Gen 5 simulation engine</li>
                <li>• 4 AI tiers (Easy to 2-ply Master)</li>
                <li>• 8 painterly arenas with Day/Dusk/Night</li>
                <li>• 17-type Canvas 2D VFX &amp; Web Audio SFX</li>
                <li>• Deterministic Daily Seeded Challenge</li>
                <li>• Showdown Gen 5 team export import</li>
              </ul>
            </div>

            <div className="ds-well p-4 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8]">Tech Stack</div>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {['React 19', 'TypeScript', 'Tailwind CSS', '@pkmn/sim', 'Canvas 2D', 'Web Audio API', 'Zustand', 'Vite'].map((tech) => (
                  <span
                    key={tech}
                    className="rounded-md border border-[#263045] bg-[#131A26] px-2 py-0.5 text-xs text-[#E6EAF2]"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="ds-well p-4 space-y-1 text-xs text-[#8A94A8]">
            <div className="font-semibold uppercase tracking-[0.08em]">Credits</div>
            <p>
              Original procedural Web Audio API sound effects, 5-layer pixel-art arenas, and Canvas 2D move VFX
              authored in-project. Battle engine, Pokémon sprites, &amp; battle music via Pokémon Showdown; Pokémon
              cries via PokéAPI. Typography via Google Fonts (Inter &amp; Silkscreen).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
