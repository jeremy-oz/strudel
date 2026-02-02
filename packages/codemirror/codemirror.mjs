import { closeBrackets } from '@codemirror/autocomplete';
import { indentWithTab, history, undo, redo, toggleLineComment } from '@codemirror/commands';
import { javascript, javascriptLanguage } from '@codemirror/lang-javascript';
import { bracketMatching, defaultHighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { Compartment, EditorState, Prec } from '@codemirror/state';
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { persistentAtom } from '@nanostores/persistent';
import { logger, registerControl, repl } from '@strudel/core';
import { cleanupDraw, cleanupDrawContext, Drawer } from '@strudel/draw';
import { isAutoCompletionEnabled } from './autocomplete.mjs';
import { basicSetup } from './basicSetup.mjs';
import { evalBlock } from './block_utilities.mjs';
import { flash, isFlashEnabled } from './flash.mjs';
import {
  highlightMiniLocations,
  isPatternHighlightingEnabled,
  updateMiniLocations,
  getMiniLocations,
} from './highlight.mjs';
import {
  multiviewExtension,
  multiviewPlugin,
  multiviewRangeFacet,
  setGridStyles,
  setViewFactory,
  setViewSplitter,
  setHideViewSplitterLines,
  onDispatch,
} from './multiview.mjs';
import { keybindings } from './keybindings.mjs';
import { jumpToCharacter } from './labelJump.mjs';
import { getSliderWidgets, sliderPlugin, updateSliderWidgets } from './slider.mjs';
import { activateTheme, initTheme, theme } from './themes.mjs';
import { isTooltipEnabled } from './tooltip.mjs';
import { getActiveWidgets, updateWidgets, widgetPlugin } from './widget.mjs';

export { toggleBlockComment, toggleBlockCommentByLine, toggleComment, toggleLineComment } from '@codemirror/commands';

export const extensions = {
  isLineWrappingEnabled: (on) => (on ? EditorView.lineWrapping : []),
  isBracketMatchingEnabled: (on) => (on ? bracketMatching({ brackets: '()[]{}<>' }) : []),
  isBracketClosingEnabled: (on) => (on ? closeBrackets() : []),
  isLineNumbersDisplayed: (on) => (on ? lineNumbers() : []),
  theme,
  isAutoCompletionEnabled,
  isTooltipEnabled,
  isPatternHighlightingEnabled,
  isActiveLineHighlighted: (on) => (on ? [highlightActiveLine(), highlightActiveLineGutter()] : []),
  isFlashEnabled,
  keybindings,
  isTabIndentationEnabled: (on) => (on ? keymap.of([indentWithTab]) : []),
  isMultiCursorEnabled: (on) =>
    on
      ? [
          EditorState.allowMultipleSelections.of(true),
          EditorView.clickAddsSelectionRange.of((ev) => ev.metaKey || ev.ctrlKey),
        ]
      : [],
  isMultiviewEnabled: (on) => (on ? multiviewExtension : []),
};
export const compartments = Object.fromEntries(Object.keys(extensions).map((key) => [key, new Compartment()]));

export const defaultSettings = {
  keybindings: 'codemirror',
  isBracketMatchingEnabled: false,
  isBracketClosingEnabled: true,
  isLineNumbersDisplayed: true,
  isActiveLineHighlighted: false,
  isAutoCompletionEnabled: false,
  isPatternHighlightingEnabled: true,
  isFlashEnabled: true,
  isTooltipEnabled: false,
  isLineWrappingEnabled: false,
  isTabIndentationEnabled: false,
  isMultiCursorEnabled: false,
  isBlockBasedEvalEnabled: false,
  theme: 'strudelTheme',
  fontFamily: 'monospace',
  fontSize: 18,
  isMultiviewEnabled: false,
  multiviewSeparator: '//:',
  multiviewHideSeparatorLines: false,
  multiviewGridStyles: '{}',
};

export const codemirrorSettings = persistentAtom('codemirror-settings', defaultSettings, {
  encode: JSON.stringify,
  decode: JSON.parse,
});

// https://codemirror.net/docs/guide/
export function initEditor({
  initialCode = '',
  onChange,
  onEvaluate,
  onStop,
  onMultiview,
  root,
  mondo,
  strudelMirror,
  viewType,
}) {
  const settings = codemirrorSettings.get();
  const initialSettings = Object.keys(compartments).map((key) =>
    compartments[key].of(extensions[key](parseBooleans(settings[key]))),
  );
  initTheme(settings.theme);
  let state = EditorState.create({
    doc: initialCode,
    extensions: [
      /* search(),
      highlightSelectionMatches(), */
      ...initialSettings,
      viewType === 'editor' ? history() : [],
      basicSetup,
      mondo ? [] : javascript(),
      javascriptLanguage.data.of({
        closeBrackets: { brackets: ['(', '[', '{', "'", '"', '<'] },
        bracketMatching: { brackets: ['(', '[', '{', "'", '"', '<'] },
      }),
      sliderPlugin,
      widgetPlugin,
      // indentOnInput(), // works without. already brought with javascript
      // extension? bracketMatching(), // does not do anything
      syntaxHighlighting(defaultHighlightStyle),
      EditorView.updateListener.of((v) => onChange(v)),
      drawSelection({ cursorBlinkRate: 0 }),
      Prec.highest(
        keymap.of(
          [
            {
              key: 'Ctrl-Enter',
              run: (view) => {
                // issue with referencing settings, this works more reliably
                if (strudelMirror?.isBlockBasedEvalEnabled) {
                  evalBlock(strudelMirror, view);
                  return true;
                } else {
                  return onEvaluate?.();
                }
              },
            },
            {
              key: 'Alt-Enter',
              run: (view) => {
                if (strudelMirror?.isBlockBasedEvalEnabled) {
                  evalBlock(strudelMirror, view);
                  return true;
                } else {
                  return onEvaluate?.();
                }
              },
            },
            {
              key: 'Ctrl-.',
              run: () => onStop?.(),
            },
            {
              key: 'Alt-.',
              preventDefault: true,
              run: () => onStop?.(),
            },
            {
              key: 'Alt-w',
              run: (view) => jumpToCharacter(view, '$', 1),
            },
            {
              key: 'Alt-q',
              run: (view) => jumpToCharacter(view, '$', -1),
            },
            {
              key: 'Alt-Ctrl-g',
              run: (view) => onMultiview?.(view),
            },
            viewType === 'split'
              ? [
                  { key: 'Mod-z', run: (view) => undo(view.plugin(multiviewPlugin).getEditor()) },
                  { key: 'Mod-y', mac: 'Mod-Shift-z', run: (view) => redo(view.plugin(multiviewPlugin).getEditor()) },
                ]
              : [],

            /* {
            key: 'Ctrl-Shift-.',
            run: () => (onPanic ? onPanic() : onStop?.()),
          },
          {
            key: 'Ctrl-Shift-Enter',
            run: () => (onReEvaluate ? onReEvaluate() : onEvaluate?.()),
          }, */
          ].flat(),
        ),
      ),
    ],
  });

  return new EditorView({
    state,
    parent: root,
    dispatch: onDispatch,
  });
}

export class StrudelMirror {
  constructor(options) {
    const {
      root,
      id,
      initialCode = '',
      onDraw,
      drawContext,
      drawTime = [0, 0],
      autodraw,
      prebake,
      bgFill = true,
      solo = true,
      ...replOptions
    } = options;
    this.code = initialCode;
    this.root = root;
    this.miniLocations = [];
    this.widgets = [];
    this.drawTime = drawTime;
    this.drawContext = drawContext;
    this.onDraw = onDraw || this.draw;
    this.id = id || s4();
    this.solo = solo;
    this.isBlockBasedEvalEnabled = false; // Will be updated via updateSettings()

    this.drawer = new Drawer((haps, time, _, painters) => {
      const currentFrame = haps.filter((hap) => hap.isActive(time));
      this.highlight(currentFrame, time);
      this.onDraw(haps, time, painters);
    }, drawTime);

    this.prebaked = prebake();
    autodraw && this.drawFirstFrame();
    this.repl = repl({
      ...replOptions,
      id,
      onToggle: (started) => {
        replOptions?.onToggle?.(started);
        if (started) {
          this.drawer.start(this.repl.scheduler);
          if (this.solo) {
            // stop other repls when this one is started
            document.dispatchEvent(
              new CustomEvent('start-repl', {
                detail: this.id,
              }),
            );
          }
        } else {
          this.drawer.stop();
          this.updateMiniLocations([]);
          cleanupDraw(true, id);
        }
      },
      beforeEval: async ({ blockBased } = {}) => {
        // Only clean up all drawings for full evaluation
        // Block-based eval should preserve animations (like .scope()) from other blocks
        if (!blockBased) {
          cleanupDraw(true, id);
        }
        await this.prebaked;
        await replOptions?.beforeEval?.();
      },
      afterEval: (options) => {
        // remember for when highlighting is toggled on
        this.miniLocations = options.meta?.miniLocations || [];
        this.widgets = options.meta?.widgets;

        const sliders = this.widgets.filter((w) => w.type === 'slider');
        const widgets = this.widgets.filter((w) => w.type !== 'slider');
        // range-aware update for block-based evaluation
        const range = options.range && options.range.length >= 2 ? options.range : null;

        this.updateWidgets(sliders, updateSliderWidgets, range);
        this.updateWidgets(widgets, updateWidgets, range);
        this.updateMiniLocations(this.miniLocations, range);

        replOptions?.afterEval?.(options);
        // if no painters are set (.onPaint was not called), then we only need
        // the present moment (for highlighting)
        const drawTime = options.pattern.getPainters().length ? this.drawTime : [0, 0];
        this.drawer.setDrawTime(drawTime);
        // invalidate drawer after we've set the appropriate drawTime
        this.drawer.invalidate(this.repl.scheduler);

        // Clean up draw context if a non-inline widget was removed
        if (options.widgetRemoved) {
          cleanupDrawContext(id);
        }
      },
    });

    this.createEditor = (viewType, doc) => {
      return initEditor({
        root,
        initialCode: doc,
        onChange: (v) => {
          if (v.docChanged) {
            this.code = v.state.doc.toString();
            this.repl.setCode?.(this.code);
          }
        },
        onEvaluate: () => this.evaluate(),
        onStop: () => this.stop(),
        onMultiview: (view) => {
          const enabled = !!view.plugin(multiviewPlugin);
          this.setMultiviewEnabled(!enabled);
        },
        onDispatch: onDispatch,
        mondo: replOptions.mondo,
        strudelMirror: this,
        viewType,
      });
    };

    this.editor = this.createEditor('editor', initialCode);
    this.editor.strudelMirror = this;

    const cmEditor = this.root.querySelector('.cm-editor');
    if (cmEditor) {
      this.root.style.display = 'block';
      if (bgFill) {
        this.root.style.backgroundColor = 'var(--background)';
      }
      cmEditor.style.backgroundColor = 'transparent';
    }
    const settings = codemirrorSettings.get();
    this.setFontSize(settings.fontSize);
    this.setFontFamily(settings.fontFamily);
    if (parseBooleans(settings.isMultiviewEnabled)) {
      this.setMultiviewSettings(settings);
    }

    // stop this repl when another repl is started
    this.onStartRepl = (e) => {
      if (this.solo && e.detail !== this.id) {
        this.stop();
      }
    };
    document.addEventListener('start-repl', this.onStartRepl);

    // Handle global evaluation requests (e.g., from Vim :w)
    this.onEvaluateRequest = (e) => {
      try {
        // Evaluate current editor on repl-evaluate
        logger('[repl] evaluate via event');
        this.evaluate();
        e?.cancelable && e.preventDefault?.();
      } catch (err) {
        console.error('Error handling repl-evaluate event', err);
      }
    };
    document.addEventListener('repl-evaluate', this.onEvaluateRequest);
    document.addEventListener('repl-stop', this.onStopRequest);

    // Toggle comments requested from Vim (gc)
    this.onToggleComment = (e) => {
      try {
        // Honor selections; toggleLineComment handles both selections and
        // single line
        toggleLineComment(this.editor);
        e?.cancelable && e.preventDefault?.();
      } catch (err) {
        console.error('Error handling repl-toggle-comment event', err);
      }
    };
    document.addEventListener('repl-toggle-comment', this.onToggleComment);
  }
  getViews() {
    const multiview = this.editor.plugin(multiviewPlugin);
    return multiview ? multiview.getViews() : [this.editor];
  }
  draw(haps, time, painters) {
    painters?.forEach((painter) => painter(this.drawContext, time, haps, this.drawTime));
  }
  async drawFirstFrame() {
    if (!this.onDraw) {
      return;
    }
    // draw first frame instantly
    await this.prebaked;
    try {
      await this.repl.evaluate(this.code, false);
      this.drawer.invalidate(this.repl.scheduler, -0.001);
      // draw at -0.001 to avoid haps at 0 to be visualized as active
      this.onDraw?.(this.drawer.visibleHaps, -0.001, this.drawer.painters);
    } catch (err) {
      console.warn('first frame could not be painted');
    }
  }
  async evaluate(autostart = true) {
    this.flash();
    await this.repl.evaluate(this.code, autostart);
  }

  async stop() {
    this.repl.stop();
  }

  // Listen for global stop requests (e.g., from Vim :q)
  onStopRequest = (e) => {
    try {
      this.stop();
      e?.cancelable && e.preventDefault?.();
    } catch (err) {
      console.error('Error handling repl-stop event', err);
    }
  };
  async toggle() {
    if (this.repl.scheduler.started) {
      this.repl.stop();
    } else {
      this.evaluate();
    }
  }
  flash(ms, range, view) {
    const views = view ? [view] : this.getViews();
    views.forEach((v) => flash(v, ms, range));
  }
  updateWidgets(widgets, callback, block) {
    this.getViews().forEach((v) => {
      const range = v.state.facet(multiviewRangeFacet);
      const filteredWidgets = range
        ? widgets.filter(({ from, to }) => {
            from ??= to; // widgets only have to
            return from <= range.to && to >= range.from;
          })
        : widgets;
      callback(v, filteredWidgets, block);
    });
  }
  updateMiniLocations(locations, block) {
    this.getViews().forEach((v) => {
      const range = v.state.facet(multiviewRangeFacet);
      const filteredLocations = range
        ? locations.filter(([from, to]) => from <= range.to && to >= range.from)
        : locations;
      updateMiniLocations(v, filteredLocations, block);
    });
  }
  highlight(haps, time) {
    this.getViews().forEach((v) => highlightMiniLocations(v, time, haps));
  }
  setFontSize(size) {
    this.root.style.fontSize = size + 'px';
  }
  setFontFamily(family) {
    this.root.style.fontFamily = family;
    const scroller = this.root.querySelector('.cm-scroller');
    if (scroller) {
      scroller.style.fontFamily = family;
    }
  }
  refreshDecorations() {
      const curMiniLocations = this.getViews()
        .flatMap((v) => getMiniLocations(v.state))
        .map(({ from, to, id }) => [from, to, id]);
      const curSliders = this.getViews().flatMap((v) => getSliderWidgets(v));
      const curWidgets = this.getViews().flatMap((v) => getActiveWidgets(v));

      setTimeout(() => {
        this.updateWidgets(curWidgets, updateWidgets);
        this.updateWidgets(curSliders, updateSliderWidgets);
        this.updateMiniLocations(curMiniLocations);
      }, 100);
  }
  reconfigureExtension(key, value) {
    if (!extensions[key]) {
      console.warn(`extension ${key} is not known`);
      return;
    }
    value = parseBooleans(value);
    if (key === 'isMultiviewEnabled') {
      // collect widget configuration before reconfiguration is requested
      this.refreshDecorations();
    }
    const newValue = extensions[key](value, this);
    this.editor.dispatch({
      effects: compartments[key].reconfigure(newValue),
    });
    if (key === 'theme') {
      activateTheme(value);
    }
  }
  setLineWrappingEnabled(enabled) {
    this.reconfigureExtension('isLineWrappingEnabled', enabled);
  }

  setBlockBasedEvalEnabled(enabled) {
    this.reconfigureExtension('isBlockBasedEvalEnabled', enabled);
  }
  setBracketMatchingEnabled(enabled) {
    this.reconfigureExtension('isBracketMatchingEnabled', enabled);
  }
  setLineNumbersDisplayed(enabled) {
    this.reconfigureExtension('isLineNumbersDisplayed', enabled);
  }
  setBracketClosingEnabled(enabled) {
    this.reconfigureExtension('isBracketClosingEnabled', enabled);
  }
  setTheme(theme) {
    this.reconfigureExtension('theme', theme);
  }
  setAutocompletionEnabled(enabled) {
    this.reconfigureExtension('isAutoCompletionEnabled', enabled);
  }
  setMultiviewEnabled(enabled) {
    if (enabled) {
      const settings = codemirrorSettings.get();
      this.setMultiviewSettings(settings);
    }
    this.reconfigureExtension('isMultiviewEnabled', enabled);
  }
  setMultiviewSettings(settings) {
    setViewFactory(this.createEditor.bind(null, 'split'));
    setGridStyles(this.editor, JSON.parse(settings.multiviewGridStyles));
    setViewSplitter(settings.multiviewSeparator);
    setHideViewSplitterLines(parseBooleans(settings.multiviewHideSeparatorLines));
  }
  updateSettings(settings) {
    this.setFontSize(settings.fontSize);
    this.setFontFamily(settings.fontFamily);
    if (parseBooleans(settings.isMultiviewEnabled)) {
      this.setMultiviewSettings(settings);
    }
    // Update block-based eval setting on the instance
    if (settings.isBlockBasedEvalEnabled !== undefined) {
      this.isBlockBasedEvalEnabled = parseBooleans(settings.isBlockBasedEvalEnabled);
    }
    const updated = { ...codemirrorSettings.get(), ...settings };
    codemirrorSettings.set(updated);

    for (let key in extensions) {
      this.reconfigureExtension(key, settings[key]);
    }
  }
  changeSetting(key, value) {
    if (extensions[key]) {
      this.reconfigureExtension(key, value);
    } else if (key === 'fontFamily') {
      this.setFontFamily(value);
    } else if (key === 'fontSize') {
      this.setFontSize(value);
    }
    const settings = { [key]: value };
    const updated = { ...codemirrorSettings.get(), ...settings };
    codemirrorSettings.set(updated);
  }
  setCode(code) {
    const changes = {
      from: 0,
      to: this.editor.state.doc.length,
      insert: code,
    };
    this.editor.dispatch({ changes });
  }
  getActiveWidgets() {
    return getActiveWidgets(this.editor);
  }
  getSliderWidgets() {
    return getSliderWidgets(this.editor);
  }
  getMiniLocations() {
    return getMiniLocations(this.editor);
  }
  clear() {
    this.onStartRepl && document.removeEventListener('start-repl', this.onStartRepl);
    this.onEvaluateRequest && document.removeEventListener('repl-evaluate', this.onEvaluateRequest);
    this.onStopRequest && document.removeEventListener('repl-stop', this.onStopRequest);
    this.onToggleComment && document.removeEventListener('repl-toggle-comment', this.onToggleComment);
  }
  getCursorLocation() {
    return this.editor.state.selection.main.head;
  }
  setCursorLocation(col) {
    return this.editor.dispatch({ selection: { anchor: col } });
  }
  appendCode(code) {
    const cursor = this.getCursorLocation();
    this.setCode(this.code + code);
    this.setCursorLocation(cursor);
  }
}

export function parseBooleans(value) {
  return { true: true, false: false }[value] ?? value;
}

// helper function to generate repl ids
function s4() {
  return Math.floor((1 + Math.random()) * 0x10000)
    .toString(16)
    .substring(1);
}

/**
 * Overrides the css of highlighted events. Make sure to use single quotes!
 * @name markcss
 * @tag visualization
 * @example
 * note("c a f e")
 * .markcss('text-decoration:underline')
 */
export const markcss = registerControl('markcss');
