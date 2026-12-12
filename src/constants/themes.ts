import type { GameTheme } from '@/types/game';

export interface ThemeDefinition {
  id: GameTheme;
  nameKey: string;
  descriptionKey: string;
  previewGradient: string;
  tableSurfaceClass: string;
  accentHex: string;
  isDark: boolean;
}

export const GAME_THEMES: Record<GameTheme, ThemeDefinition> = {
  modern: {
    id: 'modern',
    nameKey: 'themes.modern.name',
    descriptionKey: 'themes.modern.description',
    previewGradient: 'linear-gradient(135deg, #0b1120 0%, #172554 55%, #1e1b4b 100%)',
    tableSurfaceClass: 'theme-table-modern',
    accentHex: '#F59E0B',
    isDark: true,
  },
  classroom: {
    id: 'classroom',
    nameKey: 'themes.classroom.name',
    descriptionKey: 'themes.classroom.description',
    previewGradient: 'linear-gradient(135deg, #5c3a21 0%, #8b5a2b 60%, #a47148 100%)',
    tableSurfaceClass: 'theme-table-classroom',
    accentHex: '#D97706',
    isDark: false,
  },
  notebook: {
    id: 'notebook',
    nameKey: 'themes.notebook.name',
    descriptionKey: 'themes.notebook.description',
    previewGradient: 'linear-gradient(135deg, #fefcf5 0%, #f5efe0 100%)',
    tableSurfaceClass: 'theme-table-notebook',
    accentHex: '#2563EB',
    isDark: false,
  },
  kerala: {
    id: 'kerala',
    nameKey: 'themes.kerala.name',
    descriptionKey: 'themes.kerala.description',
    previewGradient: 'linear-gradient(135deg, #5c1916 0%, #7c2d12 55%, #14532d 100%)',
    tableSurfaceClass: 'theme-table-kerala',
    accentHex: '#EAB308',
    isDark: true,
  },
  palace: {
    id: 'palace',
    nameKey: 'themes.palace.name',
    descriptionKey: 'themes.palace.description',
    previewGradient: 'linear-gradient(135deg, #3b0722 0%, #064e3b 65%, #1f2937 100%)',
    tableSurfaceClass: 'theme-table-palace',
    accentHex: '#FBBF24',
    isDark: true,
  },
};

export const THEME_LIST: ThemeDefinition[] = [
  GAME_THEMES.modern,
  GAME_THEMES.classroom,
  GAME_THEMES.notebook,
  GAME_THEMES.kerala,
  GAME_THEMES.palace,
];
