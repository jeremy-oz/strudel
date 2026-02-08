const bareSample = {
  canHandle: (phase, node, context, parent) => {
    if (phase !== 'enter') return false;
    return isBareSamplesCall(node, parent);
  },
  handle: function (node, context) {
    this.replace(withAwait(node));
  },
};

function isBareSamplesCall(node, parent) {
  return node.type === 'CallExpression' && node.callee.name === 'samples' && parent.type !== 'AwaitExpression';
}

function withAwait(node) {
  return {
    type: 'AwaitExpression',
    argument: node,
  };
}

export const sampleTranspilerPlugins = bareSample;
