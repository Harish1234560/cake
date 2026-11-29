'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type ChipProps = {
  label: string;
  active?: boolean;
  onClick?: () => void;
  icon?: ReactNode; // optional, new. Existing usages without an icon keep working.
  className?: string;
};

export function Chip({ label, active = false, onClick, icon, className }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-active={active}
      className={cn('chip', className)}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}