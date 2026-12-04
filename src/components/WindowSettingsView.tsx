import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  Check,
  Copy,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { getCategoryLabel, TRANSLATIONS } from '../i18n/translations';
import {
  ComponentCategory,
  ComponentTypeOption,
  CutOrientation,
  Language,
  MeasurementSettings,
  PointPrecision,
  ProfileFormula,
  SettingsBackupPayload,
  WindowSubCategory,
  WindowSystem,
} from '../types/window';
import {
  evaluateFormula,
  inferOrientation,
  validateFormula,
} from '../utils/formulaEngine';
import { formatMeasurement } from '../utils/inchDora';
import { SettingsBackupSection } from './SettingsBackupSection';

interface WindowSettingsViewProps {
  lang: Language;
  systems: WindowSystem[];
  componentTypes: ComponentTypeOption[];
  measurementSettings: MeasurementSettings;
  onChangeMeasurementSettings: (settings: MeasurementSettings) => void;
  onSaveSystem: (system: WindowSystem) => void;
  onDuplicateSystem: (system: WindowSystem) => WindowSystem;
  onDeleteSystem: (id: string) => void;
  onRestoreDefaults: () => void;
  onAddComponentType: (label: string) => void;
  onRemoveComponentType: (id: string) => void;
  onRestoreSettingsOnly: (payload: SettingsBackupPayload) => void;
  onOpenKeyboard: (
    fieldLabel: string,
    initialUnits: number,
    onConfirm: (units: number) => void
  ) => void;
}

export const WindowSettingsView: React.FC<WindowSettingsViewProps> = ({
  lang,
  systems,
  componentTypes,
  measurementSettings,
  onChangeMeasurementSettings,
  onSaveSystem,
  onDuplicateSystem,
  onDeleteSystem,
  onRestoreDefaults,
  onAddComponentType,
  onRemoveComponentType,
  onRestoreSettingsOnly,
  onOpenKeyboard,
}) => {
  const t = TRANSLATIONS[lang];

  const [selectedId, setSelectedId] = useState<string>(systems[0]?.id || '');
  const [selectedSubId, setSelectedSubId] = useState<string>('');
  const [draft, setDraft] = useState<WindowSystem | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [showTypeManager, setShowTypeManager] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');

  useEffect(() => {
    const found = systems.find((s) => s.id === selectedId) || systems[0] || null;
    if (found) {
      setSelectedId(found.id);
      const cloned: WindowSystem = JSON.parse(JSON.stringify(found));
      if (!cloned.subCategories || cloned.subCategories.length === 0) {
        cloned.subCategories = [
          {
            id: `${cloned.id}_default`,
            name: 'Standard',
            components: cloned.components || [],
          },
        ];
      }
      setDraft(cloned);
      setSelectedSubId((prevSub) =>
        cloned.subCategories.some((sc) => sc.id === prevSub)
          ? prevSub
          : cloned.subCategories[0]?.id || ''
      );
    } else {
      setDraft(null);
      setSelectedSubId('');
    }
    setConfirmDelete(false);
  }, [selectedId, systems]);

  const activeSubCategory: WindowSubCategory | null = draft
    ? draft.subCategories.find((sc) => sc.id === selectedSubId) ||
      draft.subCategories[0] ||
      null
    : null;

  const isSystemValid = (sys: WindowSystem) =>
    Boolean(sys.name.trim()) &&
    sys.subCategories.length > 0 &&
    sys.subCategories.every(
      (sc) =>
        Boolean(sc.name.trim()) &&
        sc.components.every((c) => {
          if (!validateFormula(c.sizeFormula, lang).valid) return false;
          if (!validateFormula(c.qtyFormula, lang).valid) return false;
          if (
            c.category === 'glass' &&
            !validateFormula(c.heightFormula || 'H', lang).valid
          ) {
            return false;
          }
          return true;
        })
    );

  const handleCreateNewSystem = () => {
    const now = Date.now();
    const newSys: WindowSystem = {
      id: `sys_${now}`,
      name: lang === 'gu' ? 'નવી વિન્ડો સિસ્ટમ' : 'Custom System',
      description: '',
      updatedAt: now,
      subCategories: [
        {
          id: `sub_${now}_1`,
          name: '2 Track · 2 Glass',
          components: [
            {
              id: `comp_${now}_1`,
              category: 'frame',
              name: 'Frame (W)',
              orientation: 'width',
              sizeFormula: 'W',
              qtyFormula: '2',
            },
            {
              id: `comp_${now}_2`,
              category: 'frame',
              name: 'Frame (H)',
              orientation: 'height',
              sizeFormula: 'H',
              qtyFormula: '2',
            },
            {
              id: `comp_${now}_3`,
              category: 'glass',
              name: 'Glass',
              orientation: 'both',
              sizeFormula: '(W - 4⁴) / 2',
              heightFormula: 'H - 4',
              qtyFormula: '2',
            },
          ],
        },
      ],
    };
    onSaveSystem(newSys);
    setSelectedId(newSys.id);
    setSelectedSubId(newSys.subCategories[0].id);
  };

  const updateActiveSubCategory = (
    updater: (sc: WindowSubCategory) => WindowSubCategory
  ) => {
    if (!draft || !activeSubCategory) return;
    setDraft({
      ...draft,
      subCategories: draft.subCategories.map((sc) =>
        sc.id === activeSubCategory.id ? updater(sc) : sc
      ),
    });
  };

  const handleAddSubCategory = () => {
    if (!draft) return;
    const newSub: WindowSubCategory = {
      id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name:
        lang === 'gu'
          ? `સબ-પ્રકાર ${draft.subCategories.length + 1}`
          : `Sub-Type ${draft.subCategories.length + 1}`,
      components: activeSubCategory
        ? JSON.parse(JSON.stringify(activeSubCategory.components)).map(
            (c: ProfileFormula, idx: number) => ({
              ...c,
              id: `comp_${Date.now()}_${idx}`,
            })
          )
        : [
            {
              id: `comp_${Date.now()}_1`,
              category: 'frame',
              name: 'Frame (W)',
              orientation: 'width',
              sizeFormula: 'W',
              qtyFormula: '2',
            },
          ],
    };
    const nextDraft: WindowSystem = {
      ...draft,
      subCategories: [...draft.subCategories, newSub],
      updatedAt: Date.now(),
    };
    setDraft(nextDraft);
    setSelectedSubId(newSub.id);
    if (isSystemValid(nextDraft)) {
      onSaveSystem(nextDraft);
    }
  };

  const handleDuplicateSubCategory = () => {
    if (!draft || !activeSubCategory) return;
    const copy: WindowSubCategory = {
      ...JSON.parse(JSON.stringify(activeSubCategory)),
      id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: `${activeSubCategory.name} (Copy)`,
      components: activeSubCategory.components.map((c, idx) => ({
        ...c,
        id: `comp_${Date.now()}_${idx}`,
      })),
    };
    const nextDraft: WindowSystem = {
      ...draft,
      subCategories: [...draft.subCategories, copy],
      updatedAt: Date.now(),
    };
    setDraft(nextDraft);
    setSelectedSubId(copy.id);
    if (isSystemValid(nextDraft)) {
      onSaveSystem(nextDraft);
    }
  };

  const handleDeleteSubCategory = () => {
    if (!draft || !activeSubCategory || draft.subCategories.length <= 1) return;
    const remaining = draft.subCategories.filter(
      (sc) => sc.id !== activeSubCategory.id
    );
    const nextDraft: WindowSystem = {
      ...draft,
      subCategories: remaining,
      updatedAt: Date.now(),
    };
    setDraft(nextDraft);
    setSelectedSubId(remaining[0]?.id || '');
    if (isSystemValid(nextDraft)) {
      onSaveSystem(nextDraft);
    }
  };

  const updateComponent = (
    compId: string,
    patch: Partial<ProfileFormula>
  ) => {
    updateActiveSubCategory((sc) => ({
      ...sc,
      components: sc.components.map((c) =>
        c.id === compId ? { ...c, ...patch } : c
      ),
    }));
  };

  const addComponent = () => {
    if (!draft || !activeSubCategory) return;
    const defaultCat = componentTypes[0]?.id || 'custom';
    const newComp: ProfileFormula = {
      id: `comp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      category: defaultCat,
      name: componentTypes[0]
        ? lang === 'gu'
          ? componentTypes[0].labelGu
          : componentTypes[0].labelEn
        : lang === 'gu'
          ? 'નવો ભાગ'
          : 'New Component',
      orientation: defaultCat === 'glass' ? 'both' : 'width',
      sizeFormula: 'W - 2',
      heightFormula: defaultCat === 'glass' ? 'H - 4' : undefined,
      qtyFormula: '2',
    };

    const nextDraft: WindowSystem = {
      ...draft,
      subCategories: draft.subCategories.map((sc) =>
        sc.id === activeSubCategory.id
          ? { ...sc, components: [...sc.components, newComp] }
          : sc
      ),
      updatedAt: Date.now(),
    };
    setDraft(nextDraft);
    if (isSystemValid(nextDraft)) {
      onSaveSystem(nextDraft);
    }
  };

  const removeComponent = (compId: string) => {
    if (!draft || !activeSubCategory) return;
    const nextDraft: WindowSystem = {
      ...draft,
      subCategories: draft.subCategories.map((sc) =>
        sc.id === activeSubCategory.id
          ? {
              ...sc,
              components: sc.components.filter((c) => c.id !== compId),
            }
          : sc
      ),
      updatedAt: Date.now(),
    };
    setDraft(nextDraft);
    if (isSystemValid(nextDraft)) {
      onSaveSystem(nextDraft);
    }
  };

  const hasValidationErrors = draft ? !isSystemValid(draft) : false;

  const handleSave = () => {
    if (!draft || hasValidationErrors) return;
    onSaveSystem({
      ...draft,
      name: draft.name.trim(),
      subCategories: draft.subCategories.map((sc) => ({
        ...sc,
        name: sc.name.trim(),
      })),
      updatedAt: Date.now(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">{t.settingsTitle}</h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-0.5 max-w-2xl">
            {t.settingsDesc}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowTypeManager((v) => !v)}
            className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              showTypeManager
                ? 'bg-[#F0FDFA] border-[#0F766E] text-[#0F766E]'
                : 'bg-white border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.manageComponentTypesBtn}</span>
          </button>

          <button
            type="button"
            onClick={handleCreateNewSystem}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.newSystemBtn}</span>
          </button>

          {confirmRestore ? (
            <div className="flex items-center gap-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-1.5">
              <span className="text-xs text-[#0F172A] font-medium">
                {t.confirmRestoreDefaults}
              </span>
              <button
                type="button"
                onClick={() => {
                  onRestoreDefaults();
                  setConfirmRestore(false);
                }}
                className="px-2.5 py-1 rounded-lg bg-[#0F172A] text-white text-xs font-semibold"
              >
                OK
              </button>
              <button
                type="button"
                onClick={() => setConfirmRestore(false)}
                className="px-2 py-1 text-xs text-[#64748B]"
              >
                ✕
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmRestore(true)}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#475569] text-xs font-semibold hover:text-[#0F172A] hover:bg-[#F8FAFC] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.restoreDefaultsBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Measurement Method Settings (Inch-Dora vs Point Method e.g. 1.25) */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">
              {t.measurementSettingsTitle}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              {t.measurementSettingsDesc}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() =>
              onChangeMeasurementSettings({
                ...measurementSettings,
                mode: 'inch_dora',
              })
            }
            className={`text-left p-4 rounded-xl border-2 transition-colors flex items-start justify-between gap-3 ${
              measurementSettings.mode === 'inch_dora'
                ? 'border-[#0F766E] bg-[#F0FDFA]'
                : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]'
            }`}
          >
            <div className="space-y-1">
              <div className="text-sm font-bold text-[#0F172A]">
                {t.modeInchDoraLabel}
              </div>
              <div className="text-xs text-[#475569]">
                {t.modeInchDoraHint}
              </div>
            </div>
            <span
              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                measurementSettings.mode === 'inch_dora'
                  ? 'border-[#0F766E] bg-[#0F766E] text-white'
                  : 'border-[#CBD5E1] bg-white'
              }`}
            >
              {measurementSettings.mode === 'inch_dora' && (
                <Check className="w-3 h-3" />
              )}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onChangeMeasurementSettings({
                ...measurementSettings,
                mode: 'point',
              })
            }
            className={`text-left p-4 rounded-xl border-2 transition-colors flex items-start justify-between gap-3 ${
              measurementSettings.mode === 'point'
                ? 'border-[#0F766E] bg-[#F0FDFA]'
                : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]'
            }`}
          >
            <div className="space-y-1">
              <div className="text-sm font-bold text-[#0F172A]">
                {t.modePointLabel}
              </div>
              <div className="text-xs text-[#475569]">{t.modePointHint}</div>
            </div>
            <span
              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                measurementSettings.mode === 'point'
                  ? 'border-[#0F766E] bg-[#0F766E] text-white'
                  : 'border-[#CBD5E1] bg-white'
              }`}
            >
              {measurementSettings.mode === 'point' && (
                <Check className="w-3 h-3" />
              )}
            </span>
          </button>
        </div>

        {measurementSettings.mode === 'point' && (
          <div className="pt-2 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#475569]">
              {t.pointPrecisionLabel}
            </span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'auto', label: t.precisionAuto },
                  { id: 'fixed2', label: t.precisionFixed2 },
                  { id: 'fixed3', label: t.precisionFixed3 },
                ] as { id: PointPrecision; label: string }[]
              ).map((opt) => {
                const active = measurementSettings.pointPrecision === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      onChangeMeasurementSettings({
                        ...measurementSettings,
                        pointPrecision: opt.id,
                      })
                    }
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#0F172A] text-white'
                        : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#334155] hover:border-[#0F766E]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Settings Backup & Restore (Download, Upload, GitHub Sync) */}
      <SettingsBackupSection
        lang={lang}
        systems={systems}
        componentTypes={componentTypes}
        measurementSettings={measurementSettings}
        onRestoreSettingsOnly={onRestoreSettingsOnly}
      />

      {/* Component Types Manager (Add / Remove Custom Component Categories) */}
      {showTypeManager && (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-[#0F172A]">
              {t.manageComponentTypesBtn} ({componentTypes.length})
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTypeName.trim()) return;
                onAddComponentType(newTypeName);
                setNewTypeName('');
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={newTypeName}
                onChange={(e) => setNewTypeName(e.target.value)}
                placeholder={t.addComponentTypePlaceholder}
                className="h-10 px-3 rounded-xl border border-[#E2E8F0] text-xs font-medium text-[#0F172A] w-60 focus:outline-none focus:border-[#0F766E]"
              />
              <button
                type="submit"
                className="h-10 px-4 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.addComponentTypeBtn}</span>
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {componentTypes.map((ct) => (
              <div
                key={ct.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]"
              >
                <span className="text-xs font-semibold text-[#0F172A] truncate">
                  {lang === 'gu' ? ct.labelGu || ct.labelEn : ct.labelEn}
                </span>
                {componentTypes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveComponentType(ct.id)}
                    className="px-2 py-1 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 inline-flex items-center gap-1 shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{t.removeComponentBtn}</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Window System List */}
        <aside className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-2xl p-3 space-y-1">
          {systems.map((sys) => {
            const active = sys.id === selectedId;
            const subCount = sys.subCategories?.length || 1;
            return (
              <button
                key={sys.id}
                type="button"
                onClick={() => setSelectedId(sys.id)}
                className={`w-full text-left px-3.5 py-3 rounded-xl transition-colors flex items-center justify-between gap-2 ${
                  active
                    ? 'bg-[#F0FDFA] text-[#0F766E] font-bold border border-[#99F6E4]'
                    : 'text-[#0F172A] hover:bg-[#F8FAFC] font-medium border border-transparent'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm truncate">{sys.name}</div>
                  <div className="text-[11px] text-[#64748B] font-normal truncate">
                    {subCount} {t.subCategoryLabel}
                  </div>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Right Editor: Selected System + Sub-Categories + Formulas */}
        {draft && (
          <section className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-6">
            {/* System Header & Actions */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1">
                    {t.systemNameLabel}
                  </label>
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    className="w-full h-11 px-3 rounded-xl border border-[#E2E8F0] text-sm font-bold text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#475569] mb-1">
                    {t.systemDescLabel}
                  </label>
                  <input
                    type="text"
                    value={draft.description || ''}
                    onChange={(e) =>
                      setDraft({ ...draft, description: e.target.value })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const dup = onDuplicateSystem(draft);
                    setSelectedId(dup.id);
                  }}
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{t.duplicateSystemBtn}</span>
                </button>

                {systems.length > 1 &&
                  (confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteSystem(draft.id);
                        setConfirmDelete(false);
                      }}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold"
                    >
                      {t.deleteSystemBtn}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-red-600 hover:bg-red-50 inline-flex items-center gap-1.5"
                      title={t.deleteSystemBtn}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  ))}
              </div>
            </div>

            {/* Sub-Categories Selector & Actions */}
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-[#0F172A]">
                  {t.subCategoriesTitle} ({draft.subCategories.length})
                </h2>
                <button
                  type="button"
                  onClick={handleAddSubCategory}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.addSubCategoryBtn}</span>
                </button>
              </div>

              {/* Sub-Category Interactive Tabs */}
              <div className="flex flex-wrap gap-1.5">
                {draft.subCategories.map((sc) => {
                  const isActive = sc.id === activeSubCategory?.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setSelectedSubId(sc.id)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-[#0F172A] text-white'
                          : 'bg-white border border-[#E2E8F0] text-[#334155] hover:border-[#0F766E]'
                      }`}
                    >
                      {sc.name || '—'}
                    </button>
                  );
                })}
              </div>

              {/* Active Sub-Category Name & Duplicate/Delete */}
              {activeSubCategory && (
                <div className="pt-2 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="flex-1">
                    <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                      {t.subCategoryNameLabel}
                    </label>
                    <input
                      type="text"
                      value={activeSubCategory.name}
                      onChange={(e) =>
                        updateActiveSubCategory((sc) => ({
                          ...sc,
                          name: e.target.value,
                        }))
                      }
                      className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleDuplicateSubCategory}
                      className="h-10 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] inline-flex items-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{t.duplicateSubCategoryBtn}</span>
                    </button>
                    {draft.subCategories.length > 1 && (
                      <button
                        type="button"
                        onClick={handleDeleteSubCategory}
                        className="h-10 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold text-red-600 hover:bg-red-50 inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t.deleteSubCategoryBtn}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Formula Help Note */}
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-3 text-xs text-[#475569] flex flex-wrap items-center justify-between gap-2">
              <span>{t.formulaHelpText}</span>
              <span className="font-mono font-semibold text-[#0F766E]">
                {t.formulaPreviewSample}
              </span>
            </div>

            {/* Active Sub-Category Components List */}
            {activeSubCategory && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    {activeSubCategory.name} · {t.componentsTitle} (
                    {activeSubCategory.components.length})
                  </h2>
                  <button
                    type="button"
                    onClick={addComponent}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#0F766E] text-xs font-semibold text-[#0F766E] hover:bg-[#F0FDFA] inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.addComponentBtn}</span>
                  </button>
                </div>

                <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl">
                  {activeSubCategory.components.map((comp) => {
                    const sizeVal = validateFormula(comp.sizeFormula, lang);
                    const qtyVal = validateFormula(comp.qtyFormula, lang);
                    const heightVal =
                      comp.category === 'glass'
                        ? validateFormula(comp.heightFormula || '', lang)
                        : { valid: true };

                    const sampleW = 48 * 16;
                    const sampleH = 48 * 16;
                    const sampleSize = evaluateFormula(
                      comp.sizeFormula,
                      sampleW,
                      sampleH,
                      lang,
                      measurementSettings.mode
                    );
                    const sampleHeight =
                      comp.category === 'glass'
                        ? evaluateFormula(
                            comp.heightFormula || '',
                            sampleW,
                            sampleH,
                            lang,
                            measurementSettings.mode
                          )
                        : null;
                    const sampleQty = evaluateFormula(
                      comp.qtyFormula,
                      sampleW,
                      sampleH,
                      lang,
                      measurementSettings.mode
                    );

                    return (
                      <div key={comp.id} className="p-4 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                          <div className="sm:col-span-4">
                            <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                              {t.categoryLabel}
                            </label>
                            <select
                              value={
                                comp.category === 'interlock'
                                  ? 'interlock_pipe'
                                  : comp.category
                              }
                              onChange={(e) => {
                                const nextCat = e.target.value as ComponentCategory;
                                updateComponent(comp.id, {
                                  category: nextCat,
                                  orientation:
                                    nextCat === 'glass'
                                      ? 'both'
                                      : comp.orientation === 'both'
                                        ? 'width'
                                        : comp.orientation ||
                                          inferOrientation(comp),
                                  heightFormula:
                                    nextCat === 'glass'
                                      ? comp.heightFormula || 'H - 4'
                                      : comp.heightFormula,
                                });
                              }}
                              className="w-full h-10 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold text-[#0F172A]"
                            >
                              {componentTypes.map((ct) => (
                                <option key={ct.id} value={ct.id}>
                                  {lang === 'gu'
                                    ? ct.labelGu || ct.labelEn
                                    : ct.labelEn}
                                </option>
                              ))}
                              {!componentTypes.some(
                                (ct) =>
                                  ct.id ===
                                  (comp.category === 'interlock'
                                    ? 'interlock_pipe'
                                    : comp.category)
                              ) && (
                                <option value={comp.category}>
                                  {getCategoryLabel(
                                    comp.category,
                                    lang,
                                    componentTypes
                                  )}
                                </option>
                              )}
                            </select>
                          </div>

                          <div className="sm:col-span-3">
                            <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                              {t.orientationLabel}
                            </label>
                            <select
                              value={comp.orientation || inferOrientation(comp)}
                              onChange={(e) =>
                                updateComponent(comp.id, {
                                  orientation: e.target.value as CutOrientation,
                                })
                              }
                              className="w-full h-10 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold text-[#0F766E]"
                            >
                              <option value="width">{t.orientWidth}</option>
                              <option value="height">{t.orientHeight}</option>
                              <option value="both">{t.orientBoth}</option>
                            </select>
                          </div>

                          <div className="sm:col-span-3">
                            <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                              {t.componentNameLabel}
                            </label>
                            <input
                              type="text"
                              value={comp.name}
                              onChange={(e) =>
                                updateComponent(comp.id, {
                                  name: e.target.value,
                                })
                              }
                              className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#0F172A]"
                            />
                          </div>

                          <div className="sm:col-span-2 flex justify-end">
                            <button
                              type="button"
                              onClick={() => removeComponent(comp.id)}
                              className="h-10 px-3 rounded-lg border border-[#E2E8F0] text-red-600 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                              aria-label={t.removeComponentBtn}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{t.removeComponentBtn}</span>
                            </button>
                          </div>
                        </div>

                        {/* Formulas Row */}
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                          <div
                            className={
                              comp.category === 'glass'
                                ? 'sm:col-span-4'
                                : 'sm:col-span-7'
                            }
                          >
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-[11px] font-semibold text-[#64748B]">
                                {comp.category === 'glass'
                                  ? t.glassWidthFormulaLabel
                                  : t.sizeFormulaLabel}
                              </label>
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenKeyboard(
                                    measurementSettings.mode === 'point'
                                      ? t.insertPointVal
                                      : t.insertInchDora,
                                    0,
                                    (units) => {
                                      const lit = formatMeasurement(
                                        units,
                                        measurementSettings
                                      );
                                      updateComponent(comp.id, {
                                        sizeFormula: comp.sizeFormula
                                          ? `${comp.sizeFormula} ${lit}`
                                          : lit,
                                      });
                                    }
                                  )
                                }
                                className="text-[11px] font-semibold text-[#0F766E] hover:underline inline-flex items-center gap-1"
                              >
                                <Calculator className="w-3 h-3" />
                                <span>
                                  {measurementSettings.mode === 'point'
                                    ? t.insertPointVal
                                    : t.insertInchDora}
                                </span>
                              </button>
                            </div>
                            <input
                              type="text"
                              value={comp.sizeFormula}
                              onChange={(e) =>
                                updateComponent(comp.id, {
                                  sizeFormula: e.target.value,
                                })
                              }
                              className={`w-full h-10 px-3 rounded-lg border font-mono text-xs font-semibold ${
                                sizeVal.valid
                                  ? 'border-[#E2E8F0] text-[#0F172A]'
                                  : 'border-red-400 bg-red-50 text-red-700'
                              }`}
                            />
                            {!sizeVal.valid && (
                              <p className="text-[11px] text-red-600 mt-1 flex items-center gap-1">
                                <AlertCircle className="w-3 h-3 shrink-0" />
                                <span>{sizeVal.error}</span>
                              </p>
                            )}
                          </div>

                          {comp.category === 'glass' && (
                            <div className="sm:col-span-4">
                              <div className="flex items-center justify-between mb-1">
                                <label className="text-[11px] font-semibold text-[#64748B]">
                                  {t.glassHeightFormulaLabel}
                                </label>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenKeyboard(
                                      measurementSettings.mode === 'point'
                                        ? t.insertPointVal
                                        : t.insertInchDora,
                                      0,
                                      (units) => {
                                        const lit = formatMeasurement(
                                          units,
                                          measurementSettings
                                        );
                                        const cur = comp.heightFormula || '';
                                        updateComponent(comp.id, {
                                          heightFormula: cur
                                            ? `${cur} ${lit}`
                                            : lit,
                                        });
                                      }
                                    )
                                  }
                                  className="text-[11px] font-semibold text-[#0F766E] hover:underline inline-flex items-center gap-1"
                                >
                                  <Calculator className="w-3 h-3" />
                                  <span>
                                    {measurementSettings.mode === 'point'
                                      ? t.insertPointVal
                                      : t.insertInchDora}
                                  </span>
                                </button>
                              </div>
                              <input
                                type="text"
                                value={comp.heightFormula || ''}
                                onChange={(e) =>
                                  updateComponent(comp.id, {
                                    heightFormula: e.target.value,
                                  })
                                }
                                className={`w-full h-10 px-3 rounded-lg border font-mono text-xs font-semibold ${
                                  heightVal.valid
                                    ? 'border-[#E2E8F0] text-[#0F172A]'
                                    : 'border-red-400 bg-red-50 text-red-700'
                                }`}
                              />
                              {!heightVal.valid && (
                                <p className="text-[11px] text-red-600 mt-1 flex items-center gap-1">
                                  <AlertCircle className="w-3 h-3 shrink-0" />
                                  <span>{heightVal.error}</span>
                                </p>
                              )}
                            </div>
                          )}

                          <div
                            className={
                              comp.category === 'glass'
                                ? 'sm:col-span-4'
                                : 'sm:col-span-5'
                            }
                          >
                            <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                              {t.qtyFormulaLabel}
                            </label>
                            <input
                              type="text"
                              value={comp.qtyFormula}
                              onChange={(e) =>
                                updateComponent(comp.id, {
                                  qtyFormula: e.target.value,
                                })
                              }
                              className={`w-full h-10 px-3 rounded-lg border font-mono text-xs font-semibold ${
                                qtyVal.valid
                                  ? 'border-[#E2E8F0] text-[#0F172A]'
                                  : 'border-red-400 bg-red-50 text-red-700'
                              }`}
                            />
                            {!qtyVal.valid && (
                              <p className="text-[11px] text-red-600 mt-1 flex items-center gap-1">
                                <AlertCircle className="w-3 h-3 shrink-0" />
                                <span>{qtyVal.error}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Live Sample Preview */}
                        <div className="text-[11px] text-[#64748B] font-mono tabular-nums flex items-center justify-between pt-1">
                          <span>W=48, H=48:</span>
                          <span className="font-semibold text-[#0F172A]">
                            {sampleSize.ok && sampleSize.units !== undefined
                              ? comp.category === 'glass' &&
                                sampleHeight?.ok &&
                                sampleHeight.units !== undefined
                                ? `${formatMeasurement(sampleSize.units, measurementSettings)} × ${formatMeasurement(sampleHeight.units, measurementSettings)}`
                                : formatMeasurement(
                                    sampleSize.units,
                                    measurementSettings
                                  )
                              : '—'}{' '}
                            · Qty{' '}
                            {sampleQty.ok && sampleQty.valueInches !== undefined
                              ? Math.round(sampleQty.valueInches)
                              : '—'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Save Button */}
            <div className="pt-2 flex items-center justify-end gap-3">
              {savedNotice && (
                <span className="text-xs font-semibold text-[#0F766E] inline-flex items-center gap-1">
                  <Check className="w-4 h-4" />
                  <span>{t.saveSystemBtn}</span>
                </span>
              )}
              <button
                type="button"
                disabled={hasValidationErrors}
                onClick={handleSave}
                className={`min-h-[44px] px-6 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
                  hasValidationErrors
                    ? 'bg-[#CBD5E1] text-[#64748B] cursor-not-allowed'
                    : 'bg-[#0F766E] text-white hover:bg-[#115E59]'
                }`}
              >
                <Save className="w-4 h-4" />
                <span>{t.saveSystemBtn}</span>
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
