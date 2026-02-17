const bareSample = {
  walk: (context) => ({
    enter: function (node, parent, prop, index) {
      if (!isBareSamplesCall(node, parent)) return;
      this.replace(withAwait(node));
    },
  }),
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
