export type Language = 'en' | 'gu';

export type NavTab =
  | 'home'
  | 'add'
  | 'results'
  | 'settings'
  | 'history';

export type ProjectReportType = 'complete' | 'aluminium' | 'glass';

export type MeasurementMode = 'inch_dora' | 'point';

export type PointPrecision = 'auto' | 'fixed2' | 'fixed3';

export interface MeasurementSettings {
  mode: MeasurementMode;
  pointPrecision: PointPrecision;
}

export type CutOrientation = 'width' | 'height' | 'both';

export type BuiltinComponentCategory =
  | 'glass'
  | 'frame'
  | 'shutter_pipe'
  | 'mullion'
  | 'top_bottom_garedi'
  | 'handle'
  | 'slim_pipe'
  | 'samoshu_slim'
  | 'interlock_pipe'
  | 'interlock_patti'
  | 'interlock'
  | 'custom';

export type ComponentCategory = BuiltinComponentCategory | (string & {});

export interface ComponentTypeOption {
  id: string;
  labelEn: string;
  labelGu: string;
  isGlass?: boolean;
}

export interface ProfileFormula {
  id: string;
  category: ComponentCategory;
  name: string;
  /** Whether this cut is used along Width (W), Height (H), or W × H (Glass) */
  orientation?: CutOrientation;
  /** Cutting size formula for linear profiles, or Width formula for Glass */
  sizeFormula: string;
  /** Height formula (used specifically for Glass components) */
  heightFormula?: string;
  /** Quantity per single window formula */
  qtyFormula: string;
}

export interface WindowSubCategory {
  id: string;
  name: string;
  description?: string;
  components: ProfileFormula[];
}

export interface WindowSystem {
  id: string;
  name: string;
  description?: string;
  subCategories: WindowSubCategory[];
  /** Legacy compatibility for older saved snapshots */
  components?: ProfileFormula[];
  updatedAt: number;
}

export interface WindowEntry {
  id: string;
  name: string;
  systemId: string;
  subCategoryId?: string;
  /** Width in 1/16-inch integer units */
  widthUnits: number;
  /** Height in 1/16-inch integer units */
  heightUnits: number;
  qty: number;
}

export interface ActiveProject {
  name: string;
  entries: WindowEntry[];
  updatedAt: number;
}

export interface ProjectRecord {
  id: string;
  name: string;
  entries: WindowEntry[];
  createdAt: number;
  updatedAt: number;
}

export interface CalculatedComponentItem {
  formulaId: string;
  category: ComponentCategory;
  name: string;
  orientation: CutOrientation;
  /** For linear profiles: cutting length in 1/16" units. For glass: width in 1/16" units */
  sizeUnits: number;
  /** For glass only: height in 1/16" units */
  heightUnits?: number;
  perWindowQty: number;
  totalQty: number;
  error?: string;
}

export interface CalculatedWindowResult {
  entry: WindowEntry;
  system: WindowSystem | null;
  subCategory: WindowSubCategory | null;
  items: CalculatedComponentItem[];
  hasError: boolean;
}

export interface WindowRef {
  name: string;
  qty: number;
}

export interface CombinedLinearSummaryRow {
  key: string;
  systemName: string;
  category: ComponentCategory;
  componentName: string;
  orientation: CutOrientation;
  sizeUnits: number;
  totalPieces: number;
  totalRunningLengthUnits: number;
  windowRefs: WindowRef[];
}

export interface CombinedGlassSummaryRow {
  key: string;
  systemName: string;
  componentName: string;
  widthUnits: number;
  heightUnits: number;
  totalPieces: number;
  totalSqFt: number;
  windowRefs: WindowRef[];
}

export interface ProjectProfileCombinedRow {
  key: string;
  profileCode: string;
  profileName: string;
  seriesName: string;
  category: ComponentCategory;
  totalPieces: number;
  totalLengthUnits: number;
  totalLengthMeters: number;
  windowRefs: WindowRef[];
}

export interface ProjectProfileCutRow {
  key: string;
  profileCode: string;
  profileName: string;
  seriesName: string;
  category: ComponentCategory;
  orientation: CutOrientation;
  sizeUnits: number;
  requiredLengthMeters: number;
  totalPieces: number;
  totalLengthUnits: number;
  totalLengthMeters: number;
  windowRefs: WindowRef[];
}

export interface ProjectGlassRow {
  key: string;
  seriesName: string;
  componentName: string;
  widthUnits: number;
  heightUnits: number;
  widthMeters: number;
  heightMeters: number;
  totalPieces: number;
  totalSqFt: number;
  totalSqMeters: number;
  windowRefs: WindowRef[];
}

export interface ProjectComponentsSummary {
  totalWindowUnits: number;
  totalWindowEntries: number;
  totalProfilePieces: number;
  totalProfileLengthUnits: number;
  totalProfileLengthMeters: number;
  totalGlassPieces: number;
  totalGlassSqFt: number;
  totalGlassSqMeters: number;
  combinedProfiles: ProjectProfileCombinedRow[];
  profileCuts: ProjectProfileCutRow[];
  glassRows: ProjectGlassRow[];
  windows: CalculatedWindowResult[];
  hasError: boolean;
}

export interface HistoryRecord {
  id: string;
  projectName: string;
  savedAt: number;
  entries: WindowEntry[];
  /** Snapshot of systems used so historical results remain accurate even if formulas change later */
  systemsSnapshot: WindowSystem[];
}

export interface SettingsBackupPayload {
  app: 'MANAS_WINDOW_SETTINGS';
  version: 1;
  exportedAt: number;
  systems: WindowSystem[];
  componentTypes: ComponentTypeOption[];
  measurementSettings: MeasurementSettings;
  language: Language;
}

export interface GitHubBackupConfig {
  username: string;
  repo: string;
  filePath: string;
  branch: string;
}
