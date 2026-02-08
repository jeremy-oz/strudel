let kabel;
export const ensureKabelsalat = async () => {
  if (kabel) return kabel;
  kabel = import('@kabelsalat/web').then(({ SalatRepl }) => {
    return new SalatRepl({ localScope: true });
  });
  return kabel;
};

export const compileKabel = async (code) => {
  const kabel = await ensureKabelsalat();
  const node = kabel.evaluate(code);
  return node.compile({ log: false });
};
