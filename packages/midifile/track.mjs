import { Pattern, reify } from '@strudel/core';

// parse track selector: 0, "drums", "drums:0", "bass", etc.
export function parseTrackSelector(selector) {
  if (typeof selector === 'number') {
    return { type: 'index', index: selector };
  }
  if (typeof selector !== 'string') {
    return { type: 'index', index: 0 };
  }

  const str = selector.trim().toLowerCase();

  // type:index format
  if (str.includes(':')) {
    const [typeStr, indexStr] = str.split(':');
    const index = parseInt(indexStr, 10);

    if (typeStr === 'drums' || typeStr === 'drum') {
      return { type: 'drums', index: isNaN(index) ? 0 : index };
    }
    if (typeStr === 'melodic' || typeStr === 'melody') {
      return { type: 'melodic', index: isNaN(index) ? 0 : index };
    }
    return { type: 'name', name: typeStr, index: isNaN(index) ? 0 : index };
  }

  // pure numeric string
  const num = parseInt(str, 10);
  if (!isNaN(num) && str === String(num)) {
    return { type: 'index', index: num };
  }

  // type keywords
  if (str === 'drums' || str === 'drum') return { type: 'drums', index: 0 };
  if (str === 'melodic' || str === 'melody') return { type: 'melodic', index: 0 };

  // name matching
  return { type: 'name', name: str };
}

// check if track metadata matches selector
export function matchesTrackSelector(trackMeta, selector) {
  if (!trackMeta) return true; // no metadata = pass through

  switch (selector.type) {
    case 'index':
      return trackMeta.index === selector.index;

    case 'drums':
      if (!trackMeta.isDrum) return false;
      if (selector.index === 0) return true;
      return trackMeta.index === selector.index;

    case 'melodic':
      if (trackMeta.isDrum) return false;
      if (selector.index === 0) return true;
      return trackMeta.index === selector.index;

    case 'name': {
      if (!trackMeta.name) return false;
      const nameLower = trackMeta.name.toLowerCase();
      return nameLower.includes(selector.name);
    }

    default:
      return true;
  }
}

function filterByTrack(selector, pat) {
  const parsed = parseTrackSelector(selector);
  return pat.filterValues((value) => matchesTrackSelector(value._midiTrack, parsed));
}

// select tracks from a midifile pattern
// midifile("song.mid").track(0)
// midifile("song.mid").track("drums")
// midifile("song.mid").track("drums:0")
// midifile("song.mid").track("bass")
// midifile("song.mid").track("0 1 2") - pattern switching
Pattern.prototype.track = function (selector) {
  const selectorPat = reify(selector);

  // simple value = direct filtering
  if (selectorPat._isConstant) {
    return filterByTrack(selector, this);
  }

  // pattern selector = filter based on current cycle
  return new Pattern((state) => {
    const selectorHaps = selectorPat.discreteOnly().query(state);
    if (selectorHaps.length === 0) return [];

    const currentSelector = selectorHaps[0].value;
    const parsed = parseTrackSelector(currentSelector);
    return this.query(state).filter((hap) => matchesTrackSelector(hap.value._midiTrack, parsed));
  });
};

Pattern.prototype.midiTrack = Pattern.prototype.track;

// standalone function
export function track(selector, pat) {
  if (pat === undefined) return (p) => p.track(selector);
  return pat.track(selector);
}
