import React from 'react';
import {
  Clapperboard,
  HeartPulse,
  ReceiptText,
  ShoppingBag,
  TrainFront,
  Utensils,
  Zap,
} from 'lucide-react';
import { ExpenseCategory } from '../types/expense';

interface CategoryIconTileProps {
  category: ExpenseCategory;
  size?: 'sm' | 'md';
}

const CATEGORY_VISUALS: Record<
  ExpenseCategory,
  {
    icon: React.ComponentType<{ className?: string }>;
    bg: string;
    fg: string;
  }
> = {
  makanan: {
    icon: Utensils,
    bg: 'bg-[#ECFCCB]',
    fg: 'text-[#365314]',
  },
  transportasi: {
    icon: TrainFront,
    bg: 'bg-[#E0F2FE]',
    fg: 'text-[#075985]',
  },
  belanja: {
    icon: ShoppingBag,
    bg: 'bg-[#EEF2FF]',
    fg: 'text-[#3730A3]',
  },
  tagihan: {
    icon: Zap,
    bg: 'bg-[#FEF3C7]',
    fg: 'text-[#92400E]',
  },
  kesehatan: {
    icon: HeartPulse,
    bg: 'bg-[#FFE4E6]',
    fg: 'text-[#9F1239]',
  },
  hiburan: {
    icon: Clapperboard,
    bg: 'bg-[#F3E8FF]',
    fg: 'text-[#6B21A8]',
  },
  lainnya: {
    icon: ReceiptText,
    bg: 'bg-neutral-100',
    fg: 'text-neutral-700',
  },
};

export function CategoryIconTile({ category, size = 'md' }: CategoryIconTileProps) {
  const visual = CATEGORY_VISUALS[category] ?? CATEGORY_VISUALS.lainnya;
  const Icon = visual.icon;
  const dims = size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl';
  const iconDims = size === 'sm' ? 'w-4 h-4' : 'w-[18px] h-[18px]';

  return (
    <div
      aria-hidden="true"
      className={`${dims} ${visual.bg} ${visual.fg} flex items-center justify-center shrink-0`}
    >
      <Icon className={iconDims} />
    </div>
  );
}
