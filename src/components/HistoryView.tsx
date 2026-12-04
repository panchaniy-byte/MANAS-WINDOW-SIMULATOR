import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCode2,
  FolderOpen,
  Trash2,
  Upload,
} from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import {
  ActiveProject,
  ComponentTypeOption,
  HistoryRecord,
  Language,
  MeasurementSettings,
  ProjectRecord,
  WindowSystem,
} from '../types/window';
import { formatMeasurement } from '../utils/inchDora';
import {
  BackupPayload,
  createBackupPayload,
  parseBackupPayload,
} from '../utils/storage';

interface HistoryViewProps {
  lang: Language;
  history: HistoryRecord[];
  systems: WindowSystem[];
  componentTypes: ComponentTypeOption[];
  measurementSettings: MeasurementSettings;
  activeProject: ActiveProject;
  projects?: ProjectRecord[];
  activeProjectId?: string;
  onLoadHistory: (record: HistoryRecord) => void;
  onDeleteHistory: (id: string) => void;
  onRestoreBackup: (payload: BackupPayload) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  lang,
  history,
  systems,
  componentTypes,
  measurementSettings,
  activeProject,
  projects,
  activeProjectId,
  onLoadHistory,
  onDeleteHistory,
  onRestoreBackup,
}) => {
  const t = TRANSLATIONS[lang];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importStatus, setImportStatus] = useState<{
    type: 'success' | 'error';
    msg: string;
  } | null>(null);

  const handleExportJson = () => {
    const payload = createBackupPayload(
      systems,
      activeProject,
      history,
      lang,
      componentTypes,
      measurementSettings,
      projects,
      activeProjectId
    );
    const jsonString = JSON.stringify(payload, null, 2);
    const filename = `manas-window-backup-${new Date().toISOString().slice(0, 10)}.json`;

    const bridge = (
      window as unknown as {
        ManasAndroid?: { saveTextFile?: (name: string, mime: string, text: string) => void };
      }
    ).ManasAndroid;
    if (bridge?.saveTextFile) {
      bridge.saveTextFile(filename, 'application/json', jsonString);
      return;
    }

    const blob = new Blob([jsonString], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseBackupPayload(text);
      if (!parsed) {
        setImportStatus({ type: 'error', msg: t.importError });
      } else {
        onRestoreBackup(parsed);
        setImportStatus({ type: 'success', msg: t.importSuccess });
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  const handleDownloadStandaloneHtml = async () => {
    try {
      const triggerDownload = (htmlContent: string) => {
        const bridge = (
          window as unknown as {
            ManasAndroid?: { saveTextFile?: (name: string, mime: string, text: string) => void };
          }
        ).ManasAndroid;
        if (bridge?.saveTextFile) {
          bridge.saveTextFile('index.html', 'text/html', htmlContent);
          setImportStatus({ type: 'success', msg: t.downloadHtmlSuccess });
          return;
        }
        const blob = new Blob([htmlContent], {
          type: 'text/html;charset=utf-8',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'index.html';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        setImportStatus({ type: 'success', msg: t.downloadHtmlSuccess });
      };

      const isDevMode = Boolean(
        document.querySelector('script[src*="/src/main.tsx"]')
      );

      if (!isDevMode) {
        const clone = document.documentElement.cloneNode(true) as HTMLElement;
        const rootEl = clone.querySelector('#root');
        if (rootEl) rootEl.innerHTML = '';
        triggerDownload('<!doctype html>\n' + clone.outerHTML);
        return;
      }

      const res = await fetch('/manas-window-standalone.html');
      if (!res.ok) {
        throw new Error('Standalone HTML endpoint unavailable');
      }
      const htmlText = await res.text();
      if (htmlText.includes('/src/main.tsx')) {
        throw new Error('Received dev HTML instead of standalone bundle');
      }
      triggerDownload(htmlText);
    } catch {
      setImportStatus({ type: 'error', msg: t.downloadHtmlError });
    }
  };

  return (
    <div className="space-y-6">
      {/* Offline JSON Backup & Restore */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#0F172A]">
              {t.backupSectionTitle}
            </h2>
            <p className="text-xs sm:text-sm text-[#64748B] max-w-2xl">
              {t.backupSectionDesc}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportJson}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#1E293B] inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>{t.exportJsonBtn}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold hover:bg-[#F8FAFC] inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Upload className="w-4 h-4 text-[#0F766E]" />
              <span>{t.importJsonBtn}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadStandaloneHtml}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] inline-flex items-center gap-2 whitespace-nowrap"
            >
              <FileCode2 className="w-4 h-4" />
              <span>{t.downloadHtmlBtn}</span>
            </button>
          </div>
        </div>

        {importStatus && (
          <div
            className={`mt-4 p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
              importStatus.type === 'success'
                ? 'bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E]'
                : 'bg-red-50 border border-red-200 text-red-700'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{importStatus.msg}</span>
          </div>
        )}
      </section>

      {/* Saved Calculation History */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6">
        <h2 className="text-base font-bold text-[#0F172A] pb-3 border-b border-[#E2E8F0]">
          {t.savedProjectsTitle} ({history.length})
        </h2>

        {history.length === 0 ? (
          <p className="py-10 text-sm text-[#64748B] text-center">
            {t.noHistoryMsg}
          </p>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {history.map((rec) => {
              const totalQty = rec.entries.reduce((s, e) => s + e.qty, 0);
              return (
                <div
                  key={rec.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-sm font-bold text-[#0F172A] truncate">
                      {rec.projectName}
                    </h3>
                    <p className="text-xs text-[#64748B] tabular-nums">
                      {new Date(rec.savedAt).toLocaleString()} · {totalQty}{' '}
                      {t.windowsCount}
                    </p>
                    <p className="text-xs text-[#475569] font-mono truncate tabular-nums">
                      {rec.entries
                        .slice(0, 4)
                        .map(
                          (e) =>
                            `${e.name} (${formatMeasurement(e.widthUnits, measurementSettings)}×${formatMeasurement(e.heightUnits, measurementSettings)})`
                        )
                        .join(' · ')}
                      {rec.entries.length > 4 ? ' …' : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadHistory(rec)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>{t.loadProject}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteHistory(rec.id)}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-red-600 hover:bg-red-50 inline-flex items-center gap-1.5"
                      aria-label={t.delete}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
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
