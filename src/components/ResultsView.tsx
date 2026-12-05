import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  BookmarkPlus,
  Building2,
  FileDown,
  Layers,
  LayoutList,
  Plus,
  Printer,
  Share2,
} from 'lucide-react';
import { MANAS_LOGO_SRC } from '../constants/branding';
import { getCategoryLabel, TRANSLATIONS } from '../i18n/translations';
import {
  ComponentTypeOption,
  Language,
  MeasurementSettings,
  NavTab,
  ProjectRecord,
  WindowSystem,
} from '../types/window';
import {
  calculateProjectComponents,
  sqFtToSqMeters,
  unitsToMeters,
} from '../utils/formulaEngine';
import { formatMeasurement, unitsToFloatInches } from '../utils/inchDora';
import {
  buildShareableReportText,
  exportProjectReportPdf,
} from '../utils/projectReportPdf';

interface ResultsViewProps {
  lang: Language;
  projects: ProjectRecord[];
  activeProjectId: string;
  systems: WindowSystem[];
  componentTypes: ComponentTypeOption[];
  measurementSettings: MeasurementSettings;
  onSelectProject: (id: string) => void;
  onSaveProjectToHistory: (proj: ProjectRecord) => void;
  onNavigate: (tab: NavTab) => void;
}

export const ResultsView: React.FC<ResultsViewProps> = ({
  lang,
  projects,
  activeProjectId,
  systems,
  componentTypes,
  measurementSettings,
  onSelectProject,
  onSaveProjectToHistory,
  onNavigate,
}) => {
  const t = TRANSLATIONS[lang];

  const [viewMode, setViewMode] = useState<'window_wise' | 'component_wise'>(
    'window_wise'
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [justSaved, setJustSaved] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  // Isolated calculations strictly for the selected Party / Project ONLY
  const components = useMemo(() => {
    if (!selectedProject) return null;
    return calculateProjectComponents(
      selectedProject.entries,
      systems,
      lang,
      measurementSettings.mode
    );
  }, [selectedProject, systems, lang, measurementSettings.mode]);

  const uniqueCategories = useMemo(() => {
    if (!components) return [];
    const cats = Array.from(
      new Set(components.profileCuts.map((c) => c.category))
    );
    if (components.glassRows.length > 0 && !cats.includes('glass')) {
      cats.push('glass');
    }
    return cats;
  }, [components]);

  const filteredProfileCuts = useMemo(() => {
    if (!components) return [];
    if (categoryFilter === 'glass') return [];
    if (categoryFilter === 'all') return components.profileCuts;
    return components.profileCuts.filter((c) => c.category === categoryFilter);
  }, [components, categoryFilter]);

  const filteredProfilePieces = useMemo(
    () => filteredProfileCuts.reduce((sum, r) => sum + r.totalPieces, 0),
    [filteredProfileCuts]
  );

  const filteredProfileMeters = useMemo(
    () => filteredProfileCuts.reduce((sum, r) => sum + r.totalLengthMeters, 0),
    [filteredProfileCuts]
  );

  const showProfileSection = categoryFilter !== 'glass';
  const showGlassSection =
    categoryFilter === 'all' || categoryFilter === 'glass';

  const formatWinRefs = (refs: { name: string; qty: number }[]) =>
    refs.length === 1
      ? refs[0].name
      : refs.map((r) => `${r.name} (${r.qty})`).join(', ');

  const handleSave = () => {
    if (!selectedProject || selectedProject.entries.length === 0) return;
    onSaveProjectToHistory(selectedProject);
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2500);
  };

  const handleShare = async () => {
    if (!selectedProject || !components) return;
    const text = buildShareableReportText(
      selectedProject,
      components,
      measurementSettings,
      'complete'
    );
    if (navigator.share) {
      try {
        await navigator.share({
          title: `MANAS — ${selectedProject.name}`,
          text,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard errors
    }
    setShareToast(t.shareCopiedMsg);
    setTimeout(() => setShareToast(null), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Step 1: First Select Party / Project */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4 no-print">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="results-party-select"
              className="flex items-center gap-2 text-xs font-bold text-[#0F172A] uppercase tracking-wider"
            >
              <Building2 className="w-4 h-4 text-[#0F766E]" />
              <span>{t.selectPartyResultsLabel}</span>
            </label>
            <select
              id="results-party-select"
              value={selectedProject ? selectedProject.id : ''}
              onChange={(e) => {
                onSelectProject(e.target.value);
                setCategoryFilter('all');
                setJustSaved(false);
              }}
              className="w-full h-12 px-4 rounded-xl bg-[#F8FAFC] border-2 border-[#CBD5E1] focus:bg-white focus:border-[#0F766E] text-sm font-bold text-[#0F172A] focus:outline-none"
            >
              <option value="">{t.selectPartyPlaceholder}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.entries.reduce((s, e) => s + e.qty, 0)}{' '}
                  {t.windowsCount})
                </option>
              ))}
            </select>
          </div>

          {selectedProject &&
            components &&
            selectedProject.entries.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleSave}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold hover:bg-[#F8FAFC] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {justSaved ? (
                    <BookmarkCheck className="w-4 h-4 text-[#0F766E]" />
                  ) : (
                    <BookmarkPlus className="w-4 h-4 text-[#0F766E]" />
                  )}
                  <span>{justSaved ? t.savedToHistory : t.saveToHistory}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    exportProjectReportPdf(
                      selectedProject,
                      components,
                      systems,
                      measurementSettings,
                      'complete'
                    )
                  }
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold hover:bg-[#F8FAFC] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <FileDown className="w-4 h-4 text-[#0F766E]" />
                  <span>{t.exportPdfBtn}</span>
                </button>

                {components.glassRows.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      exportProjectReportPdf(
                        selectedProject,
                        components,
                        systems,
                        measurementSettings,
                        'glass'
                      )
                    }
                    className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E] text-xs font-semibold hover:bg-[#CCFBF1] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <FileDown className="w-4 h-4 text-[#0F766E]" />
                    <span>{t.exportGlassPdfBtn}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleShare}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold hover:bg-[#F8FAFC] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Share2 className="w-4 h-4 text-[#0F766E]" />
                  <span>{t.shareReportBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#1E293B] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Printer className="w-4 h-4" />
                  <span>{t.printReport}</span>
                </button>
              </div>
            )}
        </div>

        {shareToast && (
          <div className="p-3 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] text-xs font-semibold text-[#0F766E]">
            {shareToast}
          </div>
        )}
      </section>

      {/* No Party / Project Selected State */}
      {!selectedProject ? (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-10 text-center space-y-4">
          <p className="text-base font-medium text-[#475569]">
            {projects.length === 0 ? t.noPartiesSavedYet : t.selectPartyPrompt}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('add')}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>{t.navAdd}</span>
          </button>
        </div>
      ) : selectedProject.entries.length === 0 || !components ? (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-10 text-center space-y-4">
          <h2 className="text-lg font-bold text-[#0F172A]">
            {selectedProject.name}
          </h2>
          <p className="text-sm font-medium text-[#475569]">
            {t.noWindowsInProjectShort}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('add')}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addFirstWindow}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Print Header (Selected Party Only) */}
          <div className="hidden print-only border-b border-[#0F172A] pb-3 mb-4">
            <div className="flex items-center gap-3">
              <img
                src={MANAS_LOGO_SRC}
                alt="MANAS Enterprise Logo"
                className="w-12 h-12 object-contain"
              />
              <div>
                <h1 className="text-xl font-bold text-[#0F172A]">
                  MANAS WINDOW SIMULATION — {selectedProject.name}
                </h1>
                <p className="text-xs text-[#475569]">
                  {new Date().toLocaleDateString()} ·{' '}
                  {components.totalWindowUnits} {t.windowsCount} ·{' '}
                  {components.totalProfileLengthMeters.toFixed(2)} m ·{' '}
                  {components.totalGlassSqFt.toFixed(2)} sq.ft
                </p>
              </div>
            </div>
          </div>

          {components.hasError && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800 flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{t.formulaErrorWarning}</span>
            </div>
          )}

          {/* Selected Party Summary & Two View Option Buttons */}
          <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
              <div>
                <h1 className="text-xl font-extrabold text-[#0F172A] tracking-tight">
                  {selectedProject.name}
                </h1>
                <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                  {components.totalWindowUnits} {t.windowsCount} (
                  {selectedProject.entries.length}{' '}
                  {selectedProject.entries.length === 1
                    ? 'Entry'
                    : 'Entries'}
                  ) · {components.totalProfileLengthMeters.toFixed(2)} m ·{' '}
                  {components.totalGlassSqFt.toFixed(2)} sq.ft
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 no-print">
                <button
                  type="button"
                  onClick={() => setViewMode('window_wise')}
                  className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold tracking-wide inline-flex items-center justify-center gap-2 border transition-colors whitespace-nowrap ${
                    viewMode === 'window_wise'
                      ? 'bg-[#0F766E] border-[#0F766E] text-white'
                      : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:border-[#0F766E]'
                  }`}
                >
                  <LayoutList className="w-4 h-4" />
                  <span>{t.windowWiseDetailsBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setViewMode('component_wise');
                    setCategoryFilter('all');
                  }}
                  className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold tracking-wide inline-flex items-center justify-center gap-2 border transition-colors whitespace-nowrap ${
                    viewMode === 'component_wise'
                      ? 'bg-[#0F766E] border-[#0F766E] text-white'
                      : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:border-[#0F766E]'
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  <span>{t.componentWiseDetailsBtn}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4">
                <p className="text-xs font-semibold text-[#64748B]">
                  {t.totalWindows}
                </p>
                <p className="text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
                  {components.totalWindowUnits}
                </p>
              </div>
              <div className="bg-[#F0FDFA] border border-[#99F6E4] rounded-xl p-4">
                <p className="text-xs font-semibold text-[#0F766E]">
                  {t.totalProfileReqLabel}
                </p>
                <p className="text-2xl font-bold text-[#0F766E] font-mono tabular-nums mt-1">
                  {components.totalProfileLengthMeters.toFixed(2)} m
                </p>
                <p className="text-xs text-[#0F766E] mt-0.5 font-mono tabular-nums">
                  {formatMeasurement(
                    components.totalProfileLengthUnits,
                    measurementSettings
                  )}{' '}
                  · {components.totalProfilePieces} pcs
                </p>
              </div>
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4">
                <p className="text-xs font-semibold text-[#64748B]">
                  {t.totalGlassReqLabel}
                </p>
                <p className="text-2xl font-bold text-[#0F172A] font-mono tabular-nums mt-1">
                  {components.totalGlassSqFt.toFixed(2)} sq.ft
                </p>
                <p className="text-xs text-[#64748B] mt-0.5 font-mono tabular-nums">
                  {components.totalGlassSqMeters.toFixed(3)} sq.m ·{' '}
                  {components.totalGlassPieces} pcs
                </p>
              </div>
            </div>
          </section>

          {/* BUTTON 1: WINDOW-WISE DETAILS */}
          {viewMode === 'window_wise' && (
            <div className="space-y-5">
              {components.windows.map((win, index) => {
                const profileItems = win.items.filter(
                  (i) => i.category !== 'glass'
                );
                const glassItems = win.items.filter(
                  (i) => i.category === 'glass'
                );

                return (
                  <section
                    key={win.entry.id}
                    className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-5 print-break-inside-avoid"
                  >
                    {/* Window Header & Dimensions */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-[#E2E8F0]">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#0F766E] text-white text-xs font-bold font-mono tabular-nums shrink-0">
                            #{index + 1}
                          </span>
                          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] tracking-tight break-words">
                            {win.entry.name}
                          </h2>
                        </div>
                        <p className="text-xs text-[#64748B]">
                          {win.system?.name || '—'}
                          {win.subCategory ? ` · ${win.subCategory.name}` : ''}{' '}
                          · {t.qtyLabel}:{' '}
                          <strong className="font-bold text-[#0F172A]">
                            {win.entry.qty}
                          </strong>
                        </p>
                      </div>
                      <div className="bg-[#F0FDFA] border border-[#99F6E4] rounded-xl px-4 py-2.5 shrink-0">
                        <span className="text-[11px] font-semibold text-[#0F766E] block">
                          {t.colGlassSize}
                        </span>
                        <span className="text-base sm:text-lg font-mono font-bold text-[#0F172A] tabular-nums">
                          {formatMeasurement(
                            win.entry.widthUnits,
                            measurementSettings
                          )}{' '}
                          ×{' '}
                          {formatMeasurement(
                            win.entry.heightUnits,
                            measurementSettings
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Profile Names, Cutting Sizes & Quantities */}
                    {profileItems.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-xs font-extrabold text-[#0F172A] uppercase tracking-wider">
                          {t.profileDetailsHeading}
                        </h3>
                        <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
                          <table className="w-full text-sm">
                            <thead className="bg-[#F8FAFC]">
                              <tr className="text-left text-xs text-[#475569] border-b border-[#E2E8F0]">
                                <th className="py-2.5 px-3 font-bold">
                                  {t.colProfileComponentName}
                                </th>
                                <th className="py-2.5 px-2 text-[11px] font-medium text-[#64748B]">
                                  {t.colProfileType}
                                </th>
                                <th className="py-2.5 px-2 font-bold">
                                  {t.colUsedIn}
                                </th>
                                <th className="py-2.5 px-2 font-bold text-right">
                                  {t.colCutSize}
                                </th>
                                <th className="py-2.5 px-2 font-bold text-right">
                                  {t.colPerWin}
                                </th>
                                <th className="py-2.5 px-2 font-bold text-right">
                                  {t.colQuantity}
                                </th>
                                <th className="py-2.5 px-3 font-bold text-right">
                                  {t.colTotalLength}
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F1F5F9]">
                              {profileItems.map((item) => {
                                const orientText =
                                  item.orientation === 'height'
                                    ? t.orientHeight
                                    : t.orientWidth;
                                const totalRunUnits =
                                  item.sizeUnits * item.totalQty;
                                return (
                                  <tr
                                    key={item.formulaId}
                                    className="hover:bg-[#F8FAFC]"
                                  >
                                    <td className="py-2.5 px-3 font-semibold text-[#0F172A]">
                                      {item.name}
                                    </td>
                                    <td className="py-2.5 px-2 text-[11px] font-normal text-[#64748B] whitespace-nowrap">
                                      {getCategoryLabel(
                                        item.category,
                                        lang,
                                        componentTypes
                                      )}
                                    </td>
                                    <td className="py-2.5 px-2 text-xs text-[#475569] whitespace-nowrap">
                                      {orientText}
                                    </td>
                                    <td className="py-2.5 px-2 text-right font-mono font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                                      {item.error ? (
                                        <span className="text-xs text-red-600">
                                          {item.error}
                                        </span>
                                      ) : (
                                        <div>
                                          <div>
                                            {formatMeasurement(
                                              item.sizeUnits,
                                              measurementSettings
                                            )}
                                          </div>
                                          <div className="text-[11px] font-normal text-[#64748B]">
                                            {unitsToMeters(
                                              item.sizeUnits
                                            ).toFixed(3)}{' '}
                                            m
                                          </div>
                                        </div>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-2 text-right font-mono text-[#64748B] tabular-nums">
                                      {item.perWindowQty}
                                    </td>
                                    <td className="py-2.5 px-2 text-right font-mono font-bold text-[#0F766E] tabular-nums">
                                      {item.totalQty}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                                      {unitsToMeters(totalRunUnits).toFixed(3)}{' '}
                                      m
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* Glass Sizes & Quantities */}
                    {glassItems.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-xs font-extrabold text-[#0F172A] uppercase tracking-wider">
                          {t.glassDetailsHeading}
                        </h3>
                        <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
                          <table className="w-full text-sm">
                            <thead className="bg-[#F8FAFC]">
                              <tr className="text-left text-xs text-[#475569] border-b border-[#E2E8F0]">
                                <th className="py-2.5 px-3 font-bold">
                                  {t.colComponent}
                                </th>
                                <th className="py-2.5 px-2 font-bold text-right">
                                  {t.colGlassWidth}
                                </th>
                                <th className="py-2.5 px-2 font-bold text-right">
                                  {t.colGlassHeight}
                                </th>
                                <th className="py-2.5 px-2 font-bold text-right">
                                  {t.colPerWin}
                                </th>
                                <th className="py-2.5 px-2 font-bold text-right">
                                  {t.colGlassQuantity}
                                </th>
                                <th className="py-2.5 px-3 font-bold text-right">
                                  {t.colTotalGlassArea}
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F1F5F9]">
                              {glassItems.map((item) => {
                                const wU = item.sizeUnits;
                                const hU = item.heightUnits ?? 0;
                                const singleSqFt =
                                  (Math.max(0, unitsToFloatInches(wU)) *
                                    Math.max(0, unitsToFloatInches(hU))) /
                                  144;
                                const totalSqFt = singleSqFt * item.totalQty;
                                return (
                                  <tr
                                    key={item.formulaId}
                                    className="hover:bg-[#F8FAFC]"
                                  >
                                    <td className="py-2.5 px-3 font-semibold text-[#0F172A]">
                                      {item.name}
                                    </td>
                                    <td className="py-2.5 px-2 text-right font-mono font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                                      {formatMeasurement(wU, measurementSettings)}
                                    </td>
                                    <td className="py-2.5 px-2 text-right font-mono font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                                      {formatMeasurement(hU, measurementSettings)}
                                    </td>
                                    <td className="py-2.5 px-2 text-right font-mono text-[#64748B] tabular-nums">
                                      {item.perWindowQty}
                                    </td>
                                    <td className="py-2.5 px-2 text-right font-mono font-bold text-[#0F766E] tabular-nums">
                                      {item.totalQty}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                                      <div>{totalSqFt.toFixed(2)} sq.ft</div>
                                      <div className="text-[11px] font-normal text-[#64748B]">
                                        {sqFtToSqMeters(totalSqFt).toFixed(3)}{' '}
                                        sq.m
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          {/* BUTTON 2: COMPONENT-WISE DETAILS */}
          {viewMode === 'component_wise' && (
            <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-6 print-break-inside-avoid">
              <div className="pb-3 border-b border-[#E2E8F0]">
                <h2 className="text-lg font-extrabold text-[#0F172A]">
                  {selectedProject.name} – {t.totalComponentReqSuffix}
                </h2>
              </div>

              {/* Category Filter Strip */}
              {uniqueCategories.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 no-print">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      categoryFilter === 'all'
                        ? 'bg-[#0F172A] text-white'
                        : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] hover:border-[#0F766E]'
                    }`}
                  >
                    {t.allComponentsFilter} (
                    {components.profileCuts.length + components.glassRows.length})
                  </button>
                  {uniqueCategories.map((cat) => {
                    const count =
                      cat === 'glass'
                        ? components.glassRows.length
                        : components.profileCuts.filter(
                            (c) => c.category === cat
                          ).length;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                          categoryFilter === cat
                            ? 'bg-[#0F766E] text-white'
                            : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] hover:border-[#0F766E]'
                        }`}
                      >
                        {getCategoryLabel(cat, lang, componentTypes)} ({count})
                      </button>
                    );
                  })}
                </div>
              )}

              {/* PROFILE DETAILS */}
              {showProfileSection && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-[#0F172A] tracking-wider uppercase">
                      {t.profileDetailsHeading}
                    </h3>
                    <span className="text-xs font-mono font-bold text-[#0F766E] tabular-nums">
                      {filteredProfilePieces} {t.colPieces} ·{' '}
                      {filteredProfileMeters.toFixed(3)} m
                    </span>
                  </div>

                  {filteredProfileCuts.length === 0 ? (
                    <p className="text-sm text-[#64748B]">
                      {t.noAluminiumProfilesMsg}
                    </p>
                  ) : (
                    <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
                      <table className="w-full text-sm">
                        <thead className="bg-[#F8FAFC]">
                          <tr className="text-left text-xs text-[#475569] border-b border-[#E2E8F0]">
                            <th className="py-3 px-3 font-bold">
                              {t.colProfileComponentName}
                            </th>
                            <th className="py-3 px-2 text-[11px] font-medium text-[#64748B]">
                              {t.colProfileType}
                            </th>
                            <th className="py-3 px-2 font-bold text-right">
                              {t.colReqCuttingLength}
                            </th>
                            <th className="py-3 px-2 font-bold text-right">
                              {t.colQuantity}
                            </th>
                            <th className="py-3 px-3 font-bold text-right">
                              {t.colTotalRequiredLength}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9]">
                          {filteredProfileCuts.map((row) => {
                            const orientText =
                              row.orientation === 'height'
                                ? t.orientHeight
                                : t.orientWidth;
                            return (
                              <tr key={row.key} className="hover:bg-[#F8FAFC]">
                                <td className="py-3 px-3">
                                  <div className="text-sm font-extrabold text-[#0F172A]">
                                    {formatWinRefs(row.windowRefs)}
                                  </div>
                                  <div className="text-xs font-semibold text-[#334155] mt-0.5">
                                    {row.profileName}
                                  </div>
                                  <div className="text-[11px] text-[#64748B]">
                                    {row.seriesName}
                                  </div>
                                </td>
                                <td className="py-3 px-2 text-[11px] font-normal text-[#64748B] whitespace-nowrap">
                                  {getCategoryLabel(
                                    row.category,
                                    lang,
                                    componentTypes
                                  )}
                                </td>
                                <td className="py-3 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                                  <div className="font-bold text-[#0F172A]">
                                    {formatMeasurement(
                                      row.sizeUnits,
                                      measurementSettings
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[#64748B]">
                                    {orientText} ·{' '}
                                    {row.requiredLengthMeters.toFixed(3)} m
                                  </div>
                                </td>
                                <td className="py-3 px-2 text-right font-mono font-bold text-[#0F766E] tabular-nums">
                                  {row.totalPieces}
                                </td>
                                <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                                  <div className="font-bold text-[#0F172A]">
                                    {row.totalLengthMeters.toFixed(3)} m
                                  </div>
                                  <div className="text-[11px] text-[#64748B]">
                                    {formatMeasurement(
                                      row.totalLengthUnits,
                                      measurementSettings
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* GLASS DETAILS */}
              {showGlassSection && (
                <div
                  className={`space-y-3 ${
                    showProfileSection ? 'pt-2 border-t border-[#E2E8F0]' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-[#0F172A] tracking-wider uppercase">
                      {t.glassDetailsHeading}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-xs font-mono font-bold text-[#0F172A] tabular-nums">
                        {components.totalGlassPieces} {t.colPieces} ·{' '}
                        {components.totalGlassSqFt.toFixed(2)} sq.ft (
                        {components.totalGlassSqMeters.toFixed(3)} sq.m)
                      </span>
                      {components.glassRows.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            exportProjectReportPdf(
                              selectedProject,
                              components,
                              systems,
                              measurementSettings,
                              'glass'
                            )
                          }
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E] text-xs font-semibold hover:bg-[#CCFBF1] inline-flex items-center gap-1.5 whitespace-nowrap no-print"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          <span>{t.exportGlassPdfBtn}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {components.glassRows.length === 0 ? (
                    <p className="text-sm text-[#64748B]">{t.noGlassItemsMsg}</p>
                  ) : (
                    <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
                      <table className="w-full text-sm">
                        <thead className="bg-[#F8FAFC]">
                          <tr className="text-left text-xs text-[#475569] border-b border-[#E2E8F0]">
                            <th className="py-3 px-3 font-bold">
                              {t.colComponent}
                            </th>
                            <th className="py-3 px-2 font-bold text-right">
                              {t.colGlassWidth}
                            </th>
                            <th className="py-3 px-2 font-bold text-right">
                              {t.colGlassHeight}
                            </th>
                            <th className="py-3 px-2 font-bold text-right">
                              {t.colGlassQuantity}
                            </th>
                            <th className="py-3 px-3 font-bold text-right">
                              {t.colTotalGlassArea}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9]">
                          {components.glassRows.map((row) => (
                            <tr key={row.key} className="hover:bg-[#F8FAFC]">
                              <td className="py-3 px-3">
                                <div className="text-sm font-extrabold text-[#0F172A]">
                                  {formatWinRefs(row.windowRefs)}
                                </div>
                                <div className="text-xs font-semibold text-[#334155] mt-0.5">
                                  {row.componentName}
                                </div>
                                <div className="text-[11px] text-[#64748B]">
                                  {row.seriesName}
                                </div>
                              </td>
                              <td className="py-3 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                                <div className="font-bold text-[#0F172A]">
                                  {formatMeasurement(
                                    row.widthUnits,
                                    measurementSettings
                                  )}
                                </div>
                                <div className="text-[11px] text-[#64748B]">
                                  {row.widthMeters.toFixed(3)} m
                                </div>
                              </td>
                              <td className="py-3 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                                <div className="font-bold text-[#0F172A]">
                                  {formatMeasurement(
                                    row.heightUnits,
                                    measurementSettings
                                  )}
                                </div>
                                <div className="text-[11px] text-[#64748B]">
                                  {row.heightMeters.toFixed(3)} m
                                </div>
                              </td>
                              <td className="py-3 px-2 text-right font-mono font-bold text-[#0F766E] tabular-nums">
                                {row.totalPieces}
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                                <div className="font-bold text-[#0F172A]">
                                  {row.totalSqFt.toFixed(2)} sq.ft
                                </div>
                                <div className="text-[11px] text-[#64748B]">
                                  {row.totalSqMeters.toFixed(3)} sq.m
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
};
