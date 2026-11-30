// Dimensions of the world
export const WORLD = {
    width: 1000,
    height: 640,
    grid: 20,
};

// Id of the last obstacle we created
let lastObstacleId = 0;

// Get the next obstacle id for creation and increment the id counter
function getNextObstacleId() {
  lastObstacleId += 1;
  return lastObstacleId;
}


// The type for the shape of the obstacle
export type ObstacleShape =
  | {kind: "rectangle"; width: number; height: number}
  | { kind: "circle"; radius: number}

// Type to store changes or modifications to an obstacle
type Changes = {
    x?: number;
    y?: number;
    shape?: ObstacleShape;
    color?: string;
    name?: string;
}

// Obstacle Class
// We make this a producer and unmodifiable so that we can store it
// in history
export class Obstacle {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly shape: ObstacleShape;
  readonly color: string;
  readonly name: string;

  // Constructor for creating an object
  constructor(x: number, y: number, shape: ObstacleShape, color: string, name: string = shape.kind === "rectangle" ? "Rectangle" : "Circle", id: number = getNextObstacleId()) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.shape = Object.freeze({...shape});
    this.color = color;
    this.name = name

    Object.freeze(this);
  }

  // Return the width based on the kind of object
  get width() {
    return this.shape.kind === "circle" ? this.shape.radius * 2 : this.shape.width;
  }

  // Return the height based on the kind of object
  get height() {
    return this.shape.kind === "circle" ? this.shape.radius * 2 : this.shape.height;
  }

  // Return a copy when changes are called with the same id
  with(changes: Changes) {
    return new Obstacle(
        changes.x ?? this.x,
        changes.y ?? this.y,
        changes.shape ?? this.shape,
        changes.color ?? this.color,
        changes.name ?? this.name,
        this.id,
    )
  }

  // Check to see if an object contains a point based on its type
  contains(x: number, y: number) {
    if (this.shape.kind === "circle") {
        return Math.hypot(x-this.x, y-this.y) <= this.shape.radius;
    }

    return (Math.abs(x-this.x) <= this.width / 2 && Math.abs(y-this.y) <= this.height / 2);
  }

  // Draw the object based on the color
  draw(ctx: CanvasRenderingContext2D, selected = false) {
    ctx.save();
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color + "35";
    ctx.shadowBlur = 18;

    // Draw and fill based on the shape type
    if (this.shape.kind === "rectangle") {
      const {width, height} = this.shape;
      ctx.fillRect(this.x - width / 2, this.y - height / 2, width, height);
    } else {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.shape.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.shadowBlur = 0;

    // If an object has selected attribute, draw a box slightly outside of the
    // object. We don't care if the object is a circle to draw a circle
    // instead of a rectangle, that is not normal UI behavior
    // Note: selection outlines are now drawn in page.tsx

    // if (selected) {
    //     const left = this.x - this.width / 2 - 6;
    //     const top = this.y-this.height / 2 - 6;
    //     const width = this.width + 12;
    //     const height = this.height + 12;

    //     ctx.strokeStyle = "#f8fafc"
    //     ctx.lineWidth = 1.5;
    //     ctx.setLineDash([5, 4]);
    //     ctx.strokeRect(left, top, width, height);

    //     ctx.setLineDash([]);
    //     ctx.fillStyle = "#f8fafc";

    //     // dots are additional markers (if needed) for selection outline
    //     for (const [x, y] of [[left, top], [left + width, top], [left, top + height], [left + width, top + height]]) {
    //         ctx.beginPath();
    //         ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    //         ctx.fill();
    //     }
    // }

    ctx.restore();
  }
}

// Keep a value within max and min
export function clamp(value: number, min: number, max: number) {
    return Math.max(min, Math.min(max, value));
}

// Returns a copy of the obstacle at a valid position (in world) with optional snapping
export function place(obstacle: Obstacle, x: number, y: number, snap: boolean) {
    const round = (value : number) => snap ? Math.round(value / WORLD.grid) * WORLD.grid : value;

    return obstacle.with({x: clamp(round(x), obstacle.width / 2, WORLD.width - obstacle.width / 2), y: clamp(round(y), obstacle.height / 2, WORLD.height - obstacle.height / 2)});
}

// Find the topmost obstacle under the point without changing the items array
export function hitTest(items: readonly Obstacle[], x: number, y: number) {
    return [...items].reverse().find((item) => item.contains(x, y));
}

// Type to store history of objects
export type History = {
    past: Obstacle[][];
    present: Obstacle[];
    future: Obstacle[][];
};
