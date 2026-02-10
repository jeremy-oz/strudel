import { RangeSetBuilder, StateEffect, StateField, Prec } from '@codemirror/state';
import { Decoration, EditorView } from '@codemirror/view';

export const setMiniLocations = StateEffect.define();
export const showMiniLocations = StateEffect.define();
export const displayMiniLocations = StateEffect.define();
export const updateMiniLocations = (view, locations, range = null) => {
  view.dispatch({ effects: setMiniLocations.of({ locations, range }) });
};
export const highlightMiniLocations = (view, atTime, haps) => {
  view.dispatch({ effects: showMiniLocations.of({ atTime, haps }) });
};

const miniLocations = StateField.define({
  create() {
    return Decoration.none;
  },
  update(locations, tr) {
    if (tr.docChanged) {
      // codemirror must remap the marks when the document is editrd
      locations = locations.map(tr.changes);
    }

    for (let e of tr.effects) {
      if (e.is(setMiniLocations)) {
        // locations in `setMiniLocations` can come in 2 flavors
        // - [from, to] afterEval with locations obtained from the transpiler.
        // - [from, to, id] in conjunction with `getMiniLocationsFromDecorations`
        //   (id need to be stable for correct haps matching)

        // what is the block of code impacted by the change
        const [blockFrom, blockTo] = e.value.range || [0, tr.newDoc.length];
        const marks = e.value.locations
          // filter out locations that are after the doc
          .filter(([from]) => from < tr.newDoc.length)
          // locations should not overflow the document boundary
          .map(([from, to, id]) => [from, Math.min(to, tr.newDoc.length), id])
          // keep only the targeted range
          .filter(([from, to]) => blockFrom <= from && to <= blockTo)
          // build new marks
          .map((range) => {
            const id = range[2] || range.slice(0, 2).join(':');
            return Decoration.mark({
              id,
              // this green is only to verify that the decoration moves when the document is edited
              // it will be removed later, so the mark is not visible by default
              attributes: { style: `background-color: #00CA2880` },
            }).range(...range.slice(0, 2));
          });

        // ask codemirror to update the decorations :
        // - discard all existing marks, but only those within the block
        // - add the new computed marks for block
        locations = locations.update({
          add: marks,
          sort: true,
          filter: () => false,
          filterFrom: blockFrom,
          filterTo: blockTo,
        });
      }
    }

    return locations;
  },
});

const visibleMiniLocations = StateField.define({
  create() {
    return { atTime: 0, haps: new Map() };
  },
  update(visible, tr) {
    for (let e of tr.effects) {
      if (e.is(showMiniLocations)) {
        // this is called every frame to show the locations that are currently active
        // we can NOT create new marks because the context.locations haven't changed since eval time
        // this is why we need to find a way to update the existing decorations, showing the ones that have an active range
        const haps = new Map();
        for (let hap of e.value.haps) {
          if (!hap.context?.locations || !hap.whole) {
            continue;
          }
          for (let { start, end } of hap.context.locations) {
            let id = `${start}:${end}`;
            if (!haps.has(id) || haps.get(id).whole.begin.lt(hap.whole.begin)) {
              haps.set(id, hap);
            }
          }
        }
        visible = { atTime: e.value.atTime, haps };
      }
    }

    return visible;
  },
});

const displayMiniLocationsState = StateField.define({
  create() {
    return true; // default to showing miniLocations
  },
  update(display, tr) {
    for (let e of tr.effects) {
      if (e.is(displayMiniLocations)) {
        display = e.value;
      }
    }
    return display;
  },
});

// // Derive the set of decorations from the miniLocations and visibleLocations
const miniLocationHighlights = EditorView.decorations.compute(
  [miniLocations, visibleMiniLocations, displayMiniLocationsState],
  (state) => {
    // Check if miniLocations display is disabled
    const shouldDisplay = state.field(displayMiniLocationsState);
    if (!shouldDisplay) {
      return Decoration.none; // Return empty decorations if display is disabled
    }

    const iterator = state.field(miniLocations).iter();
    const { haps } = state.field(visibleMiniLocations);
    const builder = new RangeSetBuilder();

    while (iterator.value) {
      const {
        from,
        to,
        value: {
          spec: { id },
        },
      } = iterator;

      if (haps.has(id)) {
        const hap = haps.get(id);
        const color = hap.value?.color ?? 'var(--foreground)';
        const style = hap.value?.markcss || `outline: solid 2px ${color}`;
        // Get explicit channels for color values
        /* 
    const swatch = document.createElement('div');
    swatch.style.color = color;
    document.body.appendChild(swatch);
    let channels = getComputedStyle(swatch)
      .color.match(/^rgba?\((\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})(?:,\s*(\d*(?:\.\d+)?))?\)$/)
      .slice(1)
      .map((c) => parseFloat(c || 1));
    document.body.removeChild(swatch);

    // Get percentage of event
    const percent = 1 - (atTime - hap.whole.begin) / hap.whole.duration;
    channels[3] *= percent;
    */

        builder.add(
          from,
          to,
          Decoration.mark({
            // attributes: { style: `outline: solid 2px rgba(${channels.join(', ')})` },
            attributes: { style },
          }),
        );
      }

      iterator.next();
    }

    return builder.finish();
  },
);

const getMiniLocationsFromDecorations = (decorations) => {
  const iterator = decorations.iter();
  const miniLocationsArray = [];
  while (iterator.value) {
    const {
      from,
      to,
      value: {
        spec: { id },
      },
    } = iterator;
    miniLocationsArray.push({
      from,
      to,
      id,
    });
    iterator.next();
  }
  return miniLocationsArray;
};

export const getMiniLocations = (state) => {
  const decorations = state.field(miniLocations);
  return getMiniLocationsFromDecorations(decorations);
};

export const getActiveMiniLocations = (state) => {
  const miniLocations = getMiniLocations(state);
  const { haps } = state.field(visibleMiniLocations);

  const activeMiniLocations = miniLocations.filter((location) => haps.has(location.id));
  return activeMiniLocations;
};

export const highlightExtension = [
  miniLocations,
  visibleMiniLocations,
  displayMiniLocationsState,
  miniLocationHighlights,
];

export const isPatternHighlightingEnabled = (on, config) => {
  // NOTE:
  // Modified this function to always return the highlightExtension, and instead just toggle whether or not the miniLocations are displayed.
  // This is because block based evaluation only updates regions of miniLocations, and those updates need to be kept track of constantly.
  // The setTimeout was also removed because it conflicted with the range-specific updates required by
  // block based evaluation.
  // Not sure if this is the best approach, but for block based eval I can't think of a better way to do it.

  if (config) {
    // Toggle the display state for miniLocations
    config.editor.dispatch({ effects: displayMiniLocations.of(on) });
  }

  return Prec.highest(highlightExtension);
};
