import {
  BookOpen,
  Briefcase,
  Camera,
  Clapperboard,
  Coffee,
  Compass,
  GraduationCap,
  HeartPulse,
  Home,
  ListChecks,
  MessageCircle,
  Music,
  Palette,
  Plane,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Wallet,
  Wrench,
  Bot,
  Gamepad2,
  Baby,
  Leaf,
  Code2,
  type LucideIcon,
} from 'lucide-react';

/** Curated icon set for categories (admins pick by name). */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  'list-checks': ListChecks,
  wallet: Wallet,
  'graduation-cap': GraduationCap,
  'heart-pulse': HeartPulse,
  plane: Plane,
  coffee: Coffee,
  'message-circle': MessageCircle,
  palette: Palette,
  clapperboard: Clapperboard,
  wrench: Wrench,
  briefcase: Briefcase,
  'shield-check': ShieldCheck,
  'book-open': BookOpen,
  camera: Camera,
  music: Music,
  home: Home,
  'shopping-bag': ShoppingBag,
  sparkles: Sparkles,
  bot: Bot,
  'gamepad-2': Gamepad2,
  baby: Baby,
  leaf: Leaf,
  'code-2': Code2,
  compass: Compass,
};

export const CATEGORY_ICON_NAMES = Object.keys(CATEGORY_ICONS);

export function CategoryIcon({ icon, className }: { icon: string | null; className?: string }) {
  if (icon && /^https?:\/\//.test(icon)) {
    // eslint-disable-next-line @next/next/no-img-element -- admin-uploaded icon, tiny and decorative
    return <img src={icon} alt="" className={className} loading="lazy" />;
  }
  const Icon = (icon && CATEGORY_ICONS[icon]) || Compass;
  return <Icon className={className} aria-hidden />;
}
