import { useEffect, useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  History,
  Home,
  Languages,
  PlusSquare,
  Sliders,
} from 'lucide-react';
import { AddWindowView } from './components/AddWindowView';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import { InchDoraKeyboard } from './components/InchDoraKeyboard';
import { ResultsView } from './components/ResultsView';
import { WindowSettingsView } from './components/WindowSettingsView';
import { MANAS_LOGO_SRC } from './constants/branding';
import { getDefaultWindowSystems } from './data/defaultSystems';
import { TRANSLATIONS } from './i18n/translations';
import {
  ActiveProject,
  ComponentTypeOption,
  HistoryRecord,
  Language,
  MeasurementSettings,
  NavTab,
  ProjectRecord,
  SettingsBackupPayload,
  WindowEntry,
  WindowSystem,
} from './types/window';
import { getNextWindowNumber } from './utils/formulaEngine';
import {
  BackupPayload,
  getDefaultComponentTypes,
  loadComponentTypes,
  loadHistory,
  loadLanguage,
  loadMeasurementSettings,
  loadProjects,
  loadWindowSystems,
  normalizeWindowSystems,
  saveActiveProject,
  saveActiveProjectId,
  saveComponentTypes,
  saveHistory,
  saveLanguage,
  saveMeasurementSettings,
  saveProjects,
  saveWindowSystems,
} from './utils/storage';

interface KeyboardSession {
  isOpen: boolean;
  fieldLabel: string;
  initialUnits: number;
  onConfirm: (units: number) => void;
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => loadLanguage());
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [systems, setSystems] = useState<WindowSystem[]>(() =>
    loadWindowSystems()
  );
  const [componentTypes, setComponentTypes] = useState<ComponentTypeOption[]>(
    () => loadComponentTypes()
  );

  const [{ projects: initialProjects, activeProjectId: initialActiveId }] =
    useState(() => loadProjects());

  const [projects, setProjects] = useState<ProjectRecord[]>(initialProjects);
  const [activeProjectId, setActiveProjectId] =
    useState<string>(initialActiveId);

  const [history, setHistory] = useState<HistoryRecord[]>(() => loadHistory());
  const [measurementSettings, setMeasurementSettings] =
    useState<MeasurementSettings>(() => loadMeasurementSettings());

  const [keyboard, setKeyboard] = useState<KeyboardSession>({
    isOpen: false,
    fieldLabel: '',
    initialUnits: 0,
    onConfirm: () => {},
  });

  const activeProjectRecord = useMemo<ProjectRecord | null>(() => {
    if (!activeProjectId) return null;
    return projects.find((p) => p.id === activeProjectId) || null;
  }, [projects, activeProjectId]);

  const project: ActiveProject = useMemo(
    () =>
      activeProjectRecord
        ? {
            name: activeProjectRecord.name,
            entries: activeProjectRecord.entries,
            updatedAt: activeProjectRecord.updatedAt,
          }
        : {
            name: '',
            entries: [],
            updatedAt: Date.now(),
          },
    [activeProjectRecord]
  );

  useEffect(() => {
    saveLanguage(lang);
    document.documentElement.lang = lang === 'gu' ? 'gu' : 'en';
  }, [lang]);

  useEffect(() => {
    saveWindowSystems(systems);
  }, [systems]);

  useEffect(() => {
    saveComponentTypes(componentTypes);
  }, [componentTypes]);

  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  useEffect(() => {
    saveActiveProjectId(activeProjectRecord?.id || '');
    saveActiveProject({
      name: activeProjectRecord?.name || '',
      entries: activeProjectRecord?.entries || [],
      updatedAt: activeProjectRecord?.updatedAt || Date.now(),
    });
  }, [activeProjectRecord]);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  useEffect(() => {
    saveMeasurementSettings(measurementSettings);
  }, [measurementSettings]);

  const t = TRANSLATIONS[lang];

  const openKeyboard = (
    fieldLabel: string,
    initialUnits: number,
    onConfirm: (units: number) => void
  ) => {
    setKeyboard({
      isOpen: true,
      fieldLabel,
      initialUnits,
      onConfirm,
    });
  };

  // Helper to update ONLY the target project (strict project isolation)
  const mutateProjectById = (
    targetId: string,
    updater: (proj: ProjectRecord) => ProjectRecord
  ) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === targetId ? updater(p) : p))
    );
  };

  // Project CRUD handlers
  const handleCreateProject = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const now = Date.now();
    const created: ProjectRecord = {
      id: `proj_${now}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      entries: [],
      createdAt: now,
      updatedAt: now,
    };
    setProjects((prev) => [created, ...prev]);
    setActiveProjectId(created.id);
  };

  const handleRenameProject = (id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    mutateProjectById(id, (p) => ({
      ...p,
      name: trimmed,
      updatedAt: Date.now(),
    }));
  };

  const handleDeleteProject = (id: string) => {
    setProjects((prev) => {
      const remaining = prev.filter((p) => p.id !== id);
      if (activeProjectId === id) {
        setActiveProjectId(remaining[0]?.id || '');
      }
      return remaining;
    });
  };

  // Project window handlers (scoped strictly by explicit projectId — never save without a Party / Project)
  const handleAddEntry = (
    projectId: string,
    entry: Omit<WindowEntry, 'id'>
  ): boolean => {
    if (!projectId) return false;
    const targetProject = projects.find((p) => p.id === projectId);
    if (!targetProject) return false;
    if (
      !entry.systemId ||
      entry.widthUnits <= 0 ||
      entry.heightUnits <= 0 ||
      entry.qty <= 0
    ) {
      return false;
    }
    const resolvedName =
      entry.name.trim() || getNextWindowNumber(targetProject.entries);
    const created: WindowEntry = {
      ...entry,
      name: resolvedName,
      id: `win_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    };
    mutateProjectById(projectId, (prev) => ({
      ...prev,
      entries: [...prev.entries, created],
      updatedAt: Date.now(),
    }));
    return true;
  };

  const handleUpdateEntry = (
    projectId: string,
    updated: WindowEntry
  ): boolean => {
    if (!projectId) return false;
    const targetProject = projects.find((p) => p.id === projectId);
    if (!targetProject) return false;
    if (
      !updated.systemId ||
      updated.widthUnits <= 0 ||
      updated.heightUnits <= 0 ||
      updated.qty <= 0
    ) {
      return false;
    }
    mutateProjectById(projectId, (prev) => ({
      ...prev,
      entries: prev.entries.map((e) => (e.id === updated.id ? updated : e)),
      updatedAt: Date.now(),
    }));
    return true;
  };

  const handleDuplicateEntry = (projectId: string, entry: WindowEntry) => {
    if (!projectId) return;
    mutateProjectById(projectId, (prev) => {
      const nextWinNo = getNextWindowNumber(prev.entries);
      const suffix = entry.name.replace(/^W\d+\s*[-·]?\s*/i, '').trim();
      const dupName = suffix ? `${nextWinNo} - ${suffix}` : nextWinNo;
      const copy: WindowEntry = {
        ...entry,
        id: `win_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: dupName,
      };
      return {
        ...prev,
        entries: [...prev.entries, copy],
        updatedAt: Date.now(),
      };
    });
  };

  const handleDeleteEntry = (projectId: string, id: string) => {
    if (!projectId) return;
    mutateProjectById(projectId, (prev) => ({
      ...prev,
      entries: prev.entries.filter((e) => e.id !== id),
      updatedAt: Date.now(),
    }));
  };

  const handleClearProject = (projectId: string) => {
    if (!projectId) return;
    mutateProjectById(projectId, (prev) => ({
      ...prev,
      entries: [],
      updatedAt: Date.now(),
    }));
  };

  // System handlers
  const handleSaveSystem = (sys: WindowSystem) => {
    setSystems((prev) => {
      const exists = prev.some((s) => s.id === sys.id);
      if (exists) {
        return prev.map((s) => (s.id === sys.id ? sys : s));
      }
      return [...prev, sys];
    });
  };

  const handleDuplicateSystem = (sys: WindowSystem): WindowSystem => {
    const copy: WindowSystem = {
      ...JSON.parse(JSON.stringify(sys)),
      id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: `${sys.name} (Copy)`,
      updatedAt: Date.now(),
    };
    setSystems((prev) => [...prev, copy]);
    return copy;
  };

  const handleDeleteSystem = (id: string) => {
    setSystems((prev) => prev.filter((s) => s.id !== id));
  };

  const handleRestoreDefaults = () => {
    const defaults = getDefaultWindowSystems();
    setSystems((prev) => {
      const defaultIds = new Set(defaults.map((d) => d.id));
      const customOnes = prev.filter((s) => !defaultIds.has(s.id));
      return [...defaults, ...customOnes];
    });
    setComponentTypes(getDefaultComponentTypes());
  };

  const handleAddComponentType = (label: string) => {
    const trimmed = label.trim();
    if (!trimmed) return;
    const newType: ComponentTypeOption = {
      id: `ctype_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      labelEn: trimmed,
      labelGu: trimmed,
    };
    setComponentTypes((prev) => [...prev, newType]);
  };

  const handleRemoveComponentType = (id: string) => {
    setComponentTypes((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((t) => t.id !== id);
    });
  };

  // History handlers
  const handleSaveProjectToHistory = (targetProj: ProjectRecord) => {
    if (targetProj.entries.length === 0) return;
    const record: HistoryRecord = {
      id: `hist_${Date.now()}`,
      projectName: targetProj.name.trim() || 'Untitled Project',
      savedAt: Date.now(),
      entries: JSON.parse(JSON.stringify(targetProj.entries)),
      systemsSnapshot: JSON.parse(JSON.stringify(systems)),
    };
    setHistory((prev) => [record, ...prev]);
  };

  const handleLoadHistory = (record: HistoryRecord) => {
    if (activeProjectRecord) {
      mutateProjectById(activeProjectRecord.id, (prev) => ({
        ...prev,
        name: record.projectName,
        entries: JSON.parse(JSON.stringify(record.entries)),
        updatedAt: Date.now(),
      }));
    } else {
      const now = Date.now();
      const created: ProjectRecord = {
        id: `proj_${now}_${Math.random().toString(36).slice(2, 6)}`,
        name: record.projectName,
        entries: JSON.parse(JSON.stringify(record.entries)),
        createdAt: now,
        updatedAt: now,
      };
      setProjects((prev) => [created, ...prev]);
      setActiveProjectId(created.id);
    }
    setActiveTab('results');
  };

  const handleDeleteHistory = (id: string) => {
    setHistory((prev) => prev.filter((h) => h.id !== id));
  };

  const handleRestoreBackup = (payload: BackupPayload) => {
    setSystems(normalizeWindowSystems(payload.systems));
    if (Array.isArray(payload.componentTypes) && payload.componentTypes.length > 0) {
      setComponentTypes(payload.componentTypes);
    }
    if (payload.measurementSettings) {
      setMeasurementSettings(payload.measurementSettings);
    }
    if (Array.isArray(payload.projects)) {
      setProjects(payload.projects);
      const targetActiveId =
        payload.activeProjectId &&
        payload.projects.some((p) => p.id === payload.activeProjectId)
          ? payload.activeProjectId
          : payload.projects[0]?.id || '';
      setActiveProjectId(targetActiveId);
    } else if (payload.activeProject && payload.activeProject.entries.length > 0) {
      const now = Date.now();
      const restored: ProjectRecord = {
        id: `proj_${now}`,
        name: payload.activeProject.name || 'Party 01',
        entries: payload.activeProject.entries || [],
        createdAt: now,
        updatedAt: payload.activeProject.updatedAt || now,
      };
      setProjects([restored]);
      setActiveProjectId(restored.id);
    }
    setHistory(payload.history);
    if (payload.language === 'gu' || payload.language === 'en') {
      setLang(payload.language);
    }
  };

  // Replace ONLY configurable application settings — never touch projects, activeProjectId, or history
  const handleRestoreSettingsOnly = (payload: SettingsBackupPayload) => {
    setSystems(normalizeWindowSystems(payload.systems));
    if (Array.isArray(payload.componentTypes) && payload.componentTypes.length > 0) {
      setComponentTypes(payload.componentTypes);
    }
    if (payload.measurementSettings) {
      setMeasurementSettings({
        mode:
          payload.measurementSettings.mode === 'point' ? 'point' : 'inch_dora',
        pointPrecision:
          payload.measurementSettings.pointPrecision === 'fixed2' ||
          payload.measurementSettings.pointPrecision === 'fixed3'
            ? payload.measurementSettings.pointPrecision
            : 'auto',
      });
    }
    if (payload.language === 'gu' || payload.language === 'en') {
      setLang(payload.language);
    }
  };

  const navItems: { id: NavTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: t.navHome, icon: Home },
    { id: 'add', label: t.navAdd, icon: PlusSquare },
    { id: 'settings', label: t.navSettings, icon: Sliders },
    { id: 'results', label: t.navResults, icon: FileSpreadsheet },
    { id: 'history', label: t.navHistory, icon: History },
  ];

  const handleSelectNavTab = (tabId: NavTab) => {
    setActiveTab(tabId);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Top Bar: Clean 3-Zone Contract */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E2E8F0] no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Wordmark + Logo */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
          >
            <img
              src={MANAS_LOGO_SRC}
              alt="MANAS Logo"
              className="w-8 h-8 rounded-lg object-cover border border-[#E2E8F0] shrink-0"
            />
            <span>{t.appTitle}</span>
          </button>

          {/* Zone 2: Desktop Single-Line Navigation */}
          <nav
            className="hidden md:flex items-center gap-5"
            aria-label="Primary Navigation"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNavTab(item.id)}
                  className={`py-1 text-sm whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    active
                      ? 'border-[#0F766E] text-[#0F766E] font-semibold'
                      : 'border-transparent text-[#475569] hover:text-[#0F172A] font-medium'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1-Click Bilingual Toggle */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'en' ? 'gu' : 'en'))}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Languages className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>{t.langToggle}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-10">
        {activeTab === 'home' && (
          <HomeView
            lang={lang}
            project={project}
            projects={projects}
            activeProjectId={activeProjectRecord?.id || ''}
            systems={systems}
            measurementSettings={measurementSettings}
            onChangeProjectName={(name) => {
              if (!activeProjectRecord) return;
              mutateProjectById(activeProjectRecord.id, (p) => ({
                ...p,
                name,
                updatedAt: Date.now(),
              }));
            }}
            onSelectProject={(id) => setActiveProjectId(id)}
            onCreateProject={handleCreateProject}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'add' && (
          <AddWindowView
            lang={lang}
            projects={projects}
            selectedProjectId={activeProjectRecord?.id || ''}
            systems={systems}
            componentTypes={componentTypes}
            measurementSettings={measurementSettings}
            onSelectProject={(id) => setActiveProjectId(id)}
            onCreateProject={handleCreateProject}
            onRenameProject={handleRenameProject}
            onDeleteProject={handleDeleteProject}
            onOpenKeyboard={openKeyboard}
            onAddEntry={handleAddEntry}
            onUpdateEntry={handleUpdateEntry}
            onDuplicateEntry={handleDuplicateEntry}
            onDeleteEntry={handleDeleteEntry}
            onClearProject={handleClearProject}
          />
        )}

        {activeTab === 'results' && (
          <ResultsView
            lang={lang}
            projects={projects}
            activeProjectId={activeProjectRecord?.id || ''}
            systems={systems}
            componentTypes={componentTypes}
            measurementSettings={measurementSettings}
            onSelectProject={(id) => setActiveProjectId(id)}
            onSaveProjectToHistory={handleSaveProjectToHistory}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'settings' && (
          <WindowSettingsView
            lang={lang}
            systems={systems}
            componentTypes={componentTypes}
            measurementSettings={measurementSettings}
            onChangeMeasurementSettings={setMeasurementSettings}
            onSaveSystem={handleSaveSystem}
            onDuplicateSystem={handleDuplicateSystem}
            onDeleteSystem={handleDeleteSystem}
            onRestoreDefaults={handleRestoreDefaults}
            onAddComponentType={handleAddComponentType}
            onRemoveComponentType={handleRemoveComponentType}
            onRestoreSettingsOnly={handleRestoreSettingsOnly}
            onOpenKeyboard={openKeyboard}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            lang={lang}
            history={history}
            systems={systems}
            componentTypes={componentTypes}
            measurementSettings={measurementSettings}
            activeProject={project}
            projects={projects}
            activeProjectId={activeProjectRecord?.id || ''}
            onLoadHistory={handleLoadHistory}
            onDeleteHistory={handleDeleteHistory}
            onRestoreBackup={handleRestoreBackup}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#E2E8F0] pb-safe no-print"
        aria-label="Mobile Bottom Navigation"
      >
        <div className="grid grid-cols-5 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNavTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] px-0.5 transition-colors ${
                  active ? 'text-[#0F766E]' : 'text-[#64748B]'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={active ? 2.4 : 1.8} />
                <span className="text-[10px] font-semibold tracking-tight truncate max-w-[58px]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Custom Inch-Dora / Point Calculator Keyboard Bottom-Sheet / Modal */}
      <InchDoraKeyboard
        isOpen={keyboard.isOpen}
        fieldLabel={keyboard.fieldLabel}
        initialUnits={keyboard.initialUnits}
        lang={lang}
        measurementSettings={measurementSettings}
        onConfirm={(units) => {
          keyboard.onConfirm(units);
          setKeyboard((prev) => ({ ...prev, isOpen: false }));
        }}
        onClose={() => setKeyboard((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}
