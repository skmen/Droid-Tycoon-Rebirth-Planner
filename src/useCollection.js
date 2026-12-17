import { useEffect, useMemo, useState } from 'react';
import { CYCLES } from './data.js';
import { loadFusions } from './storage.js';
import { NAMES, TIERS, changeCopy, highestCopies, importCollection } from './collection.js';

const key = cycle => 'nextrebirth-copies-' + cycle;

function read(cycle, fusions) {
  try {
    const saved = JSON.parse(localStorage.getItem(key(cycle)));
    if (Array.isArray(saved)) return saved.filter(d => NAMES.includes(d?.name) && TIERS.includes(d.tier));
    return importCollection(JSON.parse(localStorage.getItem('nextrebirth-shopping-' + cycle)), fusions);
  } catch {
    return importCollection([], fusions);
  }
}

export default function useCollection(cycle) {
  const [collections, setCollections] = useState(() => {
    const fusions = loadFusions();
    return CYCLES.map((_, i) => read(i + 1, fusions[i + 1]));
  });
  const [notice, setNotice] = useState(null);
  const [unsaved, setUnsaved] = useState(false);
  const items = collections[cycle - 1];
  const highest = useMemo(() => highestCopies(items), [items]);

  useEffect(() => {
    setNotice(null);
  }, [cycle]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(id);
  }, [notice]);

  function save(next) {
    try {
      localStorage.setItem(key(cycle), JSON.stringify(next));
      setUnsaved(false);
    } catch { setUnsaved(true); }
    setCollections(current => current.map((list, i) => i === cycle - 1 ? next : list));
  }
  function change(name, from, to) {
    const next = changeCopy(items, name, from, to);
    if (next === items) return;
    setNotice({ items, text: name + (from && to ? ' → ' + to : to ? ' added · ' + to : ' removed') });
    save(next);
  }
  function undo() {
    save(notice.items);
    setNotice(null);
  }
  return { items, highest, notice, unsaved, undo, change };
}
