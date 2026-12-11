export function orderTasks(tasks) {
  const ordered = new Map();
  for (;;) {
    const ready = tasks.filter(task => !ordered.has(task.id) && task.dependencies.every(id => ordered.has(id)));
    if (!ready.length) return ordered;
    for (const task of ready) ordered.set(task.id, task);
  }
}

export function findCycle(tasks) {
  const byId = new Map(tasks.map(task => [task.id, task]));
  const active = new Set();
  const visited = new Set();
  function visit(id) {
    if (active.has(id)) {
      const path = [...active];
      return [...path.slice(path.indexOf(id)), id];
    }
    if (visited.has(id)) return null;
    active.add(id);
    for (const dependency of byId.get(id).dependencies) {
      const cycle = visit(dependency);
      if (cycle) return cycle;
    }
    active.delete(id);
    visited.add(id);
    return null;
  }
  for (const id of byId.keys()) {
    const cycle = visit(id);
    if (cycle) return cycle;
  }
  return null;
}
