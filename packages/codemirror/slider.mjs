import { ref, pure } from '@strudel/core';
import { EditorView, WidgetType, ViewPlugin, Decoration } from '@codemirror/view';
import { StateEffect } from '@codemirror/state';

// Global state storage for all widget types
export let sliderValues = {};

export class SliderWidget extends WidgetType {
  constructor(widgetConfig, view) {
    const { id, from, to, min, max, step, value } = widgetConfig;
    super();

    this.id = id || `${from}:${to}`;
    this.min = min;
    this.max = max;
    this.step = step;
    this.value = value;
  }

  // when can we reuse the dom released from
  // another widget
  eq(other) {
    if (!(other instanceof SliderWidget)) {
      return false;
    }
    return (
      this.id === other.id &&
      this.min === other.min &&
      this.max === other.max &&
      this.step === other.step &&
      this.value === other.value
    );
  }

  toDOM() {
    let wrap = document.createElement('span');
    wrap.setAttribute('aria-hidden', 'true');
    wrap.className = 'cm-slider'; // inline-flex items-center
    let slider = wrap.appendChild(document.createElement('input'));
    slider.type = 'range';
    slider.min = this.min;
    slider.max = this.max;
    slider.step = this.step ?? (this.max - this.min) / 1000;
    // the constructor value may be clamped
    // we need to store the display value to know its length
    slider.value = this.value;
    slider.displayValue = this.value;

    slider.id = this.id; // Store range-based ID in DOM element
    slider.style = 'width:64px;margin-right:4px;transform:translateY(4px)';
    slider.addEventListener('input', SliderWidget.inputHandler);

    return wrap;
  }

  static inputHandler(e) {
    const slider = e.target;
    const dom = e.target.parentElement;

    const newValue = slider.value;

    const view = EditorView.findFromDOM(dom);
    const from = view.posAtDOM(dom);
    const to = from + slider.displayValue.length;
    const change = { from, to, insert: newValue };

    view.plugin(sliderPlugin).decorations.between(from, from, (from, to, decoration) => {
      if (decoration.widget instanceof SliderWidget) {
        decoration.widget.value = newValue;
      }
    });
    slider.displayValue = newValue;
    view.dispatch({ changes: change });

    const id = slider.id;
    window.postMessage({ type: 'cm-slider', value: Number(newValue), id });
  }

  ignoreEvent(e) {
    return true;
  }
}

export const setSliderWidgets = StateEffect.define();

export const updateSliderWidgets = (view, widgets, range = null) => {
  view.dispatch({ effects: setSliderWidgets.of({ widgets, range }) });
};

function getSliders(widgetConfigs, view) {
  return (
    widgetConfigs
      .filter((w) => w.type === 'slider')
      // Deduplicate sliders that might appear multiple times (e.g., during paste operations)
      .filter((slider, index, self) => index === self.findIndex((s) => s.from === slider.from && s.to === slider.to))
      .sort((a, b) => a.from - b.from)
      .map((config) => {
        const { from } = config;
        return Decoration.widget({
          widget: new SliderWidget(config, view),
          side: 0,
        }).range(from /* , to */);
      })
  );
}

export function getSliderWidgets(view) {
  if (!view || !view.state) {
    return [];
  }

  const sliderPluginInstance = view.plugin(sliderPlugin);
  if (!sliderPluginInstance || !sliderPluginInstance.decorations) {
    return [];
  }

  const sliderWidgets = [];

  sliderPluginInstance.decorations.between(0, view.state.doc.length, (from, to, decoration) => {
    if (decoration.widget instanceof SliderWidget) {
      sliderWidgets.push({
        type: 'slider',
        from,
        to,
        value: decoration.widget.value,
        min: decoration.widget.min,
        max: decoration.widget.max,
        step: decoration.widget.step,
        id: decoration.widget.id,
      });
    }
  });

  return sliderWidgets;
}

export const sliderPlugin = ViewPlugin.fromClass(
  class {
    decorations; //: DecorationSet

    constructor(view /* : EditorView */) {
      this.decorations = Decoration.set([]);
    }

    update(update /* : ViewUpdate */) {
      update.transactions.forEach((tr) => {
        if (tr.docChanged) {
          // let codemirror remap the from/to of the decorations
          this.decorations = this.decorations.map(tr.changes);
        }
        for (let e of tr.effects) {
          if (e.is(setSliderWidgets)) {
            const { widgets, range } = e.value;
            // `range` is used for block-based eval
            const [blockFrom, blockTo] = range || [0, tr.newDoc.length];

            const newWidgets = getSliders(
              widgets
                // filter out items that are after the doc
                .filter(({ from }) => from < tr.newDoc.length)
                // items should not overflow the document boundary
                .map(({ from, to, ...rest }) => ({ from, to: Math.min(to, tr.newDoc.length), ...rest }))
                // keep only the targeted range
                .filter(({ from, to }) => blockFrom <= from && to <= blockTo),
              update.view,
            );

            this.decorations = this.decorations.update({
              add: newWidgets,
              sort: true,
              filter: () => false,
              filterFrom: blockFrom,
              filterTo: blockTo,
            });
          }
        }
      });
    }
  },
  {
    decorations: (v) => v.decorations,
  },
);

/**
 * Displays a slider widget to allow the user manipulate a value
 *
 * @name slider
 * @tags external_io, visualization
 * @param {number} value Initial value
 * @param {number} min Minimum value - optional, defaults to 0
 * @param {number} max Maximum value - optional, defaults to 1
 * @param {number} step Step size - optional
 */
export let slider = (value) => {
  console.warn('slider will only work when the transpiler is used... passing value as is');
  return pure(value);
};
// function transpiled from slider = (value, min, max)
export let sliderWithID = (id, value, min, max) => {
  sliderValues[id] = value; // sync state at eval time (code -> state)
  return ref(() => sliderValues[id]); // use state at query time
};

// update state inside the patterns when sliders are moved
if (typeof window !== 'undefined') {
  window.addEventListener('message', (e) => {
    if (e.data.type === 'cm-slider') {
      if (sliderValues[e.data.id] !== undefined) {
        // update state when slider is moved
        sliderValues[e.data.id] = e.data.value;
      } else {
        console.error(`slider with id "${e.data.id}" is not registered. Only ${Object.keys(sliderValues)}`);
      }
    }
  });
}
