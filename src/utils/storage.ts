import { getDefaultWindowSystems } from '../data/defaultSystems';
import {
  ActiveProject,
  ComponentTypeOption,
  GitHubBackupConfig,
  HistoryRecord,
  Language,
  MeasurementSettings,
  ProjectRecord,
  SettingsBackupPayload,
  WindowSystem,
} from '../types/window';

const KEYS = {
  SYSTEMS: 'manas_wc_systems_v1',
  COMPONENT_TYPES: 'manas_wc_component_types_v1',
  PROJECT: 'manas_wc_active_project_v1',
  PROJECTS: 'manas_wc_projects_v1',
  ACTIVE_PROJECT_ID: 'manas_wc_active_project_id_v1',
  HISTORY: 'manas_wc_history_v1',
  LANG: 'manas_wc_lang_v1',
  MEASUREMENT: 'manas_wc_measurement_settings_v1',
  GITHUB_CONFIG: 'manas_wc_github_config_v1',
};

export function getDefaultMeasurementSettings(): MeasurementSettings {
  return {
    mode: 'inch_dora',
    pointPrecision: 'auto',
  };
}

export function loadMeasurementSettings(): MeasurementSettings {
  try {
    const raw = localStorage.getItem(KEYS.MEASUREMENT);
    if (!raw) return getDefaultMeasurementSettings();
    const parsed = JSON.parse(raw);
    const mode = parsed?.mode === 'point' ? 'point' : 'inch_dora';
    const pointPrecision =
      parsed?.pointPrecision === 'fixed2' || parsed?.pointPrecision === 'fixed3'
        ? parsed.pointPrecision
        : 'auto';
    return { mode, pointPrecision };
  } catch {
    return getDefaultMeasurementSettings();
  }
}

export function saveMeasurementSettings(settings: MeasurementSettings): void {
  try {
    localStorage.setItem(KEYS.MEASUREMENT, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function getDefaultComponentTypes(): ComponentTypeOption[] {
  return [
    { id: 'glass', labelEn: 'Glass', labelGu: 'ગ્લાસ (કાચ)', isGlass: true },
    { id: 'frame', labelEn: 'Frame', labelGu: 'ફ્રેમ' },
    { id: 'shutter_pipe', labelEn: 'Shutter', labelGu: 'શટર' },
    { id: 'mullion', labelEn: 'Mullion', labelGu: 'મુલિયન' },
    { id: 'top_bottom_garedi', labelEn: 'Top Bottom Garedi', labelGu: 'ટોપ બોટમ ગરેડી' },
    { id: 'handle', labelEn: 'Handle', labelGu: 'હેન્ડલ' },
    { id: 'slim_pipe', labelEn: 'Slim Pipe', labelGu: 'સ્લિમ પાઇપ' },
    { id: 'samoshu_slim', labelEn: 'Samoshu Slim', labelGu: 'સમોસું સ્લિમ' },
    { id: 'interlock_pipe', labelEn: 'Interlock Pipe', labelGu: 'ઇન્ટરલોક પાઇપ' },
    { id: 'interlock_patti', labelEn: 'Interlock Patti', labelGu: 'ઇન્ટરલોક પટ્ટી' },
    { id: 'custom', labelEn: 'Custom', labelGu: 'કસ્ટમ' },
  ];
}

export function loadComponentTypes(): ComponentTypeOption[] {
  try {
    const raw = localStorage.getItem(KEYS.COMPONENT_TYPES);
    if (!raw) {
      const defaults = getDefaultComponentTypes();
      saveComponentTypes(defaults);
      return defaults;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    const defaults = getDefaultComponentTypes();
    saveComponentTypes(defaults);
    return defaults;
  } catch {
    return getDefaultComponentTypes();
  }
}

export function saveComponentTypes(types: ComponentTypeOption[]): void {
  try {
    localStorage.setItem(KEYS.COMPONENT_TYPES, JSON.stringify(types));
  } catch {
    // ignore
  }
}

export function loadLanguage(): Language {
  try {
    const val = localStorage.getItem(KEYS.LANG);
    return val === 'gu' ? 'gu' : 'en';
  } catch {
    return 'en';
  }
}

export function saveLanguage(lang: Language): void {
  try {
    localStorage.setItem(KEYS.LANG, lang);
  } catch {
    // ignore storage quota errors
  }
}

function normalizeComponents(components: WindowSystem['components'] = []) {
  return components.map((comp) => {
    const category =
      comp.category === 'interlock' ? 'interlock_pipe' : comp.category;
    const inferredOrientation =
      comp.orientation ||
      (category === 'glass'
        ? 'both'
        : /\bH\b/i.test(comp.sizeFormula) && !/\bW\b/i.test(comp.sizeFormula)
          ? 'height'
          : 'width');
    return {
      ...comp,
      category,
      orientation: inferredOrientation,
    };
  });
}

export function normalizeWindowSystems(rawSystems: WindowSystem[]): WindowSystem[] {
  const defaultsMap = new Map(getDefaultWindowSystems().map((d) => [d.id, d]));

  return rawSystems.map((sys) => {
    if (Array.isArray(sys.subCategories) && sys.subCategories.length > 0) {
      return {
        ...sys,
        subCategories: sys.subCategories.map((sc) => ({
          ...sc,
          components: normalizeComponents(sc.components),
        })),
      };
    }

    // Legacy migration: wrap flat components into a sub-category, and append default sub-categories if known
    const legacyComps = normalizeComponents(sys.components || []);
    const defaultMatch = defaultsMap.get(sys.id);
    if (defaultMatch) {
      return {
        ...sys,
        name: defaultMatch.name,
        subCategories: [
          {
            id: `${sys.id}_custom_legacy`,
            name: defaultMatch.subCategories[0]?.name || 'Standard',
            components:
              legacyComps.length > 0
                ? legacyComps
                : defaultMatch.subCategories[0].components,
          },
          ...defaultMatch.subCategories.slice(1),
        ],
      };
    }

    return {
      ...sys,
      subCategories: [
        {
          id: `${sys.id}_default`,
          name: 'Standard',
          components: legacyComps,
        },
      ],
    };
  });
}

export function loadWindowSystems(): WindowSystem[] {
  try {
    const raw = localStorage.getItem(KEYS.SYSTEMS);
    if (!raw) {
      const defaults = getDefaultWindowSystems();
      saveWindowSystems(defaults);
      return defaults;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const normalized = normalizeWindowSystems(parsed as WindowSystem[]);
      return normalized;
    }
    const defaults = getDefaultWindowSystems();
    saveWindowSystems(defaults);
    return defaults;
  } catch {
    return getDefaultWindowSystems();
  }
}

export function saveWindowSystems(systems: WindowSystem[]): void {
  try {
    localStorage.setItem(KEYS.SYSTEMS, JSON.stringify(systems));
  } catch {
    // ignore
  }
}

export function loadActiveProject(): ActiveProject {
  try {
    const raw = localStorage.getItem(KEYS.PROJECT);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.entries)) {
        return parsed;
      }
    }
  } catch {
    // fallback
  }
  return {
    name: 'Project 01',
    entries: [],
    updatedAt: Date.now(),
  };
}

export function saveActiveProject(project: ActiveProject): void {
  try {
    localStorage.setItem(KEYS.PROJECT, JSON.stringify(project));
  } catch {
    // ignore
  }
}

export function loadProjects(): {
  projects: ProjectRecord[];
  activeProjectId: string;
} {
  try {
    const raw = localStorage.getItem(KEYS.PROJECTS);
    const savedActiveId = localStorage.getItem(KEYS.ACTIVE_PROJECT_ID) || '';
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const sanitized: ProjectRecord[] = parsed
          .filter((p) => p && typeof p.id === 'string' && Array.isArray(p.entries))
          .map((p) => ({
            id: p.id,
            name: typeof p.name === 'string' && p.name.trim() ? p.name : 'Project 01',
            entries: p.entries,
            createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
            updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : Date.now(),
          }));
        const matchedActive =
          sanitized.find((p) => p.id === savedActiveId)?.id ||
          sanitized[0]?.id ||
          '';
        return { projects: sanitized, activeProjectId: matchedActive };
      }
    }
  } catch {
    // fallback to migrating active project
  }

  const legacy = loadActiveProject();
  if (Array.isArray(legacy.entries) && legacy.entries.length > 0) {
    const now = Date.now();
    const migrated: ProjectRecord = {
      id: `proj_${now}`,
      name: legacy.name?.trim() || 'Project 01',
      entries: legacy.entries,
      createdAt: legacy.updatedAt || now,
      updatedAt: legacy.updatedAt || now,
    };
    saveProjects([migrated]);
    saveActiveProjectId(migrated.id);
    return { projects: [migrated], activeProjectId: migrated.id };
  }

  saveProjects([]);
  saveActiveProjectId('');
  return { projects: [], activeProjectId: '' };
}

export function saveProjects(projects: ProjectRecord[]): void {
  try {
    localStorage.setItem(KEYS.PROJECTS, JSON.stringify(projects));
  } catch {
    // ignore
  }
}

export function saveActiveProjectId(id: string): void {
  try {
    localStorage.setItem(KEYS.ACTIVE_PROJECT_ID, id);
  } catch {
    // ignore
  }
}

export function loadHistory(): HistoryRecord[] {
  try {
    const raw = localStorage.getItem(KEYS.HISTORY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback
  }
  return [];
}

export function saveHistory(history: HistoryRecord[]): void {
  try {
    localStorage.setItem(KEYS.HISTORY, JSON.stringify(history));
  } catch {
    // ignore
  }
}

export interface BackupPayload {
  app: 'MANAS_WINDOW_CALCULATOR';
  version: 1;
  exportedAt: number;
  systems: WindowSystem[];
  componentTypes?: ComponentTypeOption[];
  measurementSettings?: MeasurementSettings;
  activeProject: ActiveProject;
  projects?: ProjectRecord[];
  activeProjectId?: string;
  history: HistoryRecord[];
  language: Language;
}

export function createBackupPayload(
  systems: WindowSystem[],
  activeProject: ActiveProject,
  history: HistoryRecord[],
  language: Language,
  componentTypes?: ComponentTypeOption[],
  measurementSettings?: MeasurementSettings,
  projects?: ProjectRecord[],
  activeProjectId?: string
): BackupPayload {
  return {
    app: 'MANAS_WINDOW_CALCULATOR',
    version: 1,
    exportedAt: Date.now(),
    systems,
    componentTypes,
    measurementSettings,
    activeProject,
    projects,
    activeProjectId,
    history,
    language,
  };
}

export function parseBackupPayload(jsonText: string): BackupPayload | null {
  try {
    const data = JSON.parse(jsonText);
    if (
      !data ||
      data.app !== 'MANAS_WINDOW_CALCULATOR' ||
      !Array.isArray(data.systems) ||
      !data.activeProject ||
      !Array.isArray(data.activeProject.entries) ||
      !Array.isArray(data.history)
    ) {
      return null;
    }
    return data as BackupPayload;
  } catch {
    return null;
  }
}

export const SETTINGS_BACKUP_FILENAME = 'MANAS_Window_Settings_Backup.json';

export function getDefaultGitHubBackupConfig(): GitHubBackupConfig {
  return {
    username: '',
    repo: '',
    filePath: SETTINGS_BACKUP_FILENAME,
    branch: 'main',
  };
}

export function loadGitHubBackupConfig(): GitHubBackupConfig {
  const defaults = getDefaultGitHubBackupConfig();
  try {
    const raw = localStorage.getItem(KEYS.GITHUB_CONFIG);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;
    return {
      username: typeof parsed.username === 'string' ? parsed.username.trim() : '',
      repo: typeof parsed.repo === 'string' ? parsed.repo.trim() : '',
      filePath:
        typeof parsed.filePath === 'string' && parsed.filePath.trim()
          ? parsed.filePath.trim().replace(/^\/+/, '')
          : SETTINGS_BACKUP_FILENAME,
      branch:
        typeof parsed.branch === 'string' && parsed.branch.trim()
          ? parsed.branch.trim()
          : 'main',
    };
  } catch {
    return defaults;
  }
}

export function saveGitHubBackupConfig(config: GitHubBackupConfig): void {
  try {
    localStorage.setItem(KEYS.GITHUB_CONFIG, JSON.stringify(config));
  } catch {
    // ignore
  }
}

/**
 * Exports ONLY configurable application settings.
 * Never includes projects, party details, window entries, cutting summaries, or GitHub credentials.
 */
export function createSettingsBackupPayload(
  systems: WindowSystem[],
  componentTypes: ComponentTypeOption[],
  measurementSettings: MeasurementSettings,
  language: Language
): SettingsBackupPayload {
  return {
    app: 'MANAS_WINDOW_SETTINGS',
    version: 1,
    exportedAt: Date.now(),
    systems: JSON.parse(JSON.stringify(systems)),
    componentTypes: JSON.parse(JSON.stringify(componentTypes)),
    measurementSettings: {
      mode: measurementSettings.mode === 'point' ? 'point' : 'inch_dora',
      pointPrecision:
        measurementSettings.pointPrecision === 'fixed2' ||
        measurementSettings.pointPrecision === 'fixed3'
          ? measurementSettings.pointPrecision
          : 'auto',
    },
    language: language === 'gu' ? 'gu' : 'en',
  };
}

function isValidComponentFormula(comp: unknown): boolean {
  if (!comp || typeof comp !== 'object' || Array.isArray(comp)) return false;
  const c = comp as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    c.id.trim().length > 0 &&
    typeof c.category === 'string' &&
    c.category.trim().length > 0 &&
    typeof c.name === 'string' &&
    typeof c.sizeFormula === 'string' &&
    typeof c.qtyFormula === 'string'
  );
}

function isValidWindowSystem(sys: unknown): boolean {
  if (!sys || typeof sys !== 'object' || Array.isArray(sys)) return false;
  const s = sys as Record<string, unknown>;
  if (typeof s.id !== 'string' || !s.id.trim()) return false;
  if (typeof s.name !== 'string' || !s.name.trim()) return false;

  if (Array.isArray(s.subCategories) && s.subCategories.length > 0) {
    return s.subCategories.every((sc) => {
      if (!sc || typeof sc !== 'object' || Array.isArray(sc)) return false;
      const sub = sc as Record<string, unknown>;
      return (
        typeof sub.id === 'string' &&
        sub.id.trim().length > 0 &&
        typeof sub.name === 'string' &&
        sub.name.trim().length > 0 &&
        Array.isArray(sub.components) &&
        sub.components.every(isValidComponentFormula)
      );
    });
  }

  if (Array.isArray(s.components)) {
    return s.components.every(isValidComponentFormula);
  }

  return false;
}

export function parseSettingsBackupPayload(
  input: string | unknown
): SettingsBackupPayload | null {
  try {
    const data =
      typeof input === 'string' ? (JSON.parse(input) as unknown) : input;
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    const obj = data as Record<string, unknown>;

    if (obj.app !== 'MANAS_WINDOW_SETTINGS' || obj.version !== 1) {
      return null;
    }

    if (
      !Array.isArray(obj.systems) ||
      obj.systems.length === 0 ||
      !obj.systems.every(isValidWindowSystem)
    ) {
      return null;
    }

    if (
      !Array.isArray(obj.componentTypes) ||
      obj.componentTypes.length === 0 ||
      !obj.componentTypes.every((ct) => {
        if (!ct || typeof ct !== 'object' || Array.isArray(ct)) return false;
        const item = ct as Record<string, unknown>;
        return (
          typeof item.id === 'string' &&
          item.id.trim().length > 0 &&
          typeof item.labelEn === 'string' &&
          typeof item.labelGu === 'string'
        );
      })
    ) {
      return null;
    }

    const ms = obj.measurementSettings as Record<string, unknown> | undefined;
    if (
      !ms ||
      (ms.mode !== 'inch_dora' && ms.mode !== 'point') ||
      (ms.pointPrecision !== 'auto' &&
        ms.pointPrecision !== 'fixed2' &&
        ms.pointPrecision !== 'fixed3')
    ) {
      return null;
    }

    if (obj.language !== 'en' && obj.language !== 'gu') {
      return null;
    }

    return {
      app: 'MANAS_WINDOW_SETTINGS',
      version: 1,
      exportedAt:
        typeof obj.exportedAt === 'number' && Number.isFinite(obj.exportedAt)
          ? obj.exportedAt
          : Date.now(),
      systems: normalizeWindowSystems(obj.systems as WindowSystem[]),
      componentTypes: obj.componentTypes as ComponentTypeOption[],
      measurementSettings: {
        mode: ms.mode,
        pointPrecision: ms.pointPrecision,
      },
      language: obj.language,
    };
  } catch {
    return null;
  }
}
