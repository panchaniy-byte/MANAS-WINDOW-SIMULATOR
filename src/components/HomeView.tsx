import React, { useState } from 'react';
import { ArrowRight, Calculator, FileSpreadsheet, Mail, Phone, Plus, Sliders } from 'lucide-react';
import { MANAS_LOGO_SRC } from '../constants/branding';
import { TRANSLATIONS } from '../i18n/translations';
import {
  ActiveProject,
  Language,
  MeasurementSettings,
  NavTab,
  ProjectRecord,
  WindowSystem,
} from '../types/window';
import { calculateProjectSummary } from '../utils/formulaEngine';
import { formatMeasurement } from '../utils/inchDora';

interface HomeViewProps {
  lang: Language;
  project: ActiveProject;
  projects: ProjectRecord[];
  activeProjectId: string;
  systems: WindowSystem[];
  measurementSettings: MeasurementSettings;
  onChangeProjectName: (name: string) => void;
  onSelectProject: (id: string) => void;
  onCreateProject: (name: string) => void;
  onNavigate: (tab: NavTab) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  lang,
  project,
  projects,
  activeProjectId,
  systems,
  measurementSettings,
  onChangeProjectName,
  onSelectProject,
  onCreateProject,
  onNavigate,
}) => {
  const [creatingNew, setCreatingNew] = useState(false);
  const [newName, setNewName] = useState('');
  const t = TRANSLATIONS[lang];

  const summary = calculateProjectSummary(
    project.entries,
    systems,
    lang,
    measurementSettings.mode
  );
  const totalWindowCount = project.entries.reduce((sum, e) => sum + e.qty, 0);
  const totalCutPieces =
    summary.linearSummary.reduce((sum, r) => sum + r.totalPieces, 0) +
    summary.glassSummary.reduce((sum, r) => sum + r.totalPieces, 0);

  const systemMap = new Map(systems.map((s) => [s.id, s]));

  return (
    <div className="space-y-8">
      {/* Hero & Active Project Bar */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <img
                src={MANAS_LOGO_SRC}
                alt="MANAS Enterprise Aluminium & Glass Window Manufacturing"
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl object-contain bg-[#F8FAFC] border border-[#E2E8F0] p-1 shrink-0"
              />
              <div className="space-y-2">
                <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight text-balance">
                  {t.homeHeroTitle}
                </h1>
                <p className="text-sm sm:text-base text-[#475569] leading-relaxed max-w-2xl">
                  {t.homeHeroDesc}
                </p>
              </div>
            </div>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('add')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>{t.quickAddWindow}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('results')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] text-sm font-semibold hover:bg-[#F8FAFC] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#0F766E]" />
                <span>{t.viewCuttingReport}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-[#475569] text-sm font-medium hover:text-[#0F172A] hover:bg-[#F8FAFC] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Sliders className="w-4 h-4" />
                <span>{t.openSettings}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 sm:p-5 space-y-4">
            {activeProjectId && projects.some((p) => p.id === activeProjectId) ? (
              <div>
                <label
                  htmlFor="active-project-name"
                  className="block text-xs font-semibold text-[#475569] mb-1.5"
                >
                  {t.selectProjectLabel}
                </label>
                <input
                  id="active-project-name"
                  type="text"
                  value={project.name}
                  onChange={(e) => onChangeProjectName(e.target.value)}
                  placeholder={t.partyNamePlaceholder}
                  className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#E2E8F0] text-sm font-semibold text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
                />
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-white border border-[#E2E8F0] text-xs font-medium text-[#475569]">
                {projects.length === 0 ? t.noPartiesSavedYet : t.selectPartyPrompt}
              </div>
            )}

            <div className="grid grid-cols-3 gap-3 pt-1 border-t border-[#E2E8F0]">
              <div>
                <p className="text-xs text-[#64748B]">{t.totalWindows}</p>
                <p className="text-xl font-bold text-[#0F172A] tabular-nums mt-0.5">
                  {totalWindowCount}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">{t.totalPieces}</p>
                <p className="text-xl font-bold text-[#0F766E] tabular-nums mt-0.5">
                  {totalCutPieces}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#64748B]">{t.configuredSystems}</p>
                <p className="text-xl font-bold text-[#0F172A] tabular-nums mt-0.5">
                  {systems.length}
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-[#E2E8F0] space-y-2.5">
              {projects.length > 0 && (
                <div className="flex items-center gap-2">
                  <select
                    value={activeProjectId}
                    onChange={(e) => onSelectProject(e.target.value)}
                    aria-label={t.selectProjectLabel}
                    className="flex-1 h-9 px-3 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#0F766E]"
                  >
                    {!activeProjectId && (
                      <option value="">{t.selectPartyPlaceholder}</option>
                    )}
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.entries.reduce((s, e) => s + e.qty, 0)})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setCreatingNew((v) => !v)}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[#0F766E] text-xs font-semibold hover:bg-[#F0FDFA] inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.addPartyBtn}</span>
                  </button>
                </div>
              )}

              {projects.length === 0 && (
                <button
                  type="button"
                  onClick={() => setCreatingNew((v) => !v)}
                  className="w-full min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[#0F766E] text-xs font-semibold hover:bg-[#F0FDFA] inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.addPartyBtn}</span>
                </button>
              )}

              {creatingNew && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = newName.trim();
                    if (!trimmed) return;
                    onCreateProject(trimmed);
                    setNewName('');
                    setCreatingNew(false);
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={t.partyNamePlaceholder}
                    autoFocus
                    className="flex-1 h-9 px-3 rounded-lg bg-white border border-[#0F766E] text-xs font-semibold text-[#0F172A] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59]"
                  >
                    {lang === 'gu' ? 'બનાવો' : 'Create'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Two-Column Lower Section: Current Windows + Inch-Dora Quick Guide */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Project Windows */}
        <section className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
            <h2 className="text-base font-bold text-[#0F172A]">{t.recentWindows}</h2>
            {project.entries.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('add')}
                className="text-xs font-semibold text-[#0F766E] hover:text-[#115E59] inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>{t.quickAddWindow}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {project.entries.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <Calculator className="w-8 h-8 text-[#94A3B8] mx-auto" />
              <p className="text-sm text-[#64748B]">{t.noWindowsYet}</p>
              <button
                type="button"
                onClick={() => onNavigate('add')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F172A] text-white text-sm font-semibold hover:bg-[#1E293B] transition-colors inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>{t.addFirstWindow}</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {project.entries.slice(0, 6).map((entry) => {
                const sys = systemMap.get(entry.systemId);
                const sub =
                  sys?.subCategories?.find((sc) => sc.id === entry.subCategoryId) ||
                  sys?.subCategories?.[0];
                return (
                  <div
                    key={entry.id}
                    className="py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F172A] truncate">
                        {entry.name}
                      </p>
                      <p className="text-xs text-[#64748B] mt-0.5 truncate">
                        {sys?.name || '—'}
                        {sub ? ` · ${sub.name}` : ''} · Qty {entry.qty}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-mono font-semibold text-[#0F172A] tabular-nums">
                        {formatMeasurement(entry.widthUnits, measurementSettings)} ×{' '}
                        {formatMeasurement(entry.heightUnits, measurementSettings)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Measurement Guide (Inch-Dora or Point Method) */}
        <section className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-[#0F172A] pb-3 border-b border-[#E2E8F0]">
            {measurementSettings.mode === 'point'
              ? t.pointGuideTitle
              : t.inchDoraGuideTitle}
          </h2>
          {measurementSettings.mode === 'point' ? (
            <>
              <ul className="space-y-3 text-sm text-[#334155]">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-[#0F766E] shrink-0">01.</span>
                  <span>{t.pointGuide1}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-[#0F766E] shrink-0">02.</span>
                  <span>{t.pointGuide2}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-[#0F766E] shrink-0">03.</span>
                  <span>{t.pointGuide3}</span>
                </li>
              </ul>

              <div className="pt-3 border-t border-[#E2E8F0] grid grid-cols-4 gap-2 text-center">
                {[
                  { label: '1.25 in', val: '1.25' },
                  { label: '45.5 in', val: '45.5' },
                  { label: '36.75 in', val: '36.75' },
                  { label: '48 in', val: '48' },
                ].map((ex) => (
                  <div
                    key={ex.val}
                    className="py-2 px-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg"
                  >
                    <div className="text-base font-bold text-[#0F172A] tabular-nums">
                      {ex.val}
                    </div>
                    <div className="text-[11px] text-[#64748B] mt-0.5">{ex.label}</div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <ul className="space-y-3 text-sm text-[#334155]">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-[#0F766E] shrink-0">01.</span>
                  <span>{t.inchDoraGuide1}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-[#0F766E] shrink-0">02.</span>
                  <span>{t.inchDoraGuide2}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono font-bold text-[#0F766E] shrink-0">03.</span>
                  <span>{t.inchDoraGuide3}</span>
                </li>
              </ul>

              <div className="pt-3 border-t border-[#E2E8F0] grid grid-cols-4 gap-2 text-center">
                {[
                  { label: '41 in', val: '41' },
                  { label: '45 + 4d', val: '45⁴' },
                  { label: '25 + ½d', val: '25⁰"' },
                  { label: '5 + 3½d', val: '5³"' },
                ].map((ex) => (
                  <div
                    key={ex.val}
                    className="py-2 px-1 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg"
                  >
                    <div className="text-base font-bold text-[#0F172A] tabular-nums">
                      {ex.val}
                    </div>
                    <div className="text-[11px] text-[#64748B] mt-0.5">{ex.label}</div>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="pt-4 border-t border-[#E2E8F0] space-y-2.5">
            <h3 className="text-xs font-bold text-[#475569]">
              {t.careSupportTitle}
            </h3>
            <div className="flex flex-col gap-2 text-sm">
              <a
                href="tel:+919664851027"
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#0F766E] transition-colors"
              >
                <span className="inline-flex items-center gap-2 text-xs font-medium text-[#475569]">
                  <Phone className="w-4 h-4 text-[#0F766E] shrink-0" />
                  <span>{t.careNumberLabel} · <strong className="text-[#0F172A]">YASH PATEL</strong></span>
                </span>
                <span className="font-mono font-bold text-[#0F172A] tabular-nums shrink-0">
                  +919664851027
                </span>
              </a>
              <a
                href="mailto:panchaniy@gmail.com"
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#0F766E] transition-colors"
              >
                <span className="inline-flex items-center gap-2 text-xs font-medium text-[#475569]">
                  <Mail className="w-4 h-4 text-[#0F766E]" />
                  <span>{t.emailLabel}</span>
                </span>
                <span className="font-mono font-semibold text-[#0F172A] truncate">
                  panchaniy@gmail.com
                </span>
              </a>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
