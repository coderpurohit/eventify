import { useState } from 'react';
import type { Category } from '../types';
import { CATEGORY_META } from '../utils/categories';
import { cx } from '../utils/cx';

interface Props {
  src: string | null;
  alt: string;
  category: Category;
  className?: string;
}

/** Event photo with a tasteful fallback, so a broken or missing image never leaves a hole in the layout. */
export default function EventImage({ src, alt, category, className }: Props) {
  const [failed, setFailed] = useState(false);
  const { Icon } = CATEGORY_META[category];

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cx('flex items-center justify-center bg-gradient-to-br from-brand-900/70 via-surface to-raised', className)}
      >
        <Icon className="h-10 w-10 text-brand-300/60" aria-hidden />
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={cx('object-cover', className)} />;
}
