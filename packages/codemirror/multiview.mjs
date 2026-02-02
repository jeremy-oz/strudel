import {
  StateEffect,
  StateField,
  Prec,
  EditorSelection,
  Annotation,
  Transaction,
  Facet,
  RangeSet,
  RangeValue,
} from '@codemirror/state';
import { Decoration, EditorView, keymap, ViewPlugin } from '@codemirror/view';
import {
  cursorCharRight,
  cursorCharLeft,
  cursorLineDown,
  cursorLineUp,
  cursorLineEnd,
  cursorLineStart,
  selectCharRight,
  selectCharLeft,
  selectLineDown,
  selectLineEnd,
  selectLineStart,
  selectLineUp,
} from '@codemirror/commands';

/**
 * Multiview Extension
 * This extension can be used to split the document into
 * several non overlapping blocks. The split is done based
 * on a `viewSplitter` string
 * It trakcs the number of blocks existing in the document
 * at any give time and creates as many split views as
 * necessary to display each block in its own view
 *
 * Combined with a CSS Grid Layout, it allows :
 *  - optimizated use the screen real estate
 *  - layout creativity via configurable css rules
 *
 * Separators should be on their own line
 * They optionnaly can be immediatly followed by a multiline
 * comment containing a JSON parsable string. This can be used
 * as local block CSS rules to allow for more custom layouts
 *
 * Implementation notes:
 * - Each of the split EditorViews has its own copy of the
 *   full document. They are kept in sync via the `onDispatch`
 *   callback
 * - Currently only one `strudelMirror` on screen could activate
 *   the multiview extension as all the views created by the
 *   extension share some variables
 */

// views need awareness of other views in the multiview
let views = [];

// <CONFIGURATION>

// this is the separator string used to split the document
let viewSplitter = '//:';
export const getViewSplitter = () => {
  return viewSplitter;
};
export const setViewSplitter = (sep) => {
  viewSplitter = sep;
};

// when this configuration is true, the split views
// will not show the lines containing
//  - the separator themselves
//  - the optional multiline block conf comment
let hideSeparatorLines = false;
export const setHideViewSplitterLines = (enabled) => {
  hideSeparatorLines = enabled;
  refreshViews();
};

const refreshAnnotation = Annotation.define();
const refreshViews = () => {
  views.map((view) => {
    view.dispatch({
      changes: [],
      annotations: [refreshAnnotation.of(true)],
    });
  });
};

// configure the grid style
let gridStyles;
let gridStylesDefault;
export const setGridStyles = (view, styles) => {
  gridStyles = styles;
  const container = view.dom.parentElement;
  if (container) {
    gridStylesDefault ??= container.getAttribute('style');
    view.requestMeasure();
    requestAnimationFrame(() => {
      container.setAttribute('style', gridStylesDefault);
      Object.entries(styles.grid ?? {}).forEach(([property, value]) => {
        container.style[property] = value.replace('%LINEHEIGHT%', view.defaultLineHeight + 'px');
      });
    });
  } else {
    requestAnimationFrame(() => setGridStyles(view, styles));
  }
};

// configure the EditorView factory
let factory;
export const setViewFactory = (fn) => {
  factory = fn;
};

// </CONFIGURATION>

// this is a helper to find which EditorView contains a specific
// pos of the document
// This is used for example by the `jumpToLabel` feature
export const searchViewByPos = (pos) => {
  const content = views[0].state.doc.toString();
  const viewId =
    content.substring(0, pos).split(getViewSplitter()).length - (content.startsWith(getViewSplitter()) ? 2 : 1);
  return views[viewId];
};

// the `onDispatch` should be passed to `new EditorView` calls
// it is used to propagate changes when multiview is enabled
// it bails out early when multiview is not enabled
// so it is compatible in both modes and allows for
// dynamic reconfiguration of the extension

const syncAnnotation = Annotation.define();
export const onDispatch = (tr, view) => {
  // propagate tr, but only to pre-existing views
  const syncViews = view.plugin(multiviewPlugin)?.getViews().slice() ?? [];
  view.update([tr]);

  if (syncViews.length && !tr.changes.empty && !tr.annotation(syncAnnotation)) {
    let annotations = [syncAnnotation.of(true)];
    let userEvent = tr.annotation(Transaction.userEvent);
    if (userEvent) annotations.push(Transaction.userEvent.of(userEvent));
    syncViews.forEach((v) => {
      v !== view && !v.destroyed && v.dispatch({ changes: tr.changes, annotations });
    });
  }
};

const getViewMap = () => {
  const bounds = views.map((v) => v.dom.getBoundingClientRect());
  const left = [...new Set(bounds.map((b) => Math.round(b.left)))].sort((a, b) => a - b);
  return left.map((l) =>
    views
      .filter((_, i) => Math.round(bounds[i].left) === l)
      .sort((a, b) => {
        const aIdx = views.indexOf(a);
        const bIdx = views.indexOf(b);
        return bounds[aIdx].top - bounds[bIdx].top;
      }),
  );
};
const getViewMapDown = (view) => {
  const viewMap = getViewMap();
  const column = viewMap.find((c) => c.includes(view));
  const index = column.indexOf(view);
  if (index < 0) return;
  return column[(index + 1) % column.length];
};
const getViewMapUp = (view) => {
  const viewMap = getViewMap();
  const column = viewMap.find((c) => c.includes(view));
  const index = column.indexOf(view);
  if (index < 0) return;
  return column[(index - 1) % column.length];
};
const getViewMapRight = (view) => {
  const viewMap = getViewMap();
  const colIndex = viewMap.findIndex((c) => c.includes(view));
  const index = viewMap[colIndex].indexOf(view);
  //if ((colIndex + 1) === viewMap.length) return
  const nextColumn = viewMap[(colIndex + 1) % viewMap.length];
  if (index >= nextColumn.length) return;
  return nextColumn[index];
};
const getViewMapLeft = (view) => {
  const viewMap = getViewMap();
  const colIndex = viewMap.findIndex((c) => c.includes(view));
  const index = viewMap[colIndex].indexOf(view);
  //if ((colIndex - 1) === -1) return
  const nextColumn = viewMap[(viewMap.length + colIndex - 1) % viewMap.length];
  if (index >= nextColumn.length) return;
  return nextColumn[index];
};

// this facet will be made available on all the split views
// it gives the document range mapping to the view's associated
// partition block
// this can be used for example to know how to distribute the miniLocations
// highlights and the widgets across the different views
export const multiviewRangeFacet = Facet.define({ combine: (values) => values[values.length - 1] });
export const multiviewVisibleRangeFacet = Facet.define({ combine: (values) => values[values.length - 1] });

/**
 * <KEYMAP>
 * The following keymap handlers implement a simplified
 * navigation constraint as if the view was limited
 * to the displayed block
 */

const constrainedSelectAll = (view) => {
  const { from, to } = view.state.facet(multiviewRangeFacet);
  view.dispatch({
    selection: EditorSelection.single(from, to),
    scrollIntoView: true,
  });

  return true;
};

const constrainedArrowDown = (view) => {
  const { from, to } = view.state.facet(multiviewVisibleRangeFacet);
  const selection = view.state.selection.main;
  const doc = view.state.doc;
  if (selection.empty) {
    const lastLine = doc.lineAt(to);
    if (doc.lineAt(selection.from).number === lastLine.number) {
      if (selection.from !== lastLine.to) {
        cursorLineEnd(view);
      } else {
        const target = getViewMapDown(view);
        if (target) {
          target.focus();
          const { from, to } = target.state.facet(multiviewVisibleRangeFacet);
          const cursor = target.state.doc.lineAt(from).to;
          target.dispatch({
            selection: EditorSelection.single(cursor, cursor),
            scrollIntoView: true,
          });
        }
      }
    } else {
      cursorLineDown(view);
    }
    return true;
  }
  cursorLineDown(view);
  return true;
};

const constrainedShiftArrowDown = (view) => {
  const { from, to } = view.state.facet(multiviewVisibleRangeFacet);
  const selection = view.state.selection.main;
  const doc = view.state.doc;
  const lastLine = doc.lineAt(to);
  if (doc.lineAt(selection.to).number === lastLine.number) {
    if (selection.to !== lastLine.to) {
      selectLineEnd(view);
    }
  } else {
    selectLineDown(view);
  }
  return true;
};

const constrainedArrowUp = (view) => {
  const { from, to } = view.state.facet(multiviewVisibleRangeFacet);
  const selection = view.state.selection.main;
  const doc = view.state.doc;
  if (selection.empty) {
    const firstLine = doc.lineAt(from);
    if (doc.lineAt(selection.from).number === firstLine.number) {
      if (selection.from !== firstLine.from) {
        cursorLineStart(view);
      } else {
        const target = getViewMapUp(view);
        if (target) {
          target.focus();
          const { from, to } = target.state.facet(multiviewVisibleRangeFacet);
          const cursor = target.state.doc.lineAt(to).from;
          target.dispatch({
            selection: EditorSelection.single(cursor, cursor),
            scrollIntoView: true,
          });
        }
      }
    } else {
      cursorLineUp(view);
    }
    return true;
  }
  cursorLineUp(view);
  return true;
};

const constrainedShiftArrowUp = (view) => {
  const { from, to } = view.state.facet(multiviewVisibleRangeFacet);
  const selection = view.state.selection.main;
  const doc = view.state.doc;
  const firstLine = doc.lineAt(from);
  if (doc.lineAt(selection.from).number === firstLine.number) {
    if (selection.from !== firstLine.from) {
      selectLineStart(view);
    }
  } else {
    selectLineUp(view);
  }
  return true;
};

const constrainedArrowRight = (view) => {
  const { from, to } = view.state.facet(multiviewVisibleRangeFacet);
  const selection = view.state.selection.main;
  const doc = view.state.doc;
  if (selection.empty) {
    const curLine = doc.lineAt(selection.from);
    if (curLine.to === selection.from) {
      const target = getViewMapRight(view);
      if (target) {
        target.focus();
        const targetRange = target.state.facet(multiviewVisibleRangeFacet);
        const lineOffset = curLine.number - doc.lineAt(from).number;
        const lineno = doc.lineAt(targetRange.from).number + lineOffset;
        const targetLastLine = doc.lineAt(targetRange.to);
        const cursor = lineno <= targetLastLine.number ? doc.line(lineno).from : targetLastLine.from;
        target.dispatch({
          selection: EditorSelection.single(cursor, cursor),
          scrollIntoView: true,
        });
        return true;
      }
    }
  }
  cursorCharRight(view);
  return true;
};
const constrainedArrowLeft = (view) => {
  const { from, to } = view.state.facet(multiviewVisibleRangeFacet);
  const selection = view.state.selection.main;
  const doc = view.state.doc;
  if (selection.empty) {
    const curLine = doc.lineAt(selection.from);
    if (curLine.from === selection.from) {
      const target = getViewMapLeft(view);
      if (target) {
        target.focus();
        const targetRange = target.state.facet(multiviewVisibleRangeFacet);
        const lineOffset = curLine.number - doc.lineAt(from).number;
        const lineno = doc.lineAt(targetRange.from).number + lineOffset;
        const targetLastLine = doc.lineAt(targetRange.to);
        const cursor = lineno <= targetLastLine.number ? doc.line(lineno).to : targetLastLine.to;
        target.dispatch({
          selection: EditorSelection.single(cursor, cursor),
          scrollIntoView: true,
        });
        return true;
      }
    }
  }
  cursorCharLeft(view);
  return true;
};

const multiviewKeymap = Prec.highest(
  keymap.of([
    {
      key: 'Mod-a',
      run: constrainedSelectAll,
      preventDefault: true,
    },
    {
      key: 'ArrowDown',
      run: constrainedArrowDown,
      shift: constrainedShiftArrowDown,
      preventDefault: true,
    },
    {
      key: 'ArrowUp',
      run: constrainedArrowUp,
      shift: constrainedShiftArrowUp,
      preventDefault: true,
    },
    { key: 'ArrowRight', run: constrainedArrowRight, shift: selectCharRight, preventDefault: true },
    { key: 'ArrowLeft', run: constrainedArrowLeft, shift: selectCharLeft, preventDefault: true },
  ]),
);

// </KEYMAP>

/*
 * The `partialViewField` is updated with the from/pos range of the block associated with this view
 * in the document partition. It is used to provide
 *  - the `multiviewRangeFacet`
 *  - decorations of the `partialViewHide` type that are used to hide the prefix and suffix of the block
 *  within the whole document
 *
 */

export const setPartialView = StateEffect.define({
  map: ({ from, to }, change) => ({ from: change.mapPos(from), to: change.mapPos(to) }),
});
export const updatePartialView = (view, range) => {
  view.dispatch({ effects: setPartialView.of(range) });
};

const partialViewHide = Decoration.replace({ block: true });

const partialViewField = StateField.define({
  create(state) {
    return {
      decoration: Decoration.none,
      range: { from: 0, to: state.doc.length },
      visibleRange: { from: 0, to: state.doc.length },
    };
  },
  update(partialView, tr) {
    // codemirror detects changes when the partialView reference changes
    // so try to change the reference IIF something changes
    let newDecoration = partialView.decoration.map(tr.changes);
    let newRange = partialView.range;
    let newVisibleRange = partialView.visibleRange;
    let range, from, to;

    range = newVisibleRange;
    from = tr.changes.mapPos(range.from);
    to = tr.changes.mapPos(range.to);
    if (range.from !== from || range.to !== to) {
      newVisibleRange = { from, to };
    }
    range = newRange;
    from = tr.changes.mapPos(range.from);
    to = tr.changes.mapPos(range.to);
    if (range.from !== from || range.to !== to) {
      newRange = { from, to };
    }

    for (let e of tr.effects) {
      if (e.is(setPartialView)) {
        let { from, to } = e.value;
        // if (newRange.from === from && newRange.to === to) continue;
        const hide = [];
        const line1 = tr.newDoc.lineAt(from);
        let lineno = line1.number;
        //let from = e.value.from; // start of block
        if (hideSeparatorLines) {
          const configRange = getBlockPreambleRange(tr.newDoc, e.value);
          from = configRange ? configRange.to + 1 : from;
        }
        if (newVisibleRange.from !== from || newVisibleRange.to !== to) {
          newVisibleRange = { from, to };
        }
        if (from > 0) {
          hide.push(partialViewHide.range(0, from - 1));
        }
        const docEnd = tr.newDoc.length;
        if (e.value.to < docEnd) {
          hide.push(partialViewHide.range(e.value.to + 1, docEnd));
        }
        newDecoration = hide.length ? newDecoration.update({ add: hide, filter: () => false }) : Decoration.none;
        newRange = { ...e.value };
      }
    }
    if (
      newDecoration === partialView.decoration &&
      newRange === partialView.range &&
      newVisibleRange === partialView.newVisibleRange
    ) {
      return partialView;
    }
    return { decoration: newDecoration, range: newRange, visibleRange: newVisibleRange };
  },
  provide: (f) => {
    return [
      EditorView.decorations.from(f, (value) => {
        return value.decoration;
      }),
      multiviewRangeFacet.from(f, (value) => {
        return value.range;
      }),
      multiviewVisibleRangeFacet.from(f, (value) => {
        return value.visibleRange;
      }),
    ];
  },
});

// helper method to have a specific line
// scroll into view
const scrollToLine = (view, lineNumber) => {
  const line = view.state.doc.line(lineNumber);
  view.dispatch({
    effects: EditorView.scrollIntoView(line.from, {
      y: 'start',
      yMargin: 0,
    }),
  });
};

// find the pos of the 0-based Nth occurence of a
// substring in a string
const getPosOfNthOccurence = (str, subStr, i) => {
  const pos = str.split(subStr, i + 1).join(subStr).length;
  if (pos === str.length) return -1;
  return pos;
};

// find the lineno of the 0-based Nth occurence of
// a substring
// note that these helpers may have an assumption on
// the fact that each viewSplitter is on its own line
const getLineOfNthOccurrence = (str, n) => {
  if (n === -1) return 1;
  const pos = getPosOfNthOccurence(str, getViewSplitter(), n);
  if (pos === -1) return -1;
  return str.substring(0, pos).split(/\r?\n/).length;
};

// given a view,
// - identify which document block it associates with
// and scrollIntoView its first line
// - inform the partialViewField of the from/to position
// of the block
const scrollView = (view) => {
  let index = views.indexOf(view);
  if (index === -1) return;

  const doc = view.state.doc;
  const range = getBlockRange(doc, index);
  /*
  const code = view.state.doc.toString();
  if (!code.startsWith(getViewSplitter())) index--;
  const line = getLineOfNthOccurrence(code, index);
  const lineNext = getLineOfNthOccurrence(code, index + 1);
  scrollToLine(view, line < 0 ? 1 : line);

  const from = line < 0 ? 0 : view.state.doc.line(line).from;
  const to = lineNext < 0 ? (view.state.doc.length - (lineNext === 1 ? 0 : 0))  : view.state.doc.line(lineNext).from - (lineNext === 1 ? 0 : 1);
  updatePartialView(view, { from, to });
  */
  view.dispatch({
    effects: EditorView.scrollIntoView(range.from, {
      y: 'start',
      yMargin: 0,
    }),
  });

  updatePartialView(view, range);
};

// - count the number of split views necessary to display the doc
// - make sure`we have the exact number of EditorViews for this
// @output direction : -1 / 0 / 1 (delete / stable / create)
//
const split = (view) => {
  const doc = view.state.doc;
  const code = doc.toString();
  //let count = code.split(getViewSplitter()).length - (code.startsWith(getViewSplitter()) ? 1 : 0);
  let count = getBlockCount(doc);
  let direction = 0;
  while (views.length < count) {
    const v = factory(doc);
    scrollView(v, code);
    direction = 1;
  }
  while (views.length > count) {
    const v = views.pop();
    v.destroy();
    direction = -1;
  }

  if (direction !== 0) view.plugin(multiviewPlugin).getEditor().strudelMirror.refreshDecorations();
  return direction;
};

const getBlockCount = (doc) => {
  const code = doc.toString();
  const sep = getViewSplitter();
  let count = code.split(getViewSplitter()).length;
  if (code.startsWith(sep)) count--;
  //if (code.endsWith(sep) count--;
  return count;
};

const getBlockRange = (doc, index) => {
  const code = doc.toString();
  if (!code.startsWith(getViewSplitter())) index--;
  const line = getLineOfNthOccurrence(code, index);
  const lineNext = getLineOfNthOccurrence(code, index + 1);

  const from = line < 0 ? 0 : doc.line(line).from;
  const to = lineNext < 0 ? doc.length - (lineNext === 1 ? 0 : 0) : doc.line(lineNext).from - (lineNext === 1 ? 0 : 1);
  return { from, to };
};

// starting with a doc and a block range,
// identify the preamble range. This includes:
// - the separator
// - an multiline-commented json parsable block
//   immediatly following the separator or at the
//   start of the document
const getBlockPreambleRange = (doc, block, jsonOnly = false) => {
  const { from, to } = block;
  const sep = getViewSplitter();
  const lineFrom = doc.lineAt(from);
  const lineTo = doc.lineAt(to);
  const isBlock1 = lineFrom.from === 0;
  const isHeader = isBlock1 && !lineFrom.text.startsWith(sep);
  let lineConfigStart = null;
  let lineConfigEnd = null;
  if (isHeader && lineFrom.text.startsWith('/*')) {
    lineConfigStart = lineFrom;
  } else if (!isHeader && lineTo.number > lineFrom.number) {
    const lineNext = doc.line(lineFrom.number + 1);
    if (lineNext.text.startsWith('/*')) {
      lineConfigStart = lineNext;
    }
  }
  if (lineConfigStart) {
    let lineno = lineConfigStart.number;
    while (lineno <= lineTo.number) {
      const line = doc.line(lineno);
      if (line.text.endsWith('*/')) {
        lineConfigEnd = line;
      }
      lineno++;
    }
  }
  if (jsonOnly) {
    if (lineConfigStart && lineConfigEnd) {
      return { from: lineConfigStart.from + 2, to: lineConfigEnd.to - 2 };
    }
    return;
  }
  if (isHeader && lineConfigEnd) {
    return { from: lineConfigStart.from, to: lineConfigEnd.to };
  } else if (!isHeader && lineConfigEnd) {
    return { from: lineFrom.from, to: lineConfigEnd.to };
  } else if (!isHeader) {
    return { from: lineFrom.from, to: lineFrom.to };
  }
  return;
};

// helper to grab a slice of a document and convert it to a js object
// or {} depending on wether the slice is JSON.parsable
const sliceJSON = (doc, range) => {
  const jsonString = range ? doc.sliceString(range.from, range.to).trim() : '';
  let json;
  try {
    json = JSON.parse(jsonString);
  } catch (e) {
    json = {};
  }
  return json;
};

// Extension for side effects :
// - focusChanged: remove cursor when a split view loses focus
// - geometryChanged: recalculate block styles
// - docChanged: adapt the number of blocks if needed. maybe
//   change focus to "follow" the inserts/deletes
const sideEffectExtension = EditorView.updateListener.of((u) => {
  const { view } = u;

  if (u.focusChanged) {
    // when losing focus, trigger a selection on a non visible zone
    // to try to remove the highlightActiveLine
    // otherwise all split views will keep their highlighted lines
    // and current selections which looks strange
    if (!view.hasFocus) {
      const invisiblePos = view !== views[0] ? 0 : view.state.doc.length;
      view.dispatch({ selection: EditorSelection.cursor(invisiblePos) });
    }
  }

  if (u.geometryChanged || u.transactions.some((tr) => tr.annotation(refreshAnnotation))) {
    // we need to make sure the grid element area covers the whole view
    const lineHeight = view.defaultLineHeight;
    const height = view.viewportLineBlocks.reduce((memo, cur) => {
      return memo + (Math.abs(cur.height - lineHeight) > 2 ? (cur.height ? cur.height : 0) : lineHeight);
    }, 0);
    const configRange = getBlockPreambleRange(view.state.doc, view.state.facet(multiviewRangeFacet), true);
    const itemStyle = sliceJSON(view.state.doc, configRange);
    const multiview = view.plugin(multiviewPlugin);

    // clean any previously set styles
    view.dom.setAttribute('style', 'background: transparent;');
    // CSS rule application order is a complex issue.
    // give a chance to local code rules to override configuration rules
    // but there might be collision cases because of order of application
    // and css short hand precedence rules
    const bag = Object.assign({}, gridStyles.items ?? {}, itemStyle);
    Object.entries(bag).forEach(([property, value]) => {
      const hasImportant = String(value).includes('!important');
      const newValue = String(value)
        .replace('!important', '')
        .replace('%LINECOUNT%', Math.ceil(height / lineHeight))
        .trim();
      const kebabProperty = property.includes('-') ? property : property.replace(/([A-Z])/g, '-$1').toLowerCase();
      view.dom.style.setProperty(kebabProperty, newValue, hasImportant ? 'important' : '');
    });
  }

  if (u.docChanged && (view.hasFocus || views.length === 1)) {
    // we need to adapt the number of views to the presence of viewSplitters.
    // Because of view synchronizations, all views receive a docChanged event
    // so the adaptation is done only from the currently focused view
    // a special case (views.length === 1) is used to handle initial creation
    const focusIdx = views.indexOf(view);
    const focusFrom = focusIdx !== -1 ? views[focusIdx].state.selection.main.from : -1;

    const direction = split(view);

    if (direction !== 0 && focusIdx !== -1) {
      const target = views[Math.max(0, focusIdx + direction)];
      Promise.resolve().then(() => {
        target.focus();
        target.dispatch({ selection: EditorSelection.cursor(focusFrom) });
      });
    }
  }

  if (u.docChanged || u.transactions.some((tr) => tr.annotation(refreshAnnotation))) {
    scrollView(view);
  }
});

export const multiviewPlugin = ViewPlugin.fromClass(
  class {
    constructor(view) {
      this.view = view;
      const views = this.getViews();
      if (!views.length) this.editor = view;
      if (views.indexOf(view) === -1) views.push(view);
      if (view === this.editor) {
        split(view);
        Promise.resolve().then(() => {
          scrollView(view);
        });
      }
      this.setScrollStyle();
    }
    getViews() {
      return views;
    }
    getEditor() {
      return views[0];
    }
    setScrollStyle() {
      const styleProp = this.view.scrollDOM.style;
      styleProp.overflowY = 'hidden';
      styleProp.setProperty('padding-top', '0px', 'important');
    }
    removeScrollStyle() {
      const styleProp = this.view.scrollDOM.style;
      styleProp.overflowY = '';
      styleProp.setProperty('padding-top', '');
    }
    destroy() {
      // teardown the multiview when the extension is reconfigured/removed
      // non-`editor` split views will be fully discarded when the `editor`
      // loses its multiview extension
      if (this.view === this.editor) {
        this.removeScrollStyle();

        const root = this.editor.dom.parentElement;
        root.setAttribute('style', gridStylesDefault);

        const dom = this.view.dom;
        dom.setAttribute('style', 'background: transparent;');

        //gridStylesDefault = null;
        this.editor = null;

        const views = this.getViews();
        views.shift(); // keep the `editor`
        let v;
        while ((v = views.pop())) {
          v.destroy();
        }
      }
    }
  },
);

export const multiviewExtension = [multiviewPlugin, sideEffectExtension, partialViewField, multiviewKeymap];
