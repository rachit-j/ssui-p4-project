export const WORLD = {
    width: 1000,
    height: 640,
    grid: 20,
};

let lastObstacleId = 0;

function getNextObstacleId() {
  lastObstacleId += 1;
  return lastObstacleId;
}


export type ObstacleShape =
  | {kind: "rectangle"; width: number; height: number}
  | { kind: "circle"; radius: number}

type Changes = {
    x?: number;
    y?: number;
    shape?: ObstacleShape;
    color?: string;
    name?: string;
}

export class Obstacle {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly shape: ObstacleShape;
  readonly color: string;
  readonly name: string;

  constructor(x: number, y: number, shape: ObstacleShape, color: string, name: string = shape.kind === "rectangle" ? "Rectangle" : "Circle", id: number = getNextObstacleId()) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.shape = Object.freeze({...shape});
    this.color = color;
    this.name = name

    Object.freeze(this);
  }

  get width() {
    return this.shape.kind === "circle" ? this.shape.radius * 2 : this.shape.width;
  }

  get height() {
    return this.shape.kind === "circle" ? this.shape.radius * 2 : this.shape.height;
  }

  // return changed copy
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

  contains(x: number, y: number) {
    if (this.shape.kind === "circle") {
        return Math.hypot(x-this.x, y-this.y) <= this.shape.radius;
    }

    return (Math.abs(x-this.x) <= this.width / 2 && Math.abs(y-this.y) <= this.height / 2);
  }

  draw(ctx: CanvasRenderingContext2D, selected = false) {
    ctx.save();
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color + "35";
    ctx.shadowBlur = 18;

    if (this.shape.kind === "rectangle") {
      const {width, height} = this.shape;
      ctx.fillRect(this.x - width / 2, this.y - height / 2, width, height);
    } else {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.shape.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.shadowBlur = 0;

    if (selected) {
        const left = this.x - this.width / 2 - 6;
        const top = this.y-this.height / 2 - 6;
        const width = this.width + 12;
        const height = this.height + 12;

        ctx.strokeStyle = "#f8fafc"
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(left, top, width, height);

        ctx.setLineDash([]);
        ctx.fillStyle = "#f8fafc";

        // dots are for selection
        for (const [x, y] of [[left, top], [left + width, top], [left, top + height], [left + width, top + height]]) {
            ctx.beginPath();
            ctx.arc(x, y, 2.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    ctx.restore();
  }
}

export function clamp(value: number, min: number, max: number) {
    return Math.max(min, Math.min(max, value));
}

export function place(obstacle: Obstacle, x: number, y: number, snap: boolean) {
    const round = (value : number) => snap ? Math.round(value / WORLD.grid) * WORLD.grid : value;

    return obstacle.with({x: clamp(round(x), obstacle.width / 2, WORLD.width - obstacle.width / 2), y: clamp(round(y), obstacle.height / 2, WORLD.height - obstacle.height / 2)});
}

export function hitTest(items: readonly Obstacle[], x: number, y: number) {
    return [...items].reverse().find((item) => item.contains(x, y));
}

export type History = {
    past: Obstacle[][];
    present: Obstacle[];
    future: Obstacle[][];
};

export type HistoryAction = 
    | {type: "commit"; items: Obstacle[]}
    | {type: "undo"}
    | {type: "redo"};

export function historyReducer(state: History, action: HistoryAction) {
    if (action.type === "commit") {
        return {
            past: [...state.past, state.present].slice(-100),
            present: action.items,
            future: [],
        }
    };

    if (action.type === "undo" && state.past.length) {
        return {
            past: state.past.slice(0, -1),
            present: state.past[state.past.length - 1],
            future: [state.present, ...state.future]
        };
    }

    if (action.type === "redo" && state.future.length) {
        return {
            past: [...state.past, state.present],
            present: state.future[0],
            future: state.future.slice(1)
        };
    }

    return state;
}