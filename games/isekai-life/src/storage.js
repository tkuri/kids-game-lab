import { importSave, validateSave } from './sim/save.js';
import { createLife, settlePending } from './sim/life.js';

export const SAVE_KEY = 'kids-game-lab:isekai-life:v1';
export const BACKUP_KEY = `${SAVE_KEY}:backup`;

// A full snapshot is the transaction boundary. Backup failure never damages the current save.
export function writeSave(storage, state, { protect = false } = {}) {
  try {
    const text = JSON.stringify(validateSave(state));
    const previous = storage.getItem(SAVE_KEY);
    if (protect && previous) return { ok: false, message: '元のセーブを保護しています。復元かファイル読込を選んでね。' };
    if (previous) {
      importSave(previous);
      storage.setItem(BACKUP_KEY, previous);
    }
    storage.setItem(SAVE_KEY, text);
    return { ok: true, message: '保存したよ' };
  } catch {
    return { ok: false, message: 'この端末に保存できません。遊べるけれど、ファイルに書き出しておこう。' };
  }
}

export function loadSave(storage) {
  try {
    const text = storage.getItem(SAVE_KEY);
    if (!text) return { state: createLife(), exists: false, protect: false, saved: true, message: '' };
    try {
      const { state, refund } = settlePending(importSave(text));
      const result = refund ? writeSave(storage, state) : { ok: true };
      return { state, exists: true, protect: false, saved: result.ok, message: refund ? `未確定の買いものを返品し、${refund.toLocaleString('ja-JP')}円を返金したよ。${result.ok ? '' : result.message}` : '' };
    } catch {
      return { state: createLife(), exists: true, protect: true, saved: false, message: 'セーブを読みこめません。元のデータは残しています。せっていからバックアップを復元するかファイルを読みこんでね。' };
    }
  } catch {
    return { state: createLife(), exists: false, protect: false, saved: false, message: '保存が使えません。ファイルに書き出しながら遊べるよ。' };
  }
}

export function restoreBackup(storage) {
  const state = settlePending(importSave(storage.getItem(BACKUP_KEY))).state;
  // Validate before touching either key. Keep the backup as the recovery source.
  storage.setItem(SAVE_KEY, JSON.stringify(state));
  return state;
}

export function replaceSave(storage, state) {
  const text = JSON.stringify(validateSave(state));
  const previous = storage.getItem(SAVE_KEY);
  if (previous) storage.setItem(BACKUP_KEY, previous);
  storage.setItem(SAVE_KEY, text);
}
