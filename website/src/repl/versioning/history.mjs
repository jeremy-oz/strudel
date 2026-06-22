import { code2hash, hash2code } from '@strudel/core';
import { readFromFolder, writeToFolder } from './folderSync.mjs';

export const HISTORY_FILE = 'strudel-history.json';

function encodeEntry(code, label = '') {
  return { hash: code2hash(code), ts: Date.now(), label };
}

export function decodeEntry(entry) {
  try {
    return hash2code(entry.hash);
  } catch {
    return null;
  }
}

export function formatTime(ts) {
  return new Date(ts).toLocaleString();
}

export async function loadHistory(folder) {
  const raw = await readFromFolder(folder, HISTORY_FILE);
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export async function commitHistory(folder, code, label = '') {
  const history = await loadHistory(folder);
  const entry = encodeEntry(code, label);
  if (history.length && history[history.length - 1].hash === entry.hash) {
    return { history, duplicate: true };
  }
  history.push(entry);
  await writeToFolder(folder, HISTORY_FILE, JSON.stringify(history, null, 2));
  return { history, duplicate: false };
}

// Simple LCS line diff — returns array of { type: 'equal'|'add'|'remove', line }
function lineDiff(oldText, newText) {
  const a = (oldText || '').split('\n');
  const b = (newText || '').split('\n');
  const m = a.length,
    n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--)
    for (let j = n - 1; j >= 0; j--)
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const result = [];
  let i = 0,
    j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: 'equal', line: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: 'remove', line: a[i] });
      i++;
    } else {
      result.push({ type: 'add', line: b[j] });
      j++;
    }
  }
  while (i < m) result.push({ type: 'remove', line: a[i++] });
  while (j < n) result.push({ type: 'add', line: b[j++] });
  return result;
}

export function diffEntries(prev, curr) {
  const oldCode = prev ? (decodeEntry(prev) ?? '') : '';
  const newCode = curr ? (decodeEntry(curr) ?? '') : '';
  return lineDiff(oldCode, newCode);
}
