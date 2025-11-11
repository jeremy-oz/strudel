import { StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView } from '@codemirror/view';

export const setFlash = StateEffect.define();
export const flashField = StateField.define({
  create() {
    return Decoration.none;
  },
  update(flash, tr) {
    try {
      for (let e of tr.effects) {
        if (e.is(setFlash)) {
          if (e.value && tr.newDoc.length > 0) {
            const mark = Decoration.mark({
              attributes: { style: `background-color: rgba(255,255,255, .4); filter: invert(10%)` },
            });
            // Se e.value é um objeto com from/to, usa o range customizado
            if (typeof e.value === 'object' && e.value.from !== undefined && e.value.to !== undefined) {
              flash = Decoration.set([mark.range(e.value.from, e.value.to)]);
            } else {
              // Caso contrário, destaca o documento inteiro (comportamento padrão)
              flash = Decoration.set([mark.range(0, tr.newDoc.length)]);
            }
          } else {
            flash = Decoration.set([]);
          }
        }
      }
      return flash;
    } catch (err) {
      console.warn('flash error', err);
      return flash;
    }
  },
  provide: (f) => EditorView.decorations.from(f),
});

export const flash = (view, ms = 200, range = null) => {
  view.dispatch({ effects: setFlash.of(range || true) });
  setTimeout(() => {
    view.dispatch({ effects: setFlash.of(false) });
  }, ms);
};

export const isFlashEnabled = (on) => (on ? flashField : []);
