import {
  Award,
  Bell,
  BookOpen,
  Cake,
  Calendar,
  Church,
  Coffee,
  Flame,
  Handshake,
  Heart,
  Home,
  Music,
  Sparkles,
  Star,
  Sun,
  Users,
} from 'lucide-react';
import { CSSProperties } from 'react';
import { CalendarCategoryConfig, CategoryIconId } from '../types/calendar';
import { getReadableTextColor, hexToRgba } from '../utils/calendarCategories';

interface CategoryIconProps {
  icon: CategoryIconId;
  className?: string;
  style?: CSSProperties;
}

export function CategoryIcon({ icon, className = 'h-3.5 w-3.5', style }: CategoryIconProps) {
  switch (icon) {
    case 'users':
      return <Users className={className} style={style} aria-hidden="true" />;
    case 'cake':
      return <Cake className={className} style={style} aria-hidden="true" />;
    case 'church':
      return <Church className={className} style={style} aria-hidden="true" />;
    case 'heart':
      return <Heart className={className} style={style} aria-hidden="true" />;
    case 'book-open':
      return <BookOpen className={className} style={style} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} style={style} aria-hidden="true" />;
    case 'flame':
      return <Flame className={className} style={style} aria-hidden="true" />;
    case 'music':
      return <Music className={className} style={style} aria-hidden="true" />;
    case 'coffee':
      return <Coffee className={className} style={style} aria-hidden="true" />;
    case 'home':
      return <Home className={className} style={style} aria-hidden="true" />;
    case 'calendar':
      return <Calendar className={className} style={style} aria-hidden="true" />;
    case 'star':
      return <Star className={className} style={style} aria-hidden="true" />;
    case 'handshake':
      return <Handshake className={className} style={style} aria-hidden="true" />;
    case 'sun':
      return <Sun className={className} style={style} aria-hidden="true" />;
    case 'award':
      return <Award className={className} style={style} aria-hidden="true" />;
    case 'bell':
      return <Bell className={className} style={style} aria-hidden="true" />;
    default:
      return <Sparkles className={className} style={style} aria-hidden="true" />;
  }
}

interface CategoryDayBadgeProps {
  category: CalendarCategoryConfig;
  label: string | number;
  size?: 'xs' | 'sm' | 'md';
  isToday?: boolean;
  className?: string;
}

export function getCategoryDayBadgePresentation(
  category: CalendarCategoryConfig,
  options?: { forceLightSurface?: boolean }
): { style: CSSProperties; className: string } {
  const forceLight = Boolean(options?.forceLightSurface);

  if (category.indicatorStyle === 'outline') {
    return {
      style: {
        borderColor: category.color,
        borderWidth: '2px',
        borderStyle: 'solid',
      },
      className: forceLight
        ? 'bg-white text-[#1c1812]'
        : 'bg-white text-[#1c1812] dark:bg-transparent dark:text-[#f5efe0]',
    };
  }

  if (category.indicatorStyle === 'ring') {
    return {
      style: {
        boxShadow: `0 0 0 2px ${category.color}, 0 0 0 4px ${hexToRgba(category.color, 0.22)}`,
      },
      className: 'bg-white text-[#14120e]',
    };
  }

  return {
    style: {
      backgroundColor: category.color,
      color: getReadableTextColor(category.color),
    },
    className: '',
  };
}

/**
 * Uniform circular day/legend indicator:
 * - 'solid': filled with category color + accessible foreground text
 * - 'outline': white/transparent interior + crisp 2px colored border (used by Culto na Igreja)
 * - 'ring': clean white interior + bold dark number + crisp colored double-halo ring (used by Aniversariantes)
 */
export function CategoryDayBadge({
  category,
  label,
  size = 'sm',
  isToday = false,
  className = '',
}: CategoryDayBadgeProps) {
  const sizeClass =
    size === 'xs'
      ? 'h-5 w-5 text-[10px]'
      : size === 'md'
        ? 'h-7 w-7 text-[11px]'
        : 'h-[26px] w-[26px] text-[11.5px]';

  const presentation = getCategoryDayBadgePresentation(category);

  return (
    <span
      style={presentation.style}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold leading-none tabular-nums ${sizeClass} ${presentation.className} ${
        isToday ? 'ring-2 ring-[#d9b24c] ring-offset-1 ring-offset-white dark:ring-offset-black' : ''
      } ${className}`}
    >
      {label}
    </span>
  );
}

interface CategoryDotProps {
  category: CalendarCategoryConfig;
  size?: 'sm' | 'md';
  className?: string;
}

export function CategoryDot({ category, size = 'sm', className = '' }: CategoryDotProps) {
  const dim = size === 'md' ? 'h-3 w-3' : 'h-2.5 w-2.5';

  if (category.indicatorStyle === 'outline') {
    return (
      <span
        aria-hidden="true"
        style={{ borderColor: category.color, borderWidth: '2px', borderStyle: 'solid' }}
        className={`inline-block shrink-0 rounded-full bg-white dark:bg-transparent ${dim} ${className}`}
      />
    );
  }

  if (category.indicatorStyle === 'ring') {
    return (
      <span
        aria-hidden="true"
        style={{
          boxShadow: `0 0 0 1.8px ${category.color}, 0 0 0 3px ${hexToRgba(category.color, 0.22)}`,
        }}
        className={`inline-block shrink-0 rounded-full bg-white ${dim} ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: category.color }}
      className={`inline-block shrink-0 rounded-full ${dim} ${className}`}
    />
  );
}

interface CategoryPillProps {
  category: CalendarCategoryConfig;
  text?: string;
  compact?: boolean;
}

export function CategoryPill({ category, text, compact = false }: CategoryPillProps) {
  return (
    <span
      style={{
        borderColor: hexToRgba(category.color, 0.45),
        backgroundColor: hexToRgba(category.color, 0.12),
      }}
      className={`inline-flex items-center gap-1.5 rounded-md border font-medium text-[#1c1812] dark:text-[#f5efe0] ${
        compact ? 'px-1.5 py-0.5 text-[10.5px]' : 'px-2 py-0.5 text-xs'
      }`}
    >
      <CategoryIcon
        icon={category.icon}
        className={compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'}
        style={{ color: category.color }}
      />
      <span>{text ?? category.name}</span>
    </span>
  );
}
