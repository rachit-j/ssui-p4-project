import type { Obstacle } from "./editor";
import type { Point } from "./scene";

// Small tolerance for floating point errors
const EPS = 1e-9;

// Find contact from moving point against circle
// 0 -> start, 1 -> end, null -> no collision
function circleTime(
  from: Point,
  to: Point,
  center: Point,
  radius: number
): number | null {
  // Movement vector
  const dx = to.x - from.x;
  const dy = to.y - from.y;

  // Starting position relative to the center of the circle
  const mx = from.x - center.x;
  const my = from.y - center.y;

  const c = mx * mx + my * my - radius * radius;

  // Already touching or overlapping
  if (c <= EPS) return 0;

  // No meaningful movement and start is outside of circle
  const a = dx * dx + dy * dy;
  if (a <= EPS) return null;

  // Solve the quadratic equation for where the movement meets the circle
  const b = mx * dx + my * dy;
  const discriminant = b * b - a * c;

  // A negative discriminant means there is no intersection
  if (discriminant < -EPS) return null;

  // Smallest root gives the first contact
  const t = (-b - Math.sqrt(Math.max(0, discriminant))) / a;

  // Only find contact within this segement of movement
  return t >= -EPS && t <= 1 + EPS
    ? Math.max(0, Math.min(1, t))
    : null;
}

// Find contact from moving point against rectangle
function boxTime(
  from: Point,
  to: Point,
  left: number,
  right: number,
  top: number,
  bottom: number
): number | null {
  // Track interval where movement is inside both axis boundaries
  let enter = 0;
  let exit = 1;

  for (const [start, delta, min, max] of [
    [from.x, to.x - from.x, left, right],
    [from.y, to.y - from.y, top, bottom],
  ]) {
    if (Math.abs(delta) <= EPS) {
      // Without movement on this axis the start must be within its boundaries
      if (start < min - EPS || start > max + EPS) {
        return null;
      }
    } else {
      // Find when the movement crosses each boundary on this axis
      const a = (min - start) / delta;
      const b = (max - start) / delta;

      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));

      // No shared interval means movement does not hit rectangle
      if (enter > exit + EPS) return null;
    }
  }

  return Math.max(0, Math.min(1, enter));
}

// Find contact between circular robot againt one obstacle
export function collisionTime(
  from: Point,
  to: Point,
  radius: number,
  obstacle: Obstacle
): number | null {
  // If the object is a circle return the result of circleTime
  if (obstacle.shape.kind === "circle") {
    return circleTime(
      from,
      to,
      obstacle,
      radius + obstacle.shape.radius
    );
  }

  // Essentially, above we added the radius in circletime so we can check
  // the collision boundary. But for rectangles we have to extend it to
  // see if the robot's center is in the extended area, which counts as a collision
  // and we need 2 boxtimes and 4 circle times (for rounded corners since robot is round)
  const left = obstacle.x - obstacle.width / 2;
  const right = obstacle.x + obstacle.width / 2;
  const top = obstacle.y - obstacle.height / 2;
  const bottom = obstacle.y + obstacle.height / 2;

  // account for radius and rounded corners
  const times = [
    boxTime(
      from, to,
      left - radius, right + radius,
      top, bottom
    ),

    boxTime(
      from, to,
      left, right,
      top - radius, bottom + radius
    ),

    ...[
      { x: left, y: top },
      { x: right, y: top },
      { x: left, y: bottom },
      { x: right, y: bottom },
    ].map((corner) =>
      circleTime(from, to, corner, radius)
    ),
  ].filter((time): time is number => time !== null);

  return times.length ? Math.min(...times) : null;
}

export type PathCollision = {
  distance: number;
  obstacle: Obstacle;
};

// Check the full path and return the first collision
export function firstPathCollision(
  points: Point[],
  radius: number,
  obstacles: readonly Obstacle[]
): PathCollision | null {
  if (!points.length) return null;

  // check if the starting position is blocked
  const overlap = obstacles.find(
    (obstacle) =>
      collisionTime(
        points[0],
        points[0],
        radius,
        obstacle
      ) !== null
  );

  if (overlap) {
    return { distance: 0, obstacle: overlap };
  }

  // Total length of segments already checked
  let distance = 0;

  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1];
    const to = points[i];

    const length = Math.hypot(
      to.x - from.x,
      to.y - from.y
    );

    let nearest: {
      t: number;
      obstacle: Obstacle;
    } | null = null;

    // find the earliest obstacle (if its there)
    for (const obstacle of obstacles) {
      const t = collisionTime(from, to, radius, obstacle);

      if (t !== null && (!nearest || t < nearest.t)) {
        nearest = { t, obstacle };
      }
    }

    // Return the total distance until the collision along the path
    if (nearest) {
      return {
        distance: distance + length * nearest.t,
        obstacle: nearest.obstacle,
      };
    }

    distance += length;
  }

  // We didnt hit an object
  return null;
}