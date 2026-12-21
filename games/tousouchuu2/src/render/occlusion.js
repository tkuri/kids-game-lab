// Rendering bounds only. Transparency never changes collisions or AI sight.
export function sceneryBounds(object, unit) {
  const art = object.art;
  if (["flowerHouse", "cookieHouse"].includes(art)) {
    return { halfWidth: object.width * unit * 0.58, height: ((object.height * 38 + 155) * unit) / 56 };
  }
  if (["tree", "lollipopTree", "treeTunnel", "candyTunnel"].includes(art)) {
    return { halfWidth: unit * 1.5, height: unit * 3.55 };
  }
  if (["hidingFlower", "cottonCandyFlower"].includes(art)) {
    return { halfWidth: unit, height: unit * 1.8 };
  }
  if (art === "donutArch") return { halfWidth: unit * 1.33, height: unit * 1.72 };
  if (["flowerBed", "waferBed"].includes(art))
    return { halfWidth: object.width * unit * 0.52, height: unit };
  if (["slide", "waferSlide"].includes(art)) return { halfWidth: unit * 1.7, height: unit * 2 };
  return null;
}

export function hidesCharacter(object, actor, camera) {
  const bounds = sceneryBounds(object, camera.scale);
  if (!bounds || actor.y >= object.y || actor.inactive || actor.state === "tunnel") return false;
  const p = camera.project(actor.x, actor.y);
  const q = camera.project(object.x, object.y);
  const head = p.y - camera.scale * 1.4;
  return (
    Math.abs(p.x - q.x) < bounds.halfWidth + camera.scale * 0.45 && p.y > q.y - bounds.height && head < q.y
  );
}

export function fadeScenery(current, hidden, dt, reduced) {
  const target = hidden ? 0.35 : 1;
  return reduced ? target : current + (target - current) * (1 - Math.exp(-dt * 12));
}
