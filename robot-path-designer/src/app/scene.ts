import type { Obstacle } from "./editor";
import { Robot } from "./robot";
import type { Goal } from "./goal";

// Type for a point
export type Point = {
    x: number;
    y: number;
}

// Type for the scene (obstacles + path + robot + goal)
export type Scene = {
    items: Obstacle[];
    robot: Robot;
    goal: Goal | null;
    path: Point[];
};

// Type for history of scenes
export type SceneHistory = {
    past: Scene[];
    present: Scene;
    future: Scene[];
}

// Types for different types of actions
export type Action = 
    | {type: "commit"; scene: Scene}
    | {type: "undo"}
    | {type: "redo"};

// Function to initially create a linear scene history
// No past, present only has new robot, no future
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

// Manage scenes for edits, undo, redo
export function sceneReducer(state: SceneHistory, action: Action): SceneHistory {
    if (action.type === "commit") {
        // If commit, then return a new scenehistory object with max 100 past scenes
        // and the new scene as the present
        return {
            past: [...state.past, state.present].slice(-100),
            present: action.scene,
            future: [],
        }
    };

    if (action.type === "undo" && state.past.length) {
        // Put the last scene as the present and put the present scene onto the head
        // of the future list (stack)
        return {
            past: state.past.slice(0, -1),
            present: state.past[state.past.length - 1],
            future: [state.present, ...state.future]
        };
    }

    if (action.type === "redo" && state.future.length) {
        // Pop off the head of the future list and make that the present, move the
        // old present to the past.
        return {
            past: [...state.past, state.present],
            present: state.future[0],
            future: state.future.slice(1)
        };
    }

    // If operation is invalid, leave state unchanged
    return state;
}

// Connect the robot, the drawn path points, and the goal
// Return no path if there is no goal or drawn path
export function routePoints(robot: Robot, goal: Goal | null, samples: Point[]) {
    return goal && samples.length ? [robot, ...samples, goal] : [];
}

// Draw the actual line for the path, connecting the robot, the goal, and the humanly-drawn points
export function drawPath(ctx: CanvasRenderingContext2D, robot: Robot, goal: Goal | null, samples: Point[]) {
    const points = routePoints(robot, goal, samples);

    if (points.length < 2) { return; }

    ctx.save();
    ctx.strokeStyle = "#2563eb"
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Start at the robot, then go to each point until we hit the goal (last point)
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);

    for (const point of points.slice(1)) {
        ctx.lineTo(point.x, point.y);
    }

    ctx.stroke();
    ctx.restore();
}




