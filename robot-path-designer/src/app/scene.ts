import type { Obstacle } from "./editor";
import { Robot } from "./robot";
import type { Goal } from "./goal";

export type Point = {
    x: number;
    y: number;
}

export type Scene = {
    items: Obstacle[];
    robot: Robot;
    goal: Goal | null;
    path: Point[];
};

export type SceneHistory = {
    past: Scene[];
    present: Scene;
    future: Scene[];
}

export type Action = 
    | {type: "commit"; scene: Scene}
    | {type: "undo"}
    | {type: "redo"};

export function createSceneHistory(): SceneHistory {
    return {
        past: [],
        present: {
            items: [],
            robot: new Robot(80, 80),
            goal: null,
            path: []
        },
        future: [],
    };
}

export function sceneReducer(state: SceneHistory, action: Action): SceneHistory {
    if (action.type === "commit") {
        return {
            past: [...state.past, state.present].slice(-100),
            present: action.scene,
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

export function routePoints(robot: Robot, goal: Goal | null, samples: Point[]) {
    return goal && samples.length ? [robot, ...samples, goal] : [];
}

export function drawPath(ctx: CanvasRenderingContext2D, robot: Robot, goal: Goal | null, samples: Point[]) {
    const points = routePoints(robot, goal, samples);

    if (points.length < 2) { return; }

    ctx.save();
    ctx.strokeStyle = "#2563eb"
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);

    for (const point of points.slice(1)) {
        ctx.lineTo(point.x, point.y);
    }

    ctx.stroke();
    ctx.restore();
}




