import type { ReactNode } from 'react';

export type DsHeaderTone = 'slate' | 'blue' | 'easy' | 'normal' | 'hard' | 'master' | 'gold';

const HEADER_TONE_CLASSES: Record<DsHeaderTone, string> = {
  slate: 'bg-[#20293a] border-[#3d4c68] text-[#eef2f7]',
  blue: 'bg-gradient-to-r from-[#1e3a8a] via-[#1d4ed8] to-[#1e3a8a] border-[#60a5fa] text-white',
  easy: 'bg-gradient-to-r from-[#14532d] to-[#166534] border-[#4ade80] text-[#dcfce7]',
  normal: 'bg-gradient-to-r from-[#0c4a6e] to-[#0369a1] border-[#38bdf8] text-[#e0f2fe]',
  hard: 'bg-gradient-to-r from-[#4c1d95] to-[#6d28d9] border-[#c084fc] text-[#f3e8ff]',
  master: 'bg-gradient-to-r from-[#7f1d1d] via-[#991b1b] to-[#92400e] border-[#fbbf24] text-[#fef3c7]',
  gold: 'bg-gradient-to-r from-[#78350f] to-[#a16207] border-[#fde047] text-[#fef9c3]',
};

interface DsWindowProps {
  title?: string;
  headerTone?: DsHeaderTone;
  rightSlot?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

export function DsWindow({
  title,
  headerTone = 'slate',
  rightSlot,
  className = '',
  bodyClassName = 'p-4',
  children,
}: DsWindowProps) {
  return (
    <section className={`ds-window rounded-lg overflow-hidden ${className}`}>
      {title && (
        <header
          className={`flex items-center justify-between gap-2 border-b-2 px-3.5 py-2 ${HEADER_TONE_CLASSES[headerTone]}`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-block h-2 w-2 shrink-0 bg-current opacity-85" aria-hidden="true" />
            <h2 className="font-pixel text-sm sm:text-base font-bold uppercase tracking-wide truncate">
              {title}
            </h2>
          </div>
          {rightSlot && <div className="shrink-0 flex items-center gap-1.5">{rightSlot}</div>}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}
