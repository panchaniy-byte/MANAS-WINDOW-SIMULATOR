import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  Loader2,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { getCategoryLabel, TRANSLATIONS } from '../i18n/translations';
import {
  ComponentTypeOption,
  Language,
  MeasurementSettings,
  ProjectRecord,
  WindowEntry,
  WindowSystem,
} from '../types/window';
import {
  calculateWindowEntry,
  getNextWindowNumber,
} from '../utils/formulaEngine';
import { formatMeasurement } from '../utils/inchDora';

interface AddWindowViewProps {
  lang: Language;
  projects: ProjectRecord[];
  selectedProjectId: string;
  systems: WindowSystem[];
  componentTypes: ComponentTypeOption[];
  measurementSettings: MeasurementSettings;
  onSelectProject: (id: string) => void;
  onCreateProject: (name: string) => void;
  onRenameProject: (id: string, name: string) => void;
  onDeleteProject: (id: string) => void;
  onOpenKeyboard: (
    fieldLabel: string,
    initialUnits: number,
    onConfirm: (units: number) => void
  ) => void;
  onAddEntry: (projectId: string, entry: Omit<WindowEntry, 'id'>) => boolean;
  onUpdateEntry: (projectId: string, entry: WindowEntry) => boolean;
  onDuplicateEntry: (projectId: string, entry: WindowEntry) => void;
  onDeleteEntry: (projectId: string, id: string) => void;
  onClearProject: (projectId: string) => void;
}

export const AddWindowView: React.FC<AddWindowViewProps> = ({
  lang,
  projects,
  selectedProjectId,
  systems,
  componentTypes,
  measurementSettings,
  onSelectProject,
  onCreateProject,
  onRenameProject,
  onDeleteProject,
  onOpenKeyboard,
  onAddEntry,
  onUpdateEntry,
  onDuplicateEntry,
  onDeleteEntry,
  onClearProject,
}) => {
  const t = TRANSLATIONS[lang];
  const nameInputRef = useRef<HTMLInputElement>(null);
  const partyInputRef = useRef<HTMLInputElement>(null);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || null,
    [projects, selectedProjectId]
  );

  // Party / Project manager state
  const [showPartyManager, setShowPartyManager] = useState<boolean>(
    projects.length === 0
  );
  const [newPartyName, setNewPartyName] = useState('');
  const [partyError, setPartyError] = useState<string | null>(null);
  const [editingPartyId, setEditingPartyId] = useState<string | null>(null);
  const [editingPartyName, setEditingPartyName] = useState('');
  const [confirmDeletePartyId, setConfirmDeletePartyId] = useState<string | null>(
    null
  );

  // Window entry form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState(() =>
    getNextWindowNumber(selectedProject?.entries || [])
  );
  const [systemId, setSystemId] = useState<string>(systems[0]?.id || '');
  const [subCategoryId, setSubCategoryId] = useState<string>(
    systems[0]?.subCategories?.[0]?.id || ''
  );
  const [widthUnits, setWidthUnits] = useState<number>(0);
  const [heightUnits, setHeightUnits] = useState<number>(0);
  const [qty, setQty] = useState<number>(1);
  const [formError, setFormError] = useState<string | null>(null);
  const [addStatus, setAddStatus] = useState<'idle' | 'adding' | 'success'>(
    'idle'
  );
  const [confirmClear, setConfirmClear] = useState(false);

  const processingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearFeedbackTimers = () => {
    if (processingTimerRef.current) {
      clearTimeout(processingTimerRef.current);
      processingTimerRef.current = null;
    }
    if (successTimerRef.current) {
      clearTimeout(successTimerRef.current);
      successTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearFeedbackTimers();
    };
  }, []);

  // Sync suggested window number and clear edit state when switching Party / Project
  useEffect(() => {
    clearFeedbackTimers();
    setEditingId(null);
    setConfirmClear(false);
    setFormError(null);
    setAddStatus('idle');
    setWidthUnits(0);
    setHeightUnits(0);
    setQty(1);
    setName(getNextWindowNumber(selectedProject?.entries || []));
  }, [selectedProjectId]);

  const selectedSystem = useMemo(
    () => systems.find((s) => s.id === systemId) || systems[0],
    [systems, systemId]
  );

  const availableSubCategories = selectedSystem?.subCategories || [];
  const selectedSubCategory = useMemo(
    () =>
      availableSubCategories.find((sc) => sc.id === subCategoryId) ||
      availableSubCategories[0],
    [availableSubCategories, subCategoryId]
  );

  const activeEntries = selectedProject?.entries || [];

  const livePreview = useMemo(() => {
    if (!selectedProject || !selectedSystem || widthUnits <= 0 || heightUnits <= 0) {
      return null;
    }
    const mockEntry: WindowEntry = {
      id: 'preview',
      name: name.trim() || `W${activeEntries.length + 1}`,
      systemId: selectedSystem.id,
      subCategoryId: selectedSubCategory?.id,
      widthUnits,
      heightUnits,
      qty: Math.max(1, qty),
    };
    return calculateWindowEntry(
      mockEntry,
      selectedSystem,
      lang,
      measurementSettings.mode
    );
  }, [
    selectedProject,
    selectedSystem,
    selectedSubCategory,
    widthUnits,
    heightUnits,
    qty,
    name,
    activeEntries.length,
    lang,
    measurementSettings.mode,
  ]);

  const resetForm = (entriesForNext = activeEntries) => {
    setEditingId(null);
    setName(getNextWindowNumber(entriesForNext));
    setWidthUnits(0);
    setHeightUnits(0);
    setQty(1);
    setFormError(null);
  };

  const handleCreateParty = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPartyName.trim();
    if (!trimmed) {
      setPartyError(t.projectNameRequired);
      partyInputRef.current?.focus();
      return;
    }
    setPartyError(null);
    onCreateProject(trimmed);
    setNewPartyName('');
  };

  const handleSavePartyRename = (id: string) => {
    const trimmed = editingPartyName.trim();
    if (!trimmed) return;
    onRenameProject(id, trimmed);
    setEditingPartyId(null);
    setEditingPartyName('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (addStatus === 'adding') return;

    if (!selectedProject) {
      setAddStatus('idle');
      setFormError(t.partyRequiredError);
      return;
    }

    const resolvedName = name.trim() || getNextWindowNumber(activeEntries);
    if (!resolvedName) {
      setAddStatus('idle');
      setFormError(t.enterWindowNumber);
      nameInputRef.current?.focus();
      return;
    }
    if (widthUnits <= 0 || heightUnits <= 0) {
      setAddStatus('idle');
      setFormError(t.enterValidDimensions);
      return;
    }

    const resolvedSystemId = selectedSystem?.id || systemId;
    if (!resolvedSystemId) {
      setAddStatus('idle');
      setFormError(t.addWindowFailedError);
      return;
    }

    clearFeedbackTimers();
    setFormError(null);
    setAddStatus('adding');

    const resolvedSubCategoryId = selectedSubCategory?.id;
    const targetProjectId = selectedProject.id;
    const resolvedQty = Math.max(1, qty);

    processingTimerRef.current = setTimeout(() => {
      processingTimerRef.current = null;
      let succeeded = false;

      try {
        if (editingId) {
          succeeded = onUpdateEntry(targetProjectId, {
            id: editingId,
            name: resolvedName,
            systemId: resolvedSystemId,
            subCategoryId: resolvedSubCategoryId,
            widthUnits,
            heightUnits,
            qty: resolvedQty,
          });
        } else {
          succeeded = onAddEntry(targetProjectId, {
            name: resolvedName,
            systemId: resolvedSystemId,
            subCategoryId: resolvedSubCategoryId,
            widthUnits,
            heightUnits,
            qty: resolvedQty,
          });
        }
      } catch {
        succeeded = false;
      }

      if (!succeeded) {
        setAddStatus('idle');
        setFormError(t.addWindowFailedError);
        return;
      }

      if (editingId) {
        resetForm(activeEntries);
      } else {
        const nextEntriesPreview = [
          ...activeEntries,
          { id: 'tmp', name: resolvedName } as WindowEntry,
        ];
        setName(getNextWindowNumber(nextEntriesPreview));
        setWidthUnits(0);
        setHeightUnits(0);
        setQty(1);
      }

      setAddStatus('success');
      successTimerRef.current = setTimeout(() => {
        successTimerRef.current = null;
        setAddStatus('idle');
      }, 1800);
    }, 150);
  };

  const startEdit = (entry: WindowEntry) => {
    clearFeedbackTimers();
    setAddStatus('idle');
    setEditingId(entry.id);
    setName(entry.name);
    setSystemId(entry.systemId);
    const sys = systems.find((s) => s.id === entry.systemId);
    setSubCategoryId(entry.subCategoryId || sys?.subCategories?.[0]?.id || '');
    setWidthUnits(entry.widthUnits);
    setHeightUnits(entry.heightUnits);
    setQty(entry.qty);
    setFormError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const systemMap = useMemo(
    () => new Map(systems.map((s) => [s.id, s])),
    [systems]
  );

  return (
    <div className="space-y-6">
      {/* PARTY / PROJECT Management Section inside ADD WINDOW */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h1 className="text-base sm:text-lg font-bold text-[#0F172A] flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#0F766E]" />
              <span>{t.partyProjectTitle}</span>
              <span className="text-xs font-mono font-semibold text-[#0F766E] bg-[#F0FDFA] border border-[#99F6E4] px-2.5 py-0.5 rounded-lg">
                {projects.length}
              </span>
            </h1>
            <p className="text-xs text-[#64748B]">{t.partyProjectSubtitle}</p>
          </div>

          <button
            type="button"
            onClick={() => setShowPartyManager((v) => !v)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] hover:border-[#0F766E] inline-flex items-center justify-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
          >
            <span>{t.managePartiesBtn}</span>
            {showPartyManager ? (
              <ChevronUp className="w-4 h-4 text-[#0F766E]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#0F766E]" />
            )}
          </button>
        </div>

        {/* Always-available Quick Add Party / Project Bar */}
        <form
          onSubmit={handleCreateParty}
          className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-[#E2E8F0]"
        >
          <div className="flex-1">
            <label htmlFor="new-party-name" className="sr-only">
              {t.partyNamePlaceholder}
            </label>
            <input
              ref={partyInputRef}
              id="new-party-name"
              type="text"
              value={newPartyName}
              onChange={(e) => {
                setNewPartyName(e.target.value);
                if (partyError) setPartyError(null);
              }}
              placeholder={t.partyNamePlaceholder}
              className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-semibold text-[#0F172A] focus:outline-none focus:bg-white focus:border-[#0F766E]"
            />
          </div>
          <button
            type="submit"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs sm:text-sm font-semibold hover:bg-[#115E59] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.savePartyBtn}</span>
          </button>
        </form>

        {partyError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{partyError}</span>
          </div>
        )}

        {/* Saved Parties / Projects List (View, Select, Edit, Delete) */}
        {showPartyManager && (
          <div className="pt-2 space-y-2.5">
            <p className="text-xs font-semibold text-[#475569]">
              {t.savedPartiesLabel} ({projects.length})
            </p>
            {projects.length === 0 ? (
              <p className="py-4 text-xs text-[#64748B] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-center">
                {t.noPartiesSavedYet}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {projects.map((proj) => {
                  const isSelected = proj.id === selectedProjectId;
                  const winCount = proj.entries.reduce((s, e) => s + e.qty, 0);
                  const isEditing = editingPartyId === proj.id;
                  const isDeleting = confirmDeletePartyId === proj.id;

                  return (
                    <div
                      key={proj.id}
                      className={`rounded-xl border p-3 flex flex-col gap-2 transition-colors ${
                        isSelected
                          ? 'bg-[#F0FDFA]/60 border-[#0F766E]'
                          : 'bg-[#F8FAFC] border-[#E2E8F0]'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editingPartyName}
                            onChange={(e) =>
                              setEditingPartyName(e.target.value)
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter')
                                handleSavePartyRename(proj.id);
                              if (e.key === 'Escape') setEditingPartyId(null);
                            }}
                            autoFocus
                            className="flex-1 h-9 px-3 rounded-lg bg-white border border-[#0F766E] text-xs font-bold text-[#0F172A] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleSavePartyRename(proj.id)}
                            className="h-9 px-2.5 rounded-lg bg-[#0F766E] text-white"
                            aria-label="Save Party Name"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPartyId(null)}
                            className="h-9 px-2.5 rounded-lg bg-white border border-[#E2E8F0] text-[#64748B]"
                            aria-label="Cancel Edit"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectProject(proj.id)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-[#0F172A] truncate">
                                {proj.name}
                              </span>
                              {isSelected && (
                                <span className="px-1.5 py-0.5 rounded bg-[#0F766E] text-white text-[10px] font-bold shrink-0">
                                  {t.activeBadge}
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-[#64748B] tabular-nums">
                              {winCount} {t.windowsCount}
                            </span>
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPartyId(proj.id);
                                setEditingPartyName(proj.name);
                                setConfirmDeletePartyId(null);
                              }}
                              className="h-8 px-2.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#334155] hover:border-[#0F766E]"
                              aria-label={t.edit}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeletePartyId(proj.id);
                                setEditingPartyId(null);
                              }}
                              className="h-8 px-2.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-red-600 hover:bg-red-50"
                              aria-label={t.delete}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      {isDeleting && (
                        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-red-700">
                            {t.confirmDeleteParty}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteProject(proj.id);
                                setConfirmDeletePartyId(null);
                              }}
                              className="px-2.5 py-1 rounded bg-red-600 text-white text-[11px] font-semibold"
                            >
                              {t.delete}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePartyId(null)}
                              className="px-2.5 py-1 rounded bg-white border border-[#E2E8F0] text-[11px] font-semibold text-[#475569]"
                            >
                              {t.cancelEditBtn}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Entry Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
            <h2 className="text-lg font-bold text-[#0F172A]">
              {editingId ? t.editWindowTitle : t.addWindowTitle}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => resetForm()}
                className="text-xs font-semibold text-[#64748B] hover:text-[#0F172A]"
              >
                {t.cancelEditBtn}
              </button>
            )}
          </div>

          {/* Mandatory Party / Project Dropdown */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="window-party-select"
                className="block text-xs font-bold text-[#0F172A]"
              >
                {t.selectPartyLabel}
              </label>
              <button
                type="button"
                onClick={() => {
                  setShowPartyManager(true);
                  partyInputRef.current?.focus();
                }}
                className="text-[11px] font-semibold text-[#0F766E] hover:underline"
              >
                + {t.addPartyBtn}
              </button>
            </div>
            <select
              id="window-party-select"
              required
              value={selectedProject ? selectedProject.id : ''}
              onChange={(e) => {
                onSelectProject(e.target.value);
                if (formError) setFormError(null);
              }}
              className={`w-full h-11 px-3.5 rounded-xl bg-white border text-sm font-semibold focus:outline-none ${
                !selectedProject
                  ? 'border-amber-400 text-[#475569] focus:border-[#0F766E]'
                  : 'border-[#0F766E] text-[#0F172A]'
              }`}
            >
              <option value="">{t.selectPartyPlaceholder}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.entries.reduce((s, e) => s + e.qty, 0)}{' '}
                  {t.windowsCount})
                </option>
              ))}
            </select>
            {!selectedProject && (
              <p className="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-800">
                {t.partyLockNotice}
              </p>
            )}
          </div>

          <fieldset
            disabled={!selectedProject}
            className={`space-y-5 ${!selectedProject ? 'opacity-50 pointer-events-none' : ''}`}
          >
            {/* Window Number / Serial (Compulsory) */}
            <div>
              <label
                htmlFor="window-name"
                className="block text-xs font-semibold text-[#475569] mb-1.5"
              >
                {t.windowNameLabel}
              </label>
              <input
                ref={nameInputRef}
                id="window-name"
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder={t.windowNamePlaceholder}
                className={`w-full h-11 px-3.5 rounded-xl bg-white border text-sm font-medium text-[#0F172A] focus:outline-none ${
                  formError === t.enterWindowNumber
                    ? 'border-red-500 focus:border-red-600'
                    : 'border-[#E2E8F0] focus:border-[#0F766E]'
                }`}
              />
            </div>

            {/* Window System & Sub-Category */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="window-system"
                  className="block text-xs font-semibold text-[#475569] mb-1.5"
                >
                  {t.systemLabel}
                </label>
                <select
                  id="window-system"
                  value={selectedSystem?.id || ''}
                  onChange={(e) => {
                    const nextSysId = e.target.value;
                    setSystemId(nextSysId);
                    const nextSys = systems.find((s) => s.id === nextSysId);
                    setSubCategoryId(nextSys?.subCategories?.[0]?.id || '');
                  }}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#E2E8F0] text-sm font-semibold text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
                >
                  {systems.map((sys) => (
                    <option key={sys.id} value={sys.id}>
                      {sys.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="window-subcategory"
                  className="block text-xs font-semibold text-[#475569] mb-1.5"
                >
                  {t.subCategoryLabel}
                </label>
                <select
                  id="window-subcategory"
                  value={selectedSubCategory?.id || ''}
                  onChange={(e) => setSubCategoryId(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#E2E8F0] text-sm font-semibold text-[#0F766E] focus:outline-none focus:border-[#0F766E]"
                >
                  {availableSubCategories.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Width (W) & Height (H) */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                  {t.widthLabel}
                </label>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenKeyboard(t.widthLabel, widthUnits, (u) => {
                        setWidthUnits(u);
                        setFormError(null);
                      })
                    }
                    className="w-full h-14 px-4 rounded-xl bg-[#F8FAFC] border-2 border-[#CBD5E1] hover:border-[#0F766E] focus:border-[#0F766E] transition-colors flex items-center justify-between text-left"
                  >
                    {widthUnits > 0 ? (
                      <span className="text-xl font-bold text-[#0F172A] tabular-nums truncate">
                        {formatMeasurement(widthUnits, measurementSettings)}
                      </span>
                    ) : (
                      <span className="text-sm sm:text-base font-medium text-[#94A3B8] truncate">
                        {t.enterWidthPlaceholder}
                      </span>
                    )}
                    <Calculator className="w-4 h-4 text-[#0F766E] shrink-0" />
                  </button>
                  <p className="text-[11px] text-[#64748B] mt-1">
                    {measurementSettings.mode === 'point'
                      ? t.tapToEnterPoint
                      : t.tapToEnter}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                    {t.heightLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenKeyboard(t.heightLabel, heightUnits, (u) => {
                        setHeightUnits(u);
                        setFormError(null);
                      })
                    }
                    className="w-full h-14 px-4 rounded-xl bg-[#F8FAFC] border-2 border-[#CBD5E1] hover:border-[#0F766E] focus:border-[#0F766E] transition-colors flex items-center justify-between text-left"
                  >
                    {heightUnits > 0 ? (
                      <span className="text-xl font-bold text-[#0F172A] tabular-nums truncate">
                        {formatMeasurement(heightUnits, measurementSettings)}
                      </span>
                    ) : (
                      <span className="text-sm sm:text-base font-medium text-[#94A3B8] truncate">
                        {t.enterHeightPlaceholder}
                      </span>
                    )}
                    <Calculator className="w-4 h-4 text-[#0F766E] shrink-0" />
                  </button>
                  <p className="text-[11px] text-[#64748B] mt-1">
                    {measurementSettings.mode === 'point'
                      ? t.tapToEnterPoint
                      : t.tapToEnter}
                  </p>
                </div>
              </div>

            {/* Quantity */}
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1.5">
                {t.qtyLabel}
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="w-12 h-12 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-center text-[#0F172A] hover:bg-[#E2E8F0] transition-colors"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={qty}
                  onChange={(e) =>
                    setQty(Math.max(1, parseInt(e.target.value || '1', 10) || 1))
                  }
                  className="w-24 h-12 text-center rounded-xl border border-[#E2E8F0] bg-white text-lg font-bold text-[#0F172A] tabular-nums focus:outline-none focus:border-[#0F766E]"
                />
                <button
                  type="button"
                  onClick={() => setQty((q) => q + 1)}
                  className="w-12 h-12 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-center text-[#0F172A] hover:bg-[#E2E8F0] transition-colors"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </fieldset>

          {formError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!selectedProject || addStatus === 'adding'}
            className={`w-full h-12 rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-2 ${
              !selectedProject
                ? 'bg-[#E2E8F0] text-[#64748B] cursor-not-allowed'
                : addStatus === 'success'
                  ? 'bg-emerald-600 text-white hover:bg-emerald-600'
                  : addStatus === 'adding'
                    ? 'bg-[#0F766E]/80 text-white cursor-wait'
                    : 'bg-[#0F766E] text-white hover:bg-[#115E59]'
            }`}
          >
            {addStatus === 'adding' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t.addingWindowBtn}</span>
              </>
            ) : addStatus === 'success' ? (
              <span>{t.windowAddedBtn}</span>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span>{editingId ? t.updateWindowBtn : t.addWindowBtn}</span>
              </>
            )}
          </button>
        </form>

        {/* Live Calculation Preview */}
        <section className="lg:col-span-6 bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
            <h2 className="text-base font-bold text-[#0F172A]">
              {t.livePreviewTitle}
            </h2>
            <span className="text-xs font-mono font-semibold text-[#0F766E] tabular-nums">
              {widthUnits > 0
                ? formatMeasurement(widthUnits, measurementSettings)
                : '—'}{' '}
              ×{' '}
              {heightUnits > 0
                ? formatMeasurement(heightUnits, measurementSettings)
                : '—'}{' '}
              · Qty {qty}
            </span>
          </div>

          {!selectedProject ? (
            <p className="py-8 text-sm text-[#64748B] text-center">
              {t.partyLockNotice}
            </p>
          ) : livePreview ? (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-[#64748B] border-b border-[#E2E8F0]">
                    <th className="py-2 pr-3 font-semibold">{t.colComponent}</th>
                    <th className="py-2 px-2 font-semibold">{t.colCategory}</th>
                    <th className="py-2 px-2 font-semibold">{t.colUsedIn}</th>
                    <th className="py-2 px-2 font-semibold text-right">
                      {t.colCutSize}
                    </th>
                    <th className="py-2 pl-2 font-semibold text-right">
                      {t.colPieces}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {livePreview.items.map((item) => {
                    const orientText =
                      item.orientation === 'height'
                        ? t.orientHeight
                        : item.orientation === 'both'
                          ? t.orientBoth
                          : t.orientWidth;
                    return (
                      <tr key={item.formulaId}>
                        <td className="py-2.5 pr-3 font-medium text-[#0F172A]">
                          {item.name}
                        </td>
                        <td className="py-2.5 px-2 text-xs text-[#64748B]">
                          {getCategoryLabel(item.category, lang, componentTypes)}
                        </td>
                        <td className="py-2.5 px-2 text-xs font-semibold text-[#0F766E] whitespace-nowrap">
                          {orientText}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold text-[#0F172A] tabular-nums">
                          {item.error ? (
                            <span className="text-red-600 text-xs">{item.error}</span>
                          ) : item.category === 'glass' ? (
                            `${formatMeasurement(item.sizeUnits, measurementSettings)} × ${formatMeasurement(item.heightUnits ?? 0, measurementSettings)}`
                          ) : (
                            formatMeasurement(item.sizeUnits, measurementSettings)
                          )}
                        </td>
                        <td className="py-2.5 pl-2 text-right font-mono font-semibold text-[#0F766E] tabular-nums">
                          {item.totalQty}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="py-8 text-sm text-[#64748B] text-center">
              {t.enterValidDimensions}
            </p>
          )}
        </section>
      </div>

      {/* Selected Party / Project Window List */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
          <h2 className="text-base font-bold text-[#0F172A]">
            {t.projectWindowsTitle}
            {selectedProject ? ` — ${selectedProject.name}` : ''} (
            {activeEntries.length})
          </h2>
          {selectedProject && activeEntries.length > 0 && (
            <div>
              {confirmClear ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-red-600 font-medium">
                    {t.confirmClearProject}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClearProject(selectedProject.id);
                      setConfirmClear(false);
                      resetForm([]);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
                  >
                    {t.delete}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-medium text-[#475569]"
                  >
                    {t.cancelEditBtn}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="text-xs font-semibold text-red-600 hover:text-red-700"
                >
                  {t.clearProject}
                </button>
              )}
            </div>
          )}
        </div>

        {!selectedProject ? (
          <p className="py-8 text-sm text-[#64748B] text-center">
            {t.partyLockNotice}
          </p>
        ) : activeEntries.length === 0 ? (
          <p className="py-8 text-sm text-[#64748B] text-center">
            {t.noWindowsYet}
          </p>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {activeEntries.map((entry, idx) => {
              const sys = systemMap.get(entry.systemId);
              const sub =
                sys?.subCategories?.find((sc) => sc.id === entry.subCategoryId) ||
                sys?.subCategories?.[0];
              return (
                <div
                  key={entry.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-[#64748B] tabular-nums">
                        #{idx + 1}
                      </span>
                      <h3 className="text-sm font-bold text-[#0F172A] truncate">
                        {entry.name}
                      </h3>
                    </div>
                    <p className="text-xs text-[#475569] mt-1 tabular-nums">
                      {sys?.name || '—'}
                      {sub ? ` (${sub.name})` : ''} · W:{' '}
                      <strong className="font-mono">
                        {formatMeasurement(entry.widthUnits, measurementSettings)}
                      </strong>{' '}
                      · H:{' '}
                      <strong className="font-mono">
                        {formatMeasurement(entry.heightUnits, measurementSettings)}
                      </strong>{' '}
                      · {t.qtyLabel}:{' '}
                      <strong className="font-mono">{entry.qty}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(entry)}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] inline-flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{t.edit}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateEntry(selectedProject.id, entry)}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] inline-flex items-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{t.duplicate}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteEntry(selectedProject.id, entry.id);
                        if (editingId === entry.id) resetForm();
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-red-600 hover:bg-red-50 inline-flex items-center gap-1.5"
                      aria-label={t.delete}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{t.delete}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
