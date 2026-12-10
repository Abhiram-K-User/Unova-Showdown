import type { ReactNode } from 'react';

interface DsWindowProps {
  title?: string;
  topAccentColor?: string;
  rightSlot?: ReactNode;
  className?: string;
  headerClassName?: string;
  bodyClassName?: string;
  children: ReactNode;
}

export function DsWindow({
  title,
  topAccentColor,
  rightSlot,
  className = '',
  headerClassName = '',
  bodyClassName = 'p-6',
  children,
}: DsWindowProps) {
  return (
    <section
      style={topAccentColor ? { borderTopWidth: '3px', borderTopColor: topAccentColor } : undefined}
      className={`ds-window overflow-hidden ${className}`}
    >
      {title && (
        <header
          className={`flex items-center justify-between gap-2 border-b border-[#263045] px-6 py-3 ${headerClassName}`}
        >
          <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8] truncate">
            {title}
          </h2>
          {rightSlot && <div className="shrink-0 flex items-center gap-2">{rightSlot}</div>}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}
