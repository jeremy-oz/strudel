import { ViewPlugin, Decoration } from '@codemirror/view';
import { syntaxTree } from '@codemirror/language';

/**
 * Finds all double-quoted strings (mini-notation) in the visible viewport
 * and returns decorations to mark them with the cm-mini-notation class.
 */
function findMiniNotationStrings(view) {
  const decorations = [];
  const doc = view.state.doc;
  
  // Only scan visible ranges for performance
  for (let { from, to } of view.visibleRanges) {
    syntaxTree(view.state).iterate({
      from,
      to,
      enter: (node) => {
        // Check if this is a string node
        if (node.name === 'String') {
          const text = doc.sliceString(node.from, node.to);
          
          // Check if it starts with double quote (mini-notation convention)
          if (text.startsWith('"')) {
            decorations.push(
              Decoration.mark({ 
                class: 'cm-mini-notation' 
              }).range(node.from, node.to)
            );
          }
        }
      },
    });
  }
  
  return Decoration.set(decorations, true);
}

/**
 * ViewPlugin that applies the cm-mini-notation class to double-quoted strings.
 * This allows themes to style mini-notation strings differently from other literals.
 */
export const miniNotationPlugin = ViewPlugin.fromClass(
  class {
    decorations;
    
    constructor(view) {
      this.decorations = findMiniNotationStrings(view);
    }
    
    update(update) {
      // Rebuild decorations on document changes or viewport changes
      if (update.docChanged || update.viewportChanged) {
        this.decorations = findMiniNotationStrings(update.view);
      }
    }
  },
  {
    decorations: v => v.decorations,
  }
);

