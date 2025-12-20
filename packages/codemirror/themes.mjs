import { syntaxHighlighting, HighlightStyle } from '@codemirror/language';
import { tags } from '@lezer/highlight';

/**
 * Create a CodeMirror theme extension for syntax highlighting.
 * Base editor styles are handled by CSS; this function only defines the
 * class mappings for syntax highlighting.
 * 
 * Tag mappings are based on what @lezer/javascript actually emits.
 * See: node_modules/@lezer/javascript/dist/index.js (styleTags definition)
 * 
 * @returns {Array} CodeMirror theme extensions [syntaxHighlighting]
 */
export function createCodeMirrorTheme() {
  
  // Map syntax tags to CSS class names
  // Order matters: more specific tags should come first for proper precedence
  const highlightStyles = [

    // Composed tags (more specific, must come first)
    { tag: tags.special(tags.string), class: 'cm-template-string' },
    { tag: tags.special(tags.propertyName), class: 'cm-private-property' },
    { tag: tags.special(tags.brace), class: 'cm-interpolation-brace' },
    { tag: tags.function(tags.variableName), class: 'cm-function-call' },
    { tag: tags.function(tags.propertyName), class: 'cm-method-call' },
    { tag: tags.function(tags.punctuation), class: 'cm-arrow' },
    { tag: tags.function(tags.definition(tags.variableName)), class: 'cm-function-declaration' },
    { tag: tags.definition(tags.variableName), class: 'cm-variable-definition' },
    { tag: tags.definition(tags.className), class: 'cm-class-definition' },
    { tag: tags.definition(tags.propertyName), class: 'cm-property-definition' },
    { tag: tags.definition(tags.special(tags.propertyName)), class: 'cm-private-property-definition' },
    { tag: tags.definition(tags.typeName), class: 'cm-type-definition' },
    
    // Keywords
    { tag: tags.controlKeyword, class: 'cm-control-keyword' },
    { tag: tags.operatorKeyword, class: 'cm-operator-keyword' },
    { tag: tags.definitionKeyword, class: 'cm-definition-keyword' },
    { tag: tags.moduleKeyword, class: 'cm-module-keyword' },
    { tag: tags.keyword, class: 'cm-keyword' },
    
    // Identifiers and names
    { tag: tags.variableName, class: 'cm-variable' },
    { tag: tags.propertyName, class: 'cm-property' },
    { tag: tags.labelName, class: 'cm-label' },
    { tag: tags.className, class: 'cm-class' },
    { tag: tags.typeName, class: 'cm-type' },
    
    // Literals
    { tag: tags.string, class: 'cm-string' },
    { tag: tags.number, class: 'cm-number' },
    { tag: tags.bool, class: 'cm-bool' },
    { tag: tags.null, class: 'cm-null' },
    { tag: tags.atom, class: 'cm-atom' },
    { tag: tags.regexp, class: 'cm-regexp' },
    { tag: tags.escape, class: 'cm-escape' },
    { tag: tags.self, class: 'cm-self' },
    
    // Operators
    { tag: tags.arithmeticOperator, class: 'cm-arithmetic-operator' },
    { tag: tags.logicOperator, class: 'cm-logic-operator' },
    { tag: tags.bitwiseOperator, class: 'cm-bitwise-operator' },
    { tag: tags.compareOperator, class: 'cm-compare-operator' },
    { tag: tags.updateOperator, class: 'cm-update-operator' },
    { tag: tags.definitionOperator, class: 'cm-definition-operator' },
    { tag: tags.derefOperator, class: 'cm-deref-operator' },
    
    // Punctuation
    { tag: tags.paren, class: 'cm-paren' },
    { tag: tags.squareBracket, class: 'cm-square-bracket' },
    { tag: tags.brace, class: 'cm-brace' },
    { tag: tags.punctuation, class: 'cm-punctuation' },
    { tag: tags.separator, class: 'cm-separator' },
    
    // Comments and meta
    { tag: tags.lineComment, class: 'cm-line-comment' },
    { tag: tags.blockComment, class: 'cm-block-comment' },
    { tag: tags.meta, class: 'cm-meta' },
    
    // Modifiers and special
    { tag: tags.modifier, class: 'cm-modifier' },
    { tag: tags.invalid, class: 'cm-invalid' },
  ];
  
  const highlightStyle = HighlightStyle.define(highlightStyles);
  
  return [syntaxHighlighting(highlightStyle)];
}
