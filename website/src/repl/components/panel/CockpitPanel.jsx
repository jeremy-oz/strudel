import { useEffect, useRef, useState } from 'react';

/**
 * CockpitPanel - A visualization dashboard that displays multiple canvas-based visualizations
 * in a grid layout. Each visualization type (cyclewheel, pianoroll, spiral, etc.) gets its own canvas.
 */
export function CockpitPanel({ context, isPopout = false }) {
  const canvasRefs = useRef({});
  const containerRef = useRef(null);
  const [visualizations, setVisualizations] = useState([]);

  // Track which visualization types are active
  useEffect(() => {
    if (!context?.activeCode) return;

    // Parse the code to detect which visualizations are being used
    const code = context.activeCode;
    const vizTypes = [];

    // Check for each visualization type in the code
    const vizPatterns = [
      { name: 'cyclewheel', regex: /\.cyclewheel\s*\(/g, defaultSize: 'square' },
      { name: 'circleview', regex: /\.circleview\s*\(/g, defaultSize: 'square' },
      { name: 'spiral', regex: /\.spiral\s*\(/g, defaultSize: 'square' },
      { name: 'pitchwheel', regex: /\.pitchwheel\s*\(/g, defaultSize: 'square' },
      { name: 'pianoroll', regex: /\.pianoroll\s*\(/g, defaultSize: 'wide' },
      { name: 'punchcard', regex: /\.punchcard\s*\(/g, defaultSize: 'wide' },
    ];

    vizPatterns.forEach(({ name, regex, defaultSize }) => {
      if (regex.test(code)) {
        vizTypes.push({ name, size: defaultSize });
      }
    });

    setVisualizations(vizTypes);
  }, [context?.activeCode]);

  // Initialize canvases when visualizations change
  useEffect(() => {
    // Create canvas contexts for the drawing system
    visualizations.forEach(({ name }) => {
      const canvas = canvasRefs.current[name];
      if (canvas && !canvas.cockpitContext) {
        canvas.cockpitContext = canvas.getContext('2d', { willReadFrequently: true });

        // Handle resize
        const updateSize = () => {
          const rect = canvas.getBoundingClientRect();
          const pixelRatio = window.devicePixelRatio || 1;
          canvas.width = rect.width * pixelRatio;
          canvas.height = rect.height * pixelRatio;
        };
        updateSize();

        const resizeObserver = new ResizeObserver(updateSize);
        resizeObserver.observe(canvas);
        canvas.resizeObserver = resizeObserver;
      }
    });

    return () => {
      // Cleanup resize observers
      Object.values(canvasRefs.current).forEach(canvas => {
        if (canvas?.resizeObserver) {
          canvas.resizeObserver.disconnect();
        }
      });
    };
  }, [visualizations]);

  // Expose canvas contexts to the StrudelMirror editor for the drawing system
  useEffect(() => {
    if (context?.editorRef?.current) {
      context.editorRef.current.cockpitCanvases = canvasRefs.current;
    }
  }, [context, visualizations]);

  if (visualizations.length === 0) {
    return (
      <div className="flex items-center justify-center h-full bg-stone-900 text-stone-400 p-8">
        <div className="text-center">
          <div className="text-6xl mb-4">🎛️</div>
          <h3 className="text-xl font-bold mb-2">Cockpit Mode</h3>
          <p className="text-sm">
            Add visualizations to your code to see them appear here:
          </p>
          <ul className="text-sm mt-4 space-y-1 text-left max-w-md mx-auto">
            <li className="font-mono text-blue-400">.cyclewheel()</li>
            <li className="font-mono text-blue-400">.pianoroll()</li>
            <li className="font-mono text-blue-400">.spiral()</li>
            <li className="font-mono text-blue-400">.pitchwheel()</li>
          </ul>
        </div>
      </div>
    );
  }

  // Adjust styling based on whether we're in a popup or in-panel
  const containerClassName = isPopout
    ? "w-screen h-screen bg-background p-4 overflow-auto"
    : "h-full w-full p-4 overflow-auto";

  return (
    <div
      ref={containerRef}
      className={containerClassName}
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
        gridAutoRows: 'minmax(200px, auto)',
        gap: '1rem',
        alignContent: 'start',
      }}
    >
      {visualizations.map(({ name, size }) => (
        <div
          key={name}
          className="relative bg-lineHighlight rounded overflow-hidden border border-foreground/10"
          style={{
            gridColumn: size === 'wide' ? 'span 2' : 'span 1',
            minHeight: size === 'wide' ? '150px' : '200px',
          }}
        >
          <div className="absolute top-2 left-2 z-10 bg-background/80 px-2 py-1 rounded text-xs font-mono text-foreground/60">
            {name}
          </div>
          <canvas
            ref={(el) => {
              if (el) canvasRefs.current[name] = el;
            }}
            className="w-full h-full"
            style={{
              imageRendering: 'auto',
            }}
          />
        </div>
      ))}
    </div>
  );
}
