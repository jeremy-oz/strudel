import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CockpitPanel } from './CockpitPanel';

/**
 * CockpitPopout - Opens the cockpit visualizations in a separate browser window
 * This allows users to move visualizations to a different screen/monitor
 */
export function CockpitPopout({ context }) {
  const [popoutWindow, setPopoutWindow] = useState(null);
  const [isReady, setIsReady] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    // Open a new window for the cockpit
    const win = window.open(
      '',
      'StrudelCockpit',
      'width=800,height=600,menubar=no,toolbar=no,location=no,status=no'
    );

    if (!win) {
      console.error('Failed to open popup window. Check if popups are blocked.');
      return;
    }

    // Setup the popup window
    win.document.title = 'Strudel Cockpit';

    // Copy all stylesheets from the main window to the popup
    const stylesheets = Array.from(document.styleSheets);
    stylesheets.forEach((stylesheet) => {
      try {
        if (stylesheet.href) {
          // External stylesheet
          const link = win.document.createElement('link');
          link.rel = 'stylesheet';
          link.href = stylesheet.href;
          win.document.head.appendChild(link);
        } else if (stylesheet.cssRules) {
          // Inline stylesheet
          const style = win.document.createElement('style');
          Array.from(stylesheet.cssRules).forEach((rule) => {
            style.appendChild(win.document.createTextNode(rule.cssText));
          });
          win.document.head.appendChild(style);
        }
      } catch (e) {
        // CORS issues with external stylesheets - ignore
        console.warn('Could not copy stylesheet:', e);
      }
    });

    // Add base styles for the popup
    const style = win.document.createElement('style');
    style.textContent = `
      body {
        margin: 0;
        padding: 0;
        overflow: hidden;
        font-family: system-ui, -apple-system, sans-serif;
      }
      #cockpit-root {
        width: 100vw;
        height: 100vh;
      }
    `;
    win.document.head.appendChild(style);

    // Create root element
    const root = win.document.createElement('div');
    root.id = 'cockpit-root';
    win.document.body.appendChild(root);

    containerRef.current = root;
    setPopoutWindow(win);
    setIsReady(true);

    // Handle window close
    const handleBeforeUnload = () => {
      setPopoutWindow(null);
      setIsReady(false);
    };
    win.addEventListener('beforeunload', handleBeforeUnload);

    // Cleanup
    return () => {
      if (win && !win.closed) {
        win.removeEventListener('beforeunload', handleBeforeUnload);
        win.close();
      }
    };
  }, []);

  // Show a placeholder in the main window
  if (!isReady || !popoutWindow || popoutWindow.closed) {
    return (
      <div className="h-full w-full flex items-center justify-center">
        <div className="text-center text-foreground p-8">
          <div className="text-6xl mb-4">🪟</div>
          <h3 className="text-xl font-bold mb-2">Cockpit opened in separate window</h3>
          <p className="text-sm text-foreground/60">
            Visualizations appear in the popup window.
          </p>
          {popoutWindow && popoutWindow.closed && (
            <p className="text-sm text-red-400 mt-4">
              The window was closed. Disable and re-enable cockpit mode to reopen it.
            </p>
          )}
        </div>
      </div>
    );
  }

  // Render the CockpitPanel in the popup window using a portal
  return (
    <>
      {createPortal(
        <CockpitPanel context={context} isPopout={true} />,
        containerRef.current
      )}
      <div className="h-full w-full flex items-center justify-center">
        <div className="text-center text-foreground p-8">
          <div className="text-6xl mb-4">🪟</div>
          <h3 className="text-xl font-bold mb-2">Cockpit opened in separate window</h3>
          <p className="text-sm text-foreground/60">
            Visualizations appear in the popup window.
          </p>
        </div>
      </div>
    </>
  );
}
