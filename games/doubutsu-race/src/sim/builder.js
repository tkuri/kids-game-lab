// Collects the pieces of a course as plain data. Sections call these helpers;
// the result feeds both the simulation (createWorld) and the renderer.

export function createBuilder(theme, options = {}) {
  const b = {
    theme,
    options,
    solids: [],
    triggers: [],
    hazards: [],
    items: [],
    checkpoints: [],
    segments: [],
    decor: [],
    signs: [],
    nextId: 1,
  };

  // A block with a flat top. `o` may set mat, surface, climb, move, crumble, tilt, conv, id...
  b.box = (x0, x1, y0, y1, z0, z1, o = {}) => {
    const solid = { kind: "box", x0, x1, y0, y1, z0, z1, mat: "ground", ...o };
    if ((solid.move || solid.crumble || solid.tilt) && !solid.id) solid.id = `s${b.nextId++}`;
    b.solids.push(solid);
    return solid;
  };

  // A thick floor slab whose top is at y.
  b.floor = (x0, x1, z0, z1, y = 0, o = {}) => b.box(x0, x1, y - (o.depth ?? 3), y, z0, z1, o);

  // A slope along z from height ya (at z0) to yb (at z1).
  b.ramp = (x0, x1, z0, z1, ya, yb, o = {}) => {
    const solid = { kind: "ramp", x0, x1, z0, z1, ya, yb, thick: 1.2, mat: "ground", ...o };
    // Rough bounds keep the renderer and indexes simple.
    solid.y0 = Math.min(ya, yb) - solid.thick;
    solid.y1 = Math.max(ya, yb);
    b.solids.push(solid);
    return solid;
  };

  // Low fences along both edges of a straight floor so beginners do not slip off.
  b.rails = (x0, x1, z0, z1, y = 0, height = 1.7) => {
    b.box(x0 - 0.5, x0, y, y + height, z0, z1, { mat: "rail", noAssist: true });
    b.box(x1, x1 + 0.5, y, y + height, z0, z1, { mat: "rail", noAssist: true });
  };

  b.trigger = (type, x0, x1, y0, y1, z0, z1, data = {}) => {
    b.triggers.push({ type, x0, x1, y0, y1, z0, z1, ...data });
  };

  b.hazard = (h) => {
    b.hazards.push(h);
    return b.hazards.length - 1;
  };

  b.item = (x, y, z) => b.items.push({ x, y: y + 1.1, z });
  b.itemRow = (z, y, xs) => xs.forEach((x) => b.item(x, y, z));

  b.checkpoint = (z, y, x0, x1) => {
    const spawns = [];
    const cols = 4;
    for (let i = 0; i < 8; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      spawns.push({ x: x0 + ((col + 0.5) / cols) * (x1 - x0), y, z: z + 1.5 + row * 2 });
    }
    b.checkpoints.push({ z, y, spawns });
  };

  // AI route choices for a stretch of course. Each route is a list of nodes.
  b.segment = (z0, z1, routes) => b.segments.push({ z0, z1, routes });

  b.deco = (type, x, y, z, o = {}) => b.decor.push({ type, x, y, z, ...o });
  b.sign = (text, x, y, z, o = {}) => b.signs.push({ text, x, y, z, ...o });

  b.finish = (length, extra = {}) => ({
    theme: b.theme,
    length,
    solids: b.solids,
    triggers: b.triggers,
    hazards: b.hazards,
    items: b.items,
    checkpoints: b.checkpoints.sort((p, q) => p.z - q.z),
    segments: b.segments.sort((p, q) => p.z0 - q.z0),
    decor: b.decor,
    signs: b.signs,
    killY: -7,
    ...extra,
  });
  return b;
}
