import {
  Archive,
  Camera,
  Clapperboard,
  Cloud,
  FileText,
  Film,
  Layers,
  Music2,
  PlayCircle,
  Scissors,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trophy,
  Users,
  Video,
  Wand2,
  Wrench,
} from 'lucide-react';
import type { CategoryColorKey, CategoryIconKey, FileIconStyle } from '../types';

export const CATEGORY_THEME: Record<
  CategoryColorKey,
  { bg: string; darkBg: string; iconBg: string; text: string; hex: string }
> = {
  amber: {
    bg: 'bg-[#FFF5DC]',
    darkBg: 'dark:bg-amber-950/35',
    iconBg: 'bg-amber-500',
    text: 'text-amber-700 dark:text-amber-300',
    hex: '#F59E0B',
  },
  violet: {
    bg: 'bg-[#F3E8FF]',
    darkBg: 'dark:bg-violet-950/35',
    iconBg: 'bg-violet-600',
    text: 'text-violet-700 dark:text-violet-300',
    hex: '#8B5CF6',
  },
  sky: {
    bg: 'bg-[#E6F4FE]',
    darkBg: 'dark:bg-sky-950/35',
    iconBg: 'bg-sky-500',
    text: 'text-sky-700 dark:text-sky-300',
    hex: '#0EA5E9',
  },
  rose: {
    bg: 'bg-[#FFEAF2]',
    darkBg: 'dark:bg-rose-950/35',
    iconBg: 'bg-rose-500',
    text: 'text-rose-700 dark:text-rose-300',
    hex: '#F43F5E',
  },
  coral: {
    bg: 'bg-[#FFECEA]',
    darkBg: 'dark:bg-orange-950/35',
    iconBg: 'bg-orange-500',
    text: 'text-orange-700 dark:text-orange-300',
    hex: '#F97316',
  },
  emerald: {
    bg: 'bg-[#E3FBF1]',
    darkBg: 'dark:bg-emerald-950/35',
    iconBg: 'bg-emerald-500',
    text: 'text-emerald-700 dark:text-emerald-300',
    hex: '#10B981',
  },
};

export function CategoryIcon({
  icon,
  className = 'h-5 w-5',
}: {
  icon: CategoryIconKey;
  className?: string;
}) {
  switch (icon) {
    case 'video':
      return <Video className={className} />;
    case 'image':
      return <Camera className={className} />;
    case 'film':
      return <Film className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'play':
      return <PlayCircle className={className} />;
    case 'music':
      return <Music2 className={className} />;
    case 'wrench':
      return <Wrench className={className} />;
    default:
      return <Layers className={className} />;
  }
}

const ICON_STYLE_CONFIG: Record<
  FileIconStyle,
  { gradient: string; bannerGradient: string; ring: string; iconColor: string; label: string }
> = {
  cut: {
    gradient: 'from-slate-900 via-slate-800 to-teal-900',
    bannerGradient: 'from-emerald-100 via-teal-50 to-sky-100 dark:from-emerald-950 dark:via-slate-900 dark:to-teal-950',
    ring: 'ring-emerald-400/30',
    iconColor: 'text-white',
    label: 'Video',
  },
  cinema: {
    gradient: 'from-emerald-500 via-teal-500 to-sky-600',
    bannerGradient: 'from-sky-100 via-cyan-50 to-emerald-100 dark:from-sky-950 dark:via-slate-900 dark:to-emerald-950',
    ring: 'ring-sky-400/30',
    iconColor: 'text-white',
    label: 'Cinema',
  },
  lens: {
    gradient: 'from-sky-700 via-blue-700 to-indigo-900',
    bannerGradient: 'from-blue-100 via-indigo-50 to-sky-100 dark:from-blue-950 dark:via-slate-900 dark:to-indigo-950',
    ring: 'ring-blue-400/30',
    iconColor: 'text-sky-100',
    label: 'RAW',
  },
  enhance: {
    gradient: 'from-rose-600 via-red-600 to-orange-600',
    bannerGradient: 'from-rose-100 via-orange-50 to-amber-100 dark:from-rose-950 dark:via-slate-900 dark:to-orange-950',
    ring: 'ring-rose-400/30',
    iconColor: 'text-white',
    label: 'AI HD',
  },
  tube: {
    gradient: 'from-red-500 via-rose-500 to-pink-600',
    bannerGradient: 'from-rose-100 via-pink-50 to-red-100 dark:from-rose-950 dark:via-slate-900 dark:to-pink-950',
    ring: 'ring-red-400/30',
    iconColor: 'text-white',
    label: 'Play',
  },
  motion: {
    gradient: 'from-slate-900 via-emerald-950 to-emerald-700',
    bannerGradient: 'from-emerald-100 via-lime-50 to-teal-100 dark:from-emerald-950 dark:via-slate-900 dark:to-teal-950',
    ring: 'ring-emerald-400/30',
    iconColor: 'text-emerald-200',
    label: 'FX',
  },
  wave: {
    gradient: 'from-violet-600 via-purple-600 to-fuchsia-600',
    bannerGradient: 'from-violet-100 via-fuchsia-50 to-purple-100 dark:from-violet-950 dark:via-slate-900 dark:to-fuchsia-950',
    ring: 'ring-violet-400/30',
    iconColor: 'text-white',
    label: 'Audio',
  },
  shield: {
    gradient: 'from-teal-600 via-emerald-600 to-cyan-700',
    bannerGradient: 'from-teal-100 via-emerald-50 to-cyan-100 dark:from-teal-950 dark:via-slate-900 dark:to-cyan-950',
    ring: 'ring-teal-400/30',
    iconColor: 'text-white',
    label: 'Safe',
  },
  cloud: {
    gradient: 'from-sky-500 via-blue-500 to-cyan-600',
    bannerGradient: 'from-sky-100 via-blue-50 to-cyan-100 dark:from-sky-950 dark:via-slate-900 dark:to-cyan-950',
    ring: 'ring-sky-400/30',
    iconColor: 'text-white',
    label: 'Cloud',
  },
  spark: {
    gradient: 'from-amber-500 via-orange-500 to-rose-500',
    bannerGradient: 'from-amber-100 via-orange-50 to-rose-100 dark:from-amber-950 dark:via-slate-900 dark:to-rose-950',
    ring: 'ring-amber-400/30',
    iconColor: 'text-white',
    label: 'Live',
  },
  frame: {
    gradient: 'from-indigo-600 via-violet-600 to-purple-700',
    bannerGradient: 'from-indigo-100 via-violet-50 to-purple-100 dark:from-indigo-950 dark:via-slate-900 dark:to-purple-950',
    ring: 'ring-indigo-400/30',
    iconColor: 'text-white',
    label: 'Kit',
  },
  launcher: {
    gradient: 'from-cyan-500 via-sky-500 to-indigo-600',
    bannerGradient: 'from-sky-100 via-cyan-50 to-indigo-100 dark:from-sky-950 dark:via-slate-900 dark:to-indigo-950',
    ring: 'ring-cyan-400/30',
    iconColor: 'text-white',
    label: 'UI',
  },
  archive: {
    gradient: 'from-amber-600 via-yellow-600 to-orange-600',
    bannerGradient: 'from-amber-100 via-yellow-50 to-orange-100 dark:from-amber-950 dark:via-slate-900 dark:to-orange-950',
    ring: 'ring-amber-400/30',
    iconColor: 'text-white',
    label: 'ZIP',
  },
  doc: {
    gradient: 'from-slate-700 via-slate-800 to-slate-900',
    bannerGradient: 'from-slate-100 via-zinc-50 to-slate-200 dark:from-slate-900 dark:via-slate-800 dark:to-slate-950',
    ring: 'ring-slate-400/30',
    iconColor: 'text-slate-100',
    label: 'PDF',
  },
};

function renderVectorGlyph(style: FileIconStyle, className: string) {
  switch (style) {
    case 'cut':
      return <Scissors className={className} />;
    case 'cinema':
      return <Clapperboard className={className} />;
    case 'lens':
      return <Camera className={className} />;
    case 'enhance':
      return <Wand2 className={className} />;
    case 'tube':
      return <PlayCircle className={className} />;
    case 'motion':
      return <Sparkles className={className} />;
    case 'wave':
      return <Music2 className={className} />;
    case 'shield':
      return <ShieldCheck className={className} />;
    case 'cloud':
      return <Cloud className={className} />;
    case 'spark':
      return <Trophy className={className} />;
    case 'frame':
      return <Layers className={className} />;
    case 'launcher':
      return <Smartphone className={className} />;
    case 'archive':
      return <Archive className={className} />;
    case 'doc':
      return <FileText className={className} />;
    default:
      return <Layers className={className} />;
  }
}

export function FileAppIcon({
  style,
  iconImage,
  title,
  format,
  size = 'md',
}: {
  style: FileIconStyle;
  iconImage?: string;
  title: string;
  format?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const cfg = ICON_STYLE_CONFIG[style] || ICON_STYLE_CONFIG.cut;
  const dims =
    size === 'sm'
      ? 'h-12 w-12 rounded-2xl'
      : size === 'md'
      ? 'h-20 w-20 rounded-[22px]'
      : size === 'lg'
      ? 'h-24 w-24 rounded-[26px]'
      : 'h-28 w-28 rounded-[30px]';
  const iconDims =
    size === 'sm' ? 'h-5 w-5' : size === 'md' ? 'h-9 w-9' : size === 'lg' ? 'h-11 w-11' : 'h-12 w-12';

  if (iconImage) {
    return (
      <div className={`${dims} relative overflow-hidden bg-gradient-to-br ${cfg.gradient} shadow-sm shrink-0`}>
        <img
          src={iconImage}
          alt={title}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={`${dims} relative flex flex-col items-center justify-center bg-gradient-to-br ${cfg.gradient} shadow-md ring-1 ${cfg.ring} shrink-0 overflow-hidden`}
      aria-hidden="true"
    >
      <div className="pointer-events-none absolute -top-4 -right-4 h-16 w-16 rounded-full bg-white/15 blur-sm" />
      <div className="pointer-events-none absolute -bottom-5 -left-5 h-16 w-16 rounded-full bg-black/20 blur-sm" />
      {renderVectorGlyph(style, `${iconDims} ${cfg.iconColor} relative z-10`)}
      {size !== 'sm' && format && (
        <span className="relative z-10 mt-1 text-[10px] font-semibold tracking-wider text-white/85">
          {format.slice(0, 6)}
        </span>
      )}
    </div>
  );
}

export function FileFeatureBanner({
  style,
  bannerImage,
  iconImage,
  title,
  format,
  sizeLabel,
  version,
}: {
  style: FileIconStyle;
  bannerImage?: string;
  iconImage?: string;
  title: string;
  format: string;
  sizeLabel: string;
  version: string;
}) {
  const cfg = ICON_STYLE_CONFIG[style] || ICON_STYLE_CONFIG.cut;

  if (bannerImage) {
    return (
      <div className="relative w-full aspect-[16/7] min-h-[180px] max-h-[280px] overflow-hidden rounded-3xl bg-slate-200 dark:bg-slate-800">
        <img
          src={bannerImage}
          alt={`${title} banner`}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
      </div>
    );
  }

  return (
    <div
      className={`relative w-full min-h-[170px] overflow-hidden rounded-3xl bg-gradient-to-br ${cfg.bannerGradient} p-6 sm:p-8 flex items-center justify-between gap-6`}
    >
      <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-emerald-400/20 blur-2xl" />
      <div className="pointer-events-none absolute left-1/3 -bottom-16 h-44 w-44 rounded-full bg-sky-400/20 blur-2xl" />
      <div className="relative z-10 max-w-lg">
        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 mb-1.5">
          {format} · {sizeLabel} · v{version}
        </p>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight text-balance">
          {title}
        </h2>
      </div>
      <div className="relative z-10 shrink-0 hidden sm:block">
        <FileAppIcon style={style} iconImage={iconImage} title={title} format={format} size="xl" />
      </div>
    </div>
  );
}
