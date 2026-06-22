import { useEffect, useState } from 'react';
import { logger } from '@strudel/core';
import cx from '@src/cx.mjs';
import { useSettings } from '../../../settings.mjs';
import {
  folderName,
  forgetFolder,
  isSupported,
  pickFolder,
  restoreFolder,
  writeToFolder,
} from '../../versioning/folderSync.mjs';
import {
  commitHistory,
  decodeEntry,
  diffEntries,
  formatTime,
  loadHistory,
  HISTORY_FILE,
} from '../../versioning/history.mjs';
import { confirmDialog } from '../../util.mjs';

function DiffView({ diff }) {
  if (!diff || diff.length === 0) return <span className="text-muted text-xs">no changes</span>;
  const changed = diff.filter((l) => l.type !== 'equal');
  if (changed.length === 0) return <span className="text-muted text-xs">identical to previous</span>;
  return (
    <>
      {diff.map((l, i) => {
        if (l.type === 'equal') return null;
        return (
          <div
            key={i}
            className={cx(
              'text-[11px] font-mono whitespace-pre-wrap',
              l.type === 'add' && 'text-green-400',
              l.type === 'remove' && 'text-red-400',
            )}
          >
            {l.type === 'add' ? '+' : '-'} {l.line}
          </div>
        );
      })}
    </>
  );
}

export function VersioningTab({ context }) {
  const { fontFamily } = useSettings();
  const [folder, setFolder] = useState(null);
  const [history, setHistory] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [label, setLabel] = useState('');
  const [status, setStatus] = useState('');
  const supported = isSupported();

  useEffect(() => {
    restoreFolder()
      .then(async (h) => {
        if (!h) return;
        setFolder(h);
        const hist = await loadHistory(h);
        setHistory(hist);
        if (hist.length) setCursor(hist.length - 1);
      })
      .catch(() => {});
  }, []);

  const handlePick = async () => {
    try {
      const h = await pickFolder();
      setFolder(h);
      const hist = await loadHistory(h);
      setHistory(hist);
      setCursor(hist.length ? hist.length - 1 : null);
      setStatus(`${hist.length} snapshot${hist.length !== 1 ? 's' : ''} loaded`);
    } catch (e) {
      if (e.name !== 'AbortError') setStatus(e.message || String(e));
    }
  };

  const handleCommit = async () => {
    if (!folder) return;
    const code = context.editorRef?.current?.code || '';
    if (!code.trim()) {
      setStatus('Editor is empty');
      return;
    }
    const { history: next, duplicate } = await commitHistory(folder, code, label.trim());
    if (duplicate) {
      setStatus('No changes since last snapshot');
      return;
    }
    setHistory(next);
    setCursor(next.length - 1);
    setLabel('');
    setStatus('saved');
    setTimeout(() => setStatus(''), 2000);
    logger(`[versioning] snapshot #${next.length}`, 'highlight');
  };

  const handleRestore = () => {
    if (cursor === null) return;
    const code = decodeEntry(history[cursor]);
    if (!code) return;
    context.handleUpdate({ code, id: '', collection: 'user', created_at: Date.now() });
    logger(`[versioning] restored #${cursor + 1}`, 'highlight');
  };

  const handleClearHistory = async () => {
    if (!folder) return;
    const confirmed = await confirmDialog('Delete all snapshots from history file? This cannot be undone.');
    if (!confirmed) return;
    await writeToFolder(folder, HISTORY_FILE, '[]');
    setHistory([]);
    setCursor(null);
    setStatus('History cleared');
  };

  const handleDelete = async (idx) => {
    const confirmed = await confirmDialog('Delete this snapshot?');
    if (!confirmed) return;
    let next = history.filter((_, i) => i !== idx);
    next = next.filter((e, i) => i === 0 || e.hash !== next[i - 1].hash);
    await writeToFolder(folder, HISTORY_FILE, JSON.stringify(next, null, 2));
    setHistory(next);
    setCursor(null);
  };

  if (!supported)
    return (
      <div className="p-3 text-xs text-muted" style={{ fontFamily }}>
        File System Access API requires Chrome, Edge, or a Chromium browser.
      </div>
    );

  if (!folder)
    return (
      <div className="p-3 flex flex-col gap-3" style={{ fontFamily }}>
        <button
          onClick={handlePick}
          className="w-full py-3 text-sm font-medium bg-foreground text-background hover:opacity-90"
        >
          Choose folder
        </button>
        <p className="text-xs text-muted text-center">
          Choose a folder on your computer where your pattern history will be saved. You only need to do this once.
        </p>
      </div>
    );

  const total = history.length;

  return (
    <div className="w-full h-full flex flex-col overflow-hidden" style={{ fontFamily }}>
      {/* commit bar */}
      <div className="shrink-0 flex gap-1 p-2 border-b border-muted">
        <input
          className="grow bg-background text-xs h-8 border border-muted text-foreground px-2 focus:outline-none focus:border-foreground"
          placeholder="optional label…"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleCommit()}
        />
        <button onClick={handleCommit} className="px-3 text-xs bg-foreground text-background hover:opacity-80 shrink-0">
          save snapshot
        </button>
      </div>

      {/* snapshot list */}
      <ul className="flex-1 overflow-auto text-xs">
        {total === 0 && (
          <li className="p-3 text-muted border-b border-muted">
            No snapshots yet. Write something and hit "save snapshot".
          </li>
        )}
        {[...history].reverse().map((entry, revIdx) => {
          const idx = total - 1 - revIdx;
          const selected = idx === cursor;
          const entryDiff = selected ? diffEntries(history[idx - 1] ?? null, history[idx] ?? null) : null;
          return (
            <li key={entry.ts} className="border-b border-muted">
              {/* row */}
              <div
                onClick={() => setCursor(selected ? null : idx)}
                className={cx(
                  'flex justify-between items-baseline gap-2 px-2 py-1 cursor-pointer hover:bg-foreground/5',
                  selected && 'bg-foreground/10',
                )}
              >
                <span className={cx('text-foreground text-[10px] shrink-0', selected && 'font-bold')}>
                  {formatTime(entry.ts)}
                </span>
                {entry.label && (
                  <span className="text-[11px] text-right truncate" title={entry.label}>
                    {entry.label}
                  </span>
                )}
              </div>
              {/* inline diff dropdown */}
              {selected && (
                <div className="border-t border-muted bg-background px-2 pt-1 pb-2">
                  <div className="max-h-48 overflow-auto">
                    <DiffView diff={entryDiff} />
                  </div>
                  <div className="mt-2 flex justify-between">
                    <button
                      onClick={handleRestore}
                      className="px-3 py-1 text-[11px] bg-foreground text-background hover:opacity-80"
                    >
                      restore
                    </button>
                    <button
                      onClick={() => handleDelete(idx)}
                      className="px-3 py-1 text-[11px] border border-muted hover:border-red-400 hover:text-red-400"
                    >
                      delete
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {/* folder toolbar */}
      <div className="shrink-0 border-t border-muted">
        <div className="flex gap-1 px-2 py-1">
          <button
            onClick={handlePick}
            className="flex-1 py-1 text-[11px] border border-muted hover:border-foreground hover:bg-foreground/5"
          >
            connect folder
          </button>
          <button
            onClick={async () => {
              await forgetFolder();
              setFolder(null);
              setHistory([]);
              setCursor(null);
              setStatus('');
            }}
            className="flex-1 py-1 text-[11px] border border-muted hover:border-foreground hover:bg-foreground/5"
          >
            forget folder
          </button>
          <button
            onClick={handleClearHistory}
            className="flex-1 py-1 text-[11px] border border-muted hover:border-red-400 hover:text-red-400"
          >
            clear history
          </button>
        </div>
        <div className="flex justify-between text-[10px] text-muted px-2 pb-1">
          <span className="truncate" title={folderName(folder)}>
            {folderName(folder)}
          </span>
          {status && <span className="shrink-0 ml-2">{status}</span>}
        </div>
      </div>
    </div>
  );
}
