import { syntaxHighlighting, HighlightStyle } from '@codemirror/language';
import { tags } from '@lezer/highlight';

/**
 * Create a CodeMirror theme extension for syntax highlighting.
 * Base editor styles are handled by CSS; this function only defines the
 * class mappings for syntax highlighting.
 * @returns {Array} CodeMirror theme extensions [syntaxHighlighting]
 */
export function createCodeMirrorTheme() {
  // Create HighlightStyle that maps syntax tags to well-known CSS class names
  // Colors are handled by base-theme.css and theme-specific CSS files
  const highlightStyles = [
    { tag: tags.keyword, class: 'cm-keyword' },
    { tag: tags.string, class: 'cm-string' },
    { tag: tags.number, class: 'cm-number' },
    { tag: tags.comment, class: 'cm-comment' },
    { tag: tags.variableName, class: 'cm-variable' },
    { tag: tags.function(tags.variableName), class: 'cm-function' },
    { tag: [tags.typeName, tags.definition(tags.typeName)], class: 'cm-type' },
    { tag: tags.propertyName, class: 'cm-property' },
    { tag: tags.attributeName, class: 'cm-attribute' },
    { tag: tags.tagName, class: 'cm-tag' },
    { tag: tags.bracket, class: 'cm-bracket' },
    { tag: tags.meta, class: 'cm-meta' },
    { tag: tags.className, class: 'cm-class' },
    { tag: tags.operator, class: 'cm-operator' },
    { tag: tags.atom, class: 'cm-atom' },
    { tag: tags.labelName, class: 'cm-label' },
    { tag: tags.escape, class: 'cm-special' },
    { tag: tags.punctuation, class: 'cm-punctuation' },
    { tag: tags.unit, class: 'cm-unit' },
    { tag: tags.invalid, class: 'cm-invalid' },
  ];
  
  const highlightStyle = HighlightStyle.define(highlightStyles);
  
  return [syntaxHighlighting(highlightStyle)];
}