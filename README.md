# Robot Path Designer

Rachit Jaiswal | SSUI

This NextJs app is a robot path designer for building an obstacle course, drawing a route, and simulating a robot moving from its starting position to a goal. The simulation stops when the robot reaches its goal or when it touches an obstacle.

## Setup and Running

This project uses Next.js, React, Typescript, and the browser's HTML canvas API. Path drawing, object manipulation, scene history, animation, and collision detection are implemented in the project without a drawing or physics library.

From the repository root, navigate to the project folder `robot-path-designer` and then run:

```sh
npm install
npm run dev
```

Open the url printed after running, normaly `http://localhost:3000`.

Dependencies and package versions are in `package.json`.

```json
  "dependencies": {
    "create-next-app": "^16.4.6",
    "next": "16.4.6",
    "react": "19.3.0",
    "react-dom": "19.3.0"
  }
```

The full list of dependences includes Typescript since the code is written in typescript.

|     Package     |           Version          |
|:---------------:|:--------------------------:|
| Next.js         | 16.4.6                     |
| React           | 19.3.0                     |
| React DOM       | 19.3.0                     |
| create-next-app | ^16.4.6 (locked to 16.4.6) |
| TypeScript      | ^5 (locked to 5.9.3)       |


Since `package-lock.json` is included, you can use `npm install` (preferred) or `npm ci` to install those versions.

Use a modern desktop browser with JavaScript enabled. The application does not require API keys, a database, or a separate backend.

## Using the Editor

1. Choose Rectangle or Circle, adjust its dimensions and color in the properties panel, and click the canvas to create those obstacles.
2. Choose Select to select or drag an obstacle. Use the properties panel to change its name, position, dimensions, color, or to duplicate/delete it.
3. Choose Place robot and click to set the starting position. Choose Place goal and click to set the destination or goal of the robot. Each placement returns to Select.
4. Choose Draw path and drag on the canvas. The route connects the robot to the drawn stroke and then to the goal. Drawing another stroke replaces the previous route.
5. Choose Run simulation. The robot follows the route, turns to face its direction of travel, and stops at the goal or the first obstacle contact.

The goal must be placed before Draw path becomes available. A goal and a drawn route are needed to run the simulation.

Grid toggles the visual grid. Snap rounds obstacle and marker placement and obstacle dragging to grid positions; it does not snap the freehand path. Clear path removes the route.

Note: Numeric properties are assigned when the input loses focus or Enter is pressed. Escape key cancels a numeric edit. Object sizes and positions are restricted to the scene bounds.

## Keyboard Controls

| Key                  | Action                                                           |
|----------------------|------------------------------------------------------------------|
| V                    | Select tool                                                      |
| R                    | Rectangle tool                                                   |
| C                    | Circle tool                                                      |
| P                    | Place robot                                                      |
| G                    | Place goal                                                       |
| L                    | Draw path, after placing a goal                                  |
| Delete/Backspace     | Delete the selected obstacle                                     |
| Ctrl/Cmd + D         | Duplicate the selected obstacle                                  |
| Ctrl/Cmd + Z         | Undo                                                             |
| Ctrl/Cmd + Shift + Z | Redo                                                             |
| Ctrl + Y             | Redo                                                             |
| Escape               | Cancel the current gesture, reset playback, and return to Select |

## Undo/Redo

Undo and redo are able to store the complete scene, including goal placements, paths, obstacles, and starting position. Up to 100 previous states of the scene can be retained. An entire obstacle drag or path-drawing gesture is saved as one edit. Undoing and then making a new edit clears the redo history. Playback is not part of undo/redo, as it does not change the scene.

## Implementation

The scene uses a fixed coordinate grid of 1000 x 640. The canvas scales to the available space, and the coordinates are translated from system to the canvas when drawing.

Obstacles, the robot, and the goal are represented by classes. Obstacles are producers, meaning updates produce new objects, which allows the history reducer to retain previous scene snapshots. Hit testing checks obstacles from front to back so the topmost overlapping obstacle is selected. Pointer capture keeps drag gestures active when the pointer leaves the canvas, and dragging preserves the original grab offset.

The path is a polyline through sampled pointer positions when drawn, with endpoints attached to the robot and goal. The simulation uses `requestAnimationFrame` and elapsed time to advance by distance along this route, rather than advancing by one sample per frame. Playback currently uses a fixed speed of 120 scene units per second.

Collision detection treats the whole robot as the whole circle and has it check against circular and rectangular objects. It computes the earliest contact along each route segment, including the rounded corners produced by expanding a rectangle by the robot's radius. Checking complete segments prevents the robot from skipping a thin obstacle between animation frames. Touching an obstacle counts as a collision, and starting inside or touching an obstacle stops playback immediately. The status message in the bottom right corner shows which obstacle was collided with.

## Files (for Grading)

| File                     | Description                                                                                       |
|--------------------------|---------------------------------------------------------------------------------------------------|
| src/app/page.tsx         | Main Page, HTML, editor controls, canvas rendering, pointer and keyboard interactions, properties |
| src/app/editor.ts        | Obstacle model, drawing, hit testing, bounds, and grid snapping                                   |
| src/app/robot.ts         | Robot model and rendering                                                                         |
| src/app/goal.ts          | Goal model and rendering                                                                          |
| src/app/scene.ts         | Scene data, undo/redo reducer, route construction, and path rendering                             |
| src/app/useSimulation.ts | Route sampling, animation, playback state, and progress                                           |
| src/app/collision.ts     | Continuous collision calculations and earliest route contact                                      |
| src/app/page.module.css  | CSS Module for the editor layout, toolbar, canvas area, and properties panel                      |
