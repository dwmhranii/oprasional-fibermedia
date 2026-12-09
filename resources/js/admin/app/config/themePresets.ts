export type AdminThemeId = 'cobalt' | 'emerald' | 'amber' | 'ruby' | 'violet' | 'slate';

export interface AdminThemePreset {
  id: AdminThemeId;
  name: string;
  subtitle: string;
  swatchHex: string;
  primaryAccent: string;
  sidebarBg: string;
  sidebarBorder: string;
  headerBg: string;
  headerBorder: string;
  activeItemClass: string;
  activeGradient?: string;
  indicatorColor: string;
}

export const ADMIN_THEME_PRESETS: AdminThemePreset[] = [
  {
    id: 'cobalt',
    name: 'Biru Bahari',
    subtitle: 'Biru Telekomunikasi Carrier',
    swatchHex: '#1d4ed8',
    primaryAccent: '#38bdf8',
    sidebarBg: '#071527',
    sidebarBorder: 'rgba(59, 130, 246, 0.22)',
    headerBg: '#0b1e38',
    headerBorder: 'rgba(59, 130, 246, 0.28)',
    activeItemClass: 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-500/25',
    activeGradient: 'from-blue-600 to-indigo-600',
    indicatorColor: '#38bdf8',
  },
  {
    id: 'emerald',
    name: 'Hijau Zamrud',
    subtitle: 'Hijau Sinyal Optik GPON',
    swatchHex: '#059669',
    primaryAccent: '#34d399',
    sidebarBg: '#021f17',
    sidebarBorder: 'rgba(16, 185, 129, 0.22)',
    headerBg: '#052e22',
    headerBorder: 'rgba(16, 185, 129, 0.28)',
    activeItemClass: 'bg-emerald-600 text-white font-semibold shadow-md shadow-emerald-500/25',
    activeGradient: 'from-emerald-600 to-teal-600',
    indicatorColor: '#34d399',
  },
  {
    id: 'amber',
    name: 'Oranye Fibermedia',
    subtitle: 'Identitas Oranye Fibermedia',
    swatchHex: '#ea580c',
    primaryAccent: '#fbbf24',
    sidebarBg: '#1a110a',
    sidebarBorder: 'rgba(249, 115, 22, 0.22)',
    headerBg: '#27180e',
    headerBorder: 'rgba(249, 115, 22, 0.28)',
    activeItemClass: 'bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950 font-bold shadow-md shadow-orange-500/25',
    activeGradient: 'from-orange-500 to-amber-500',
    indicatorColor: '#f97316',
  },
  {
    id: 'ruby',
    name: 'Merah Ruby',
    subtitle: 'Merah Laser Presisi Optik',
    swatchHex: '#dc2626',
    primaryAccent: '#f87171',
    sidebarBg: '#1f0710',
    sidebarBorder: 'rgba(239, 68, 68, 0.22)',
    headerBg: '#2f0d1a',
    headerBorder: 'rgba(239, 68, 68, 0.28)',
    activeItemClass: 'bg-rose-600 text-white font-semibold shadow-md shadow-rose-500/25',
    activeGradient: 'from-red-600 to-rose-600',
    indicatorColor: '#fb7185',
  },
  {
    id: 'violet',
    name: 'Ungu Spektrum',
    subtitle: 'Ungu Spektrum Backbone Inti',
    swatchHex: '#7c3aed',
    primaryAccent: '#c084fc',
    sidebarBg: '#130724',
    sidebarBorder: 'rgba(139, 92, 246, 0.22)',
    headerBg: '#200d3a',
    headerBorder: 'rgba(139, 92, 246, 0.28)',
    activeItemClass: 'bg-purple-600 text-white font-semibold shadow-md shadow-purple-500/25',
    activeGradient: 'from-purple-600 to-violet-600',
    indicatorColor: '#c084fc',
  },
  {
    id: 'slate',
    name: 'Slate Obsidian',
    subtitle: 'Hitam Abu Eksekutif',
    swatchHex: '#475569',
    primaryAccent: '#38bdf8',
    sidebarBg: '#0f172a',
    sidebarBorder: 'rgba(51, 65, 85, 0.45)',
    headerBg: '#1e293b',
    headerBorder: 'rgba(51, 65, 85, 0.55)',
    activeItemClass: 'bg-sky-600 text-white font-semibold shadow-md shadow-sky-500/25',
    activeGradient: 'from-slate-700 to-slate-800',
    indicatorColor: '#38bdf8',
  },
];

export const DEFAULT_ADMIN_THEME: AdminThemeId = 'cobalt';

export const getSavedAdminTheme = (): AdminThemePreset => {
  try {
    const saved = localStorage.getItem('fm-admin:sidebar_theme') as AdminThemeId;
    const found = ADMIN_THEME_PRESETS.find((p) => p.id === saved);
    if (found) return found;
  } catch {}
  return ADMIN_THEME_PRESETS[0]; // default 'cobalt'
};

export const saveAdminTheme = (id: AdminThemeId): AdminThemePreset => {
  const found = ADMIN_THEME_PRESETS.find((p) => p.id === id) || ADMIN_THEME_PRESETS[0];
  try {
    localStorage.setItem('fm-admin:sidebar_theme', found.id);
    window.dispatchEvent(new CustomEvent('fm-admin:theme-changed', { detail: found.id }));
  } catch {}
  return found;
};
