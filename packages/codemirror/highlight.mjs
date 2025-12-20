import { StateEffect, StateField, Prec } from '@codemirror/state';
import { Decoration, EditorView } from '@codemirror/view';

export const setMiniLocations = StateEffect.define();

export const updateMiniLocations = (view, locations) => {
  view.dispatch({ effects: setMiniLocations.of(locations) });
};

/**
 * Highlights active mini locations by toggling CSS classes directly on DOM elements.
 * This avoids recreating DOM nodes, preserving CSS animations.
 */
export const highlightMiniLocations = (view, atTime, haps) => {
  // Build a map of active location IDs to their hap data (for custom styling)
  const activeHaps = new Map();
  for (const hap of haps) {
    if (!hap.context?.locations || !hap.whole) {
      continue;
    }
    for (const { start, end } of hap.context.locations) {
      const id = `${start}:${end}`;
      // Keep the most recent hap for each location
      if (!activeHaps.has(id) || activeHaps.get(id).whole.begin.lt(hap.whole.begin)) {
        activeHaps.set(id, hap);
      }
    }
  }

  // Toggle classes directly on DOM elements
  const spans = view.dom.querySelectorAll('.mini-location');
  for (const span of spans) {
    const id = span.dataset.locationId;
    const isActive = activeHaps.has(id);

    // Toggle the highlighted class
    span.classList.toggle('highlighted', isActive);

    // Handle custom styling
    if (isActive) {
      const hap = activeHaps.get(id);
      const customColor = hap.value?.color;
      const customMarkcss = hap.value?.markcss;

      if (customMarkcss) {
        span.style.cssText = customMarkcss;
      } else if (customColor) {
        span.style.setProperty('--highlight-color', customColor);
      } else {
        // Clear any previously set custom styles
        span.style.cssText = '';
      }
    } else {
      // Clear styles when not active
      span.style.cssText = '';
    }
  }
};

// State field that maintains persistent decoration spans for all mini locations.
// These spans are created once on eval and persist across frames.
// The highlighting is toggled via CSS class manipulation in highlightMiniLocations.
const miniLocations = StateField.define({
  create() {
    return Decoration.none;
  },
  update(locations, tr) {
    if (tr.docChanged) {
      locations = locations.map(tr.changes);
    }

    for (const e of tr.effects) {
      if (e.is(setMiniLocations)) {
        // Create persistent marks for each mini location
        // These marks have a stable class and data attribute for DOM-based class toggling
        const marks = e.value
          .filter(([from]) => from < tr.newDoc.length)
          .map(([from, to]) => [from, Math.min(to, tr.newDoc.length)])
          .map((range) =>
            Decoration.mark({
              class: 'mini-location',
              attributes: { 'data-location-id': range.join(':') },
            }).range(...range),
          );

        locations = Decoration.set(marks, true);
      }
    }

    return locations;
  },
  provide: (field) => EditorView.decorations.from(field),
});

export const highlightExtension = [miniLocations];

export const isPatternHighlightingEnabled = (on, config) => {
  on &&
    config &&
    setTimeout(() => {
      updateMiniLocations(config.editor, config.miniLocations);
    }, 100);
  return on ? Prec.highest(highlightExtension) : [];
};
