import type { Category } from '../types';
import { CATEGORY_META } from '../utils/categories';

export default function CategoryChip({ category }: { category: Category }) {
  const { label, Icon } = CATEGORY_META[category];
  return (
    <span className="chip">
      <Icon className="h-3.5 w-3.5 text-brand-300" aria-hidden />
      {label}
    </span>
  );
}
