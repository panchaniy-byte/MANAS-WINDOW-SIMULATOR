import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import {
  ComponentTypeOption,
  Language,
  MeasurementSettings,
  SettingsBackupPayload,
  WindowSystem,
} from '../types/window';
import {
  createSettingsBackupPayload,
  parseSettingsBackupPayload,
  SETTINGS_BACKUP_FILENAME,
} from '../utils/storage';

interface SettingsBackupSectionProps {
  lang: Language;
  systems: WindowSystem[];
  componentTypes: ComponentTypeOption[];
  measurementSettings: MeasurementSettings;
  onRestoreSettingsOnly: (payload: SettingsBackupPayload) => void;
}

interface PendingSettingsImport {
  label: string;
  payload: SettingsBackupPayload;
}

export const SettingsBackupSection: React.FC<SettingsBackupSectionProps> = ({
  lang,
  systems,
  componentTypes,
  measurementSettings,
  onRestoreSettingsOnly,
}) => {
  const t = TRANSLATIONS[lang];
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [statusNotice, setStatusNotice] = useState<{
    type: 'success' | 'error';
    msg: string;
  } | null>(null);
  const [pendingImport, setPendingImport] =
    useState<PendingSettingsImport | null>(null);

  // Download Settings (Local JSON file — settings only)
  const handleDownloadSettings = () => {
    const payload = createSettingsBackupPayload(
      systems,
      componentTypes,
      measurementSettings,
      lang
    );
    const jsonString = JSON.stringify(payload, null, 2);

    const bridge = (
      window as unknown as {
        ManasAndroid?: {
          saveTextFile?: (name: string, mime: string, text: string) => void;
        };
      }
    ).ManasAndroid;

    if (bridge?.saveTextFile) {
      bridge.saveTextFile(
        SETTINGS_BACKUP_FILENAME,
        'application/json',
        jsonString
      );
      setStatusNotice({
        type: 'success',
        msg: t.settingsDownloadSuccess,
      });
      return;
    }

    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = SETTINGS_BACKUP_FILENAME;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setStatusNotice({
      type: 'success',
      msg: t.settingsDownloadSuccess,
    });
  };

  // Upload Settings (Local JSON file -> validate -> confirmation dialog)
  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseSettingsBackupPayload(text);
      if (!parsed) {
        setStatusNotice({
          type: 'error',
          msg: t.settingsValidationError,
        });
      } else {
        setStatusNotice(null);
        setPendingImport({
          label: file.name,
          payload: parsed,
        });
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    };
    reader.onerror = () => {
      setStatusNotice({
        type: 'error',
        msg: t.settingsValidationError,
      });
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = () => {
    if (!pendingImport) return;
    onRestoreSettingsOnly(pendingImport.payload);
    setPendingImport(null);
    setStatusNotice({
      type: 'success',
      msg: t.settingsApplySuccess,
    });
  };

  return (
    <>
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0F766E] shrink-0" />
              <h2 className="text-sm font-bold text-[#0F172A]">
                {t.settingsBackupTitle}
              </h2>
            </div>
            <p className="text-xs text-[#64748B] mt-1 max-w-2xl">
              {t.settingsBackupDesc}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadSettings}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>{t.downloadSettingsBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold hover:bg-[#F8FAFC] hover:border-[#CBD5E1] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Upload className="w-4 h-4 text-[#0F766E] shrink-0" />
              <span>{t.uploadSettingsBtn}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileSelected}
              className="hidden"
            />
          </div>
        </div>

        {/* Status Notification */}
        {statusNotice && (
          <div
            role="status"
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
              statusNotice.type === 'success'
                ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E]'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {statusNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusNotice.msg}</span>
          </div>
        )}
      </section>

      {/* Confirmation Dialog before Replacing Application Settings */}
      {pendingImport && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-settings-import-title"
        >
          <div className="bg-white border border-[#E2E8F0] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3
                  id="confirm-settings-import-title"
                  className="text-base font-bold text-[#0F172A]"
                >
                  {t.settingsImportConfirmTitle}
                </h3>
                <p className="text-xs text-[#64748B]">
                  {t.settingsImportConfirmDesc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F8FAFC]"
                aria-label={t.settingsImportCancelBtn}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3.5 space-y-2 text-xs">
              <div className="font-semibold text-[#0F766E]">
                {t.settingsImportSourceFile}
              </div>
              <div className="font-mono text-[11px] text-[#475569] break-all">
                {pendingImport.label}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E2E8F0]">
                <div>
                  <span className="text-[#64748B]">
                    {t.settingsImportSummarySystems}:{' '}
                  </span>
                  <span className="font-bold text-[#0F172A]">
                    {pendingImport.payload.systems.length}
                  </span>
                </div>
                <div>
                  <span className="text-[#64748B]">
                    {t.settingsImportSummaryTypes}:{' '}
                  </span>
                  <span className="font-bold text-[#0F172A]">
                    {pendingImport.payload.componentTypes.length}
                  </span>
                </div>
                <div>
                  <span className="text-[#64748B]">
                    {t.settingsImportSummaryMode}:{' '}
                  </span>
                  <span className="font-bold text-[#0F172A]">
                    {pendingImport.payload.measurementSettings.mode === 'point'
                      ? t.modePointLabel
                      : t.modeInchDoraLabel}
                  </span>
                </div>
                <div>
                  <span className="text-[#64748B]">
                    {t.settingsImportSummaryLang}:{' '}
                  </span>
                  <span className="font-bold text-[#0F172A]">
                    {pendingImport.payload.language.toUpperCase()}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
              >
                {t.settingsImportCancelBtn}
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] inline-flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>{t.settingsImportConfirmBtn}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
