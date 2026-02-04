import { getLeafLocations } from '@strudel/mini';

let languages = new Map();
// config = { getLocations: (code: string, offset?: number) => number[][] }
// see mondough.mjs for example use
// the language will kick in when the code contains a template literal of type
// example: mondo`...` will use language of type "mondo"
// TODO: refactor tidal.mjs to use this
export function registerLanguage(type, config) {
  languages.set(type, config);
}
export function getLanguages() {
  return languages;
}
const languageLiteral = {
  canHandle: (phase, node, context) => {
    if (phase !== 'enter') return false;
    return isLanguageLiteral(node);
  },
  handle: function (node, context) {
    context.miniLocations ??= [];
    const { options, miniLocations } = context;
    const { emitMiniLocations } = options;
    const { name } = node.tag;
    const language = languages.get(name);
    const code = node.quasi.quasis[0].value.raw;
    const offset = node.quasi.start + 1;
    if (emitMiniLocations) {
      const locs = language.getLocations(code, offset);
      miniLocations.push(...locs);
    }
    this.skip();
    return this.replace(languageWithLocation(name, code, offset));
  },
};

const tidal = {
  canHandle: (phase, node, context) => {
    if (phase !== 'enter') return false;
    return isTemplateLiteral(node, 'tidal');
  },
  handle: function (node, context) {
    context.miniLocations ??= [];
    const { options, miniLocations } = context;
    const { emitMiniLocations } = options;
    const raw = node.quasi.quasis[0].value.raw;
    const offset = node.quasi.start + 1;
    if (emitMiniLocations) {
      const stringLocs = collectHaskellMiniLocations(raw, offset);
      miniLocations.push(...stringLocs);
    }
    this.skip();
    return this.replace(tidalWithLocation(raw, offset));
  },
};

const backtick = {
  canHandle: (phase, node, context, parent) => {
    if (phase !== 'enter') return false;
    return isBackTickString(node, parent);
  },
  handle: function (node, context) {
    context.miniLocations ??= [];
    const { options, input, miniDisableRanges, miniLocations } = context;
    const { emitMiniLocations } = options;
    if (isMiniDisabled(node.start, miniDisableRanges)) {
      return;
    }
    const { quasis } = node;
    const { raw } = quasis[0].value;
    this.skip();
    emitMiniLocations && collectMiniLocations(raw, node, miniLocations, input);
    return this.replace(miniWithLocation(raw, node));
  },
};

const doublequotes = {
  canHandle: (phase, node, context) => {
    if (phase !== 'enter') return false;
    return isStringWithDoubleQuotes(node);
  },
  handle: function (node, context) {
    context.miniLocations ??= [];
    const { options, input, miniDisableRanges, miniLocations } = context;
    const { emitMiniLocations } = options;
    if (isMiniDisabled(node.start, miniDisableRanges)) {
      return;
    }
    const { value } = node;
    this.skip();
    emitMiniLocations && collectMiniLocations(value, node, miniLocations, input);
    return this.replace(miniWithLocation(value, node));
  },
};

const model = {
  canHandle: (phase, node, context) => {
    if (phase !== 'enter') return false;
    return isLanguageLiteral(node);
  },
  handle: function (node, context) {
    context.miniLocations ??= [];
    const { options, miniLocations } = context;
    const { emitMiniLocations } = options;
  },
};

function isLanguageLiteral(node) {
  return node.type === 'TaggedTemplateExpression' && languages.has(node.tag.name);
}

function languageWithLocation(name, value, offset) {
  return {
    type: 'CallExpression',
    callee: {
      type: 'Identifier',
      name: name,
    },
    arguments: [
      { type: 'Literal', value },
      { type: 'Literal', value: offset },
    ],
    optional: false,
  };
}

function collectHaskellMiniLocations(haskellCode, offset) {
  return haskellCode
    .split('')
    .reduce((acc, char, i) => {
      if (char !== '"') {
        return acc;
      }
      if (!acc.length || acc[acc.length - 1].length > 1) {
        acc.push([i + 1]);
      } else {
        acc[acc.length - 1].push(i);
      }
      return acc;
    }, [])
    .map(([start, end]) => {
      const miniString = haskellCode.slice(start, end);
      return getLeafLocations(`"${miniString}"`, offset + start - 1);
    })
    .flat();
}

function isTemplateLiteral(node, value) {
  return node.type === 'TaggedTemplateExpression' && node.tag.name === value;
}

function tidalWithLocation(value, offset) {
  return {
    type: 'CallExpression',
    callee: {
      type: 'Identifier',
      name: 'tidal',
    },
    arguments: [
      { type: 'Literal', value },
      { type: 'Literal', value: offset },
    ],
    optional: false,
  };
}

function isBackTickString(node, parent) {
  return node.type === 'TemplateLiteral' && parent.type !== 'TaggedTemplateExpression';
}

function isMiniDisabled(offset, miniDisableRanges) {
  for (const [start, end] of miniDisableRanges) {
    if (offset >= start && offset < end) {
      return true;
    }
  }
  return false;
}

function miniWithLocation(value, node) {
  const { start: fromOffset } = node;

  const minilang = languages.get('minilang');
  let name = 'm';
  if (minilang && minilang.name) {
    name = minilang.name; // name is expected to be exported from the package of the minilang
  }

  return {
    type: 'CallExpression',
    callee: {
      type: 'Identifier',
      name,
    },
    arguments: [
      { type: 'Literal', value },
      { type: 'Literal', value: fromOffset },
    ],
    optional: false,
  };
}

const collectMiniLocations = (value, node, miniLocations, input) => {
  const minilang = languages.get('minilang');
  if (minilang) {
    const code = `[${value}]`;
    const locs = minilang.getLocations(code, node.start);
    miniLocations.push(...locs);
  } else {
    const leafLocs = getLeafLocations(`"${value}"`, node.start, input);
    miniLocations.push(...leafLocs);
  }
};

function isStringWithDoubleQuotes(node, locations, code) {
  if (node.type !== 'Literal') {
    return false;
  }
  return node.raw[0] === '"';
}

export const miniTranspilerPlugins = [languageLiteral, tidal, backtick, doublequotes];
