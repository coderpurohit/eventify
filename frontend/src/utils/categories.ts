import { Drama, Music, Presentation, Trophy } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Category } from '../types';

export const CATEGORY_META: Record<Category, { label: string; plural: string; Icon: LucideIcon; color: string }> = {
  CONCERT: { label: 'Concert', plural: 'Concerts', Icon: Music, color: '#8b77fb' },
  CONFERENCE: { label: 'Conference', plural: 'Conferences', Icon: Presentation, color: '#5b8def' },
  SPORTS: { label: 'Sports', plural: 'Sports', Icon: Trophy, color: '#3fb68b' },
  THEATRE: { label: 'Theatre', plural: 'Theatre', Icon: Drama, color: '#e0a04a' },
};

export const CATEGORIES = Object.keys(CATEGORY_META) as Category[];
