/** @jsxImportSource react */
import { useState, useCallback, useRef, useEffect } from 'react';
import '@pagefind/default-ui/css/ui.css';
import './Search.css';

export default function Search() {
  const [isOpen, setIsOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const initialized = useRef(false);

  const focusInput = useCallback((query: string) => {
    const input = dialogRef.current?.querySelector<HTMLInputElement>('input[type="text"]');
    if (!input) return;
    input.focus();
    if (query) {
      input.value = query;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }, []);

  const openWith = useCallback(
    (query: string) => {
      setIsOpen(true);
      dialogRef.current?.showModal();
      if (!initialized.current) {
        initialized.current = true;
        import('@pagefind/default-ui').then(({ PagefindUI }) => {
          new PagefindUI({ element: '#pagefind-search', showSubResults: true });
          const container = document.getElementById('pagefind-search');
          if (container) {
            new MutationObserver(() => {
              const message = container.querySelector('.pagefind-ui__message');
              const existing = container.querySelector('.pagefind-missing-results');
              if (message && !existing) {
                const input = container.querySelector<HTMLInputElement>('input[type="text"]');
                const term = encodeURIComponent(`Missing doc for ${input?.value ?? ''}`);
                const p = document.createElement('p');
                p.className = 'pagefind-missing-results';
                p.innerHTML = `Missing results? <a href="https://codeberg.org/uzu/strudel/issues/new?title=${term}" target="_blank" rel="noopener noreferrer">Open an issue on Codeberg</a>.`;
                message.after(p);
              } else if (!message && existing) {
                existing.remove();
              }
            }).observe(container, { childList: true, subtree: true });
          }
          setTimeout(() => focusInput(query), 100);
        });
      } else {
        setTimeout(() => focusInput(query), 50);
      }
    },
    [focusInput],
  );

  const onOpen = useCallback(() => {
    openWith('');
  }, [openWith]);

  const onClose = useCallback(() => {
    setIsOpen(false);
    dialogRef.current?.close();
  }, []);

  const onInput = useCallback(
    (e: KeyboardEvent) => {
      openWith(e.key);
    },
    [openWith],
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isOpen || e.metaKey || e.ctrlKey || e.altKey) return;
      if (['INPUT', 'TEXTAREA'].includes((e.target as Element).tagName)) return;
      if (e.key === '/') {
        e.preventDefault();
        onOpen();
      } else if (e.key.length === 1) {
        onInput(e);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onOpen, onInput]);

  return (
    <>
      <button type="button" onClick={onOpen} className="rounded-md bg-slate-900 w-full px-2 search-button">
        <svg width="24" height="24" fill="none">
          <path
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {/* 				<span>Search</span> */}

        <span className="search-hint">
          <span className="sr-only">Press </span>

          <kbd>/</kbd>

          <span className="sr-only"> to search</span>
        </span>
      </button>

      <dialog
        ref={dialogRef}
        className="search-dialog"
        onCancel={onClose}
        onClick={(e) => {
          if (e.target === dialogRef.current) onClose();
        }}
      >
        <div id="pagefind-search" />
      </dialog>
    </>
  );
}
