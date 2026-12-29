import type { AppState } from '../types';

export interface BackupPayload {
  app: 'baki-dojo';
  version: 1;
  exportedAt: string;
  data: AppState;
}

export function serializeBackup(state: AppState): string {
  const payload: BackupPayload = {
    app: 'baki-dojo',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: state,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseAndValidateBackup(rawText: string): AppState | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<BackupPayload & AppState>;
    const candidate =
      parsed && typeof parsed === 'object' && parsed.app === 'baki-dojo' && parsed.data
        ? parsed.data
        : parsed;

    if (!candidate || typeof candidate !== 'object') return null;

    const logs = Array.isArray(candidate.logs) ? candidate.logs : [];
    const calendar =
      candidate.calendar && typeof candidate.calendar === 'object'
        ? candidate.calendar
        : {};
    const personalRecords =
      candidate.personalRecords && typeof candidate.personalRecords === 'object'
        ? candidate.personalRecords
        : {};
    const prHistory =
      candidate.prHistory && typeof candidate.prHistory === 'object'
        ? candidate.prHistory
        : {};
    const customPrograms = Array.isArray(candidate.customPrograms)
      ? candidate.customPrograms
      : [];

    // Rejeter si aucun champ attendu n'est présent
    if (
      !('logs' in candidate) &&
      !('calendar' in candidate) &&
      !('personalRecords' in candidate) &&
      !('customPrograms' in candidate)
    ) {
      return null;
    }

    return {
      logs,
      calendar,
      personalRecords,
      prHistory,
      customPrograms,
      auraEnabled: typeof candidate.auraEnabled === 'boolean' ? candidate.auraEnabled : true,
      soundEnabled: typeof candidate.soundEnabled === 'boolean' ? candidate.soundEnabled : true,
    };
  } catch {
    return null;
  }
}

export function downloadBackupFile(state: AppState, filename?: string): void {
  const content = serializeBackup(state);
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || `baki-dojo-sauvegarde-${dateStamp}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
