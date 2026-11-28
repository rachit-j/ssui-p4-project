"use client";

import styles from "./page.module.css";

import { useEffect, useReducer, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

import {
  Obstacle, 
  WORLD,
  clamp,
  hitTest,
  place,
} from "./editor";

import { Robot } from "./robot";
import { Goal } from "./goal";

import type { ObstacleShape } from "./editor";

import {
  createSceneHistory,
  sceneReducer,
  drawPath
} from "./scene";

import type { Point, Scene } from "./scene";
import { useSimulation } from "./useSimulation";

type Tool = "select" | "rectangle" | "circle" | "robot" | "goal" | "path";

type Drag = {
  pointerId: number;
  original: Obstacle;
  offsetX: number;
  offsetY: number;
  current: Obstacle;
};

type PathDrag = {
  pointerId: number;
  points: Point[];
};

const COLORS = ["#a3e635", "#38bdf8", "#c4b5fd", "#fb7185", "#e2e8f0"]

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<Drag | null>(null);

  const [history, dispatch] = useReducer(sceneReducer, undefined, createSceneHistory);
  const pathDragRef = useRef<PathDrag | null>(null);
  const [draftPath, setDraftPath] = useState<Point[] | null>(null);

  const [tool, setTool] = useState<Tool>("select");
  const [selectedId, setSelectedId] = useState<Obstacle["id"] | null>(null);
  const [hoveredId, setHoveredId] = useState<Obstacle["id"] | null>(null);
  const [preview, setPreview] = useState<Obstacle | null>(null);

  const [color, setColor] = useState(COLORS[0]);
  const [width, setWidth] = useState(100);
  const [height, setHeight] = useState(70);
  const [radius, setRadius] = useState(40);

  const [showGrid, setShowGrid] = useState(true);
  const [snap, setSnap] = useState(false);

  const scene = history.present;
  const {items, robot, goal, path} = scene;
  const {
    simulationRobot,
    isRunning,
    canRun,
    finished,
    collisionObstacle,
    progress,
    toggleSimulation,
    resetSimulation,
  } = useSimulation(scene);

  const displayed = preview
    ? items.map((item) => (item.id === preview.id ? preview : item))
    : items;

  const selected = displayed.find((item) => item.id === selectedId);

  // Render the canvas using fixed scene coordinates.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");

    if (!canvas || !ctx) return;

    const dpr = window.devicePixelRatio || 1;

    canvas.width = Math.round(WORLD.width * dpr);
    canvas.height = Math.round(WORLD.height * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    if (showGrid) {
      ctx.fillStyle = "#d6dae0";

      for (let x = WORLD.grid; x < WORLD.width; x += WORLD.grid) {
        for (let y = WORLD.grid; y < WORLD.height; y += WORLD.grid) {
          ctx.beginPath();
          ctx.arc(x, y, 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    drawPath(ctx, robot, goal, draftPath ?? path);

    for (const item of items) {
      const rendered = preview?.id === item.id ? preview : item;
      rendered.draw(ctx);
    }

    // Draw a simple blue outline around the selected object.
    const original = items.find((item) => item.id === selectedId);
    const active =
      original && preview?.id === original.id ? preview : original;

    if (active) {
      ctx.strokeStyle = "#2563eb";
      ctx.lineWidth = 1.5;

      ctx.strokeRect(
        active.x - active.width / 2 - 3,
        active.y - active.height / 2 - 3,
        active.width + 6,
        active.height + 6
      );
    }

    goal?.draw(ctx);
    simulationRobot.draw(ctx);
  }, [items, preview, selectedId, showGrid, robot, goal, path, draftPath, simulationRobot]);

  function commitScene(changes: Partial<Scene>) {
    resetSimulation();
    dispatch({
      type: "commit",
      scene: { ...scene, ...changes },
    });
  }

  // existing operations keep using commit
  function commit(next: Obstacle[]) {
    commitScene({ items: next });
  }

  function clearPath() {
    cancelDrag();

    if (path.length) {
      commitScene({ path: [] });
    }
  }

  function cancelDrag() {
    const pointerId =
      dragRef.current?.pointerId ??
      pathDragRef.current?.pointerId;

    dragRef.current = null;
    pathDragRef.current = null;

    setPreview(null);
    setDraftPath(null);

    const canvas = canvasRef.current;

    if (
      pointerId !== undefined &&
      canvas?.hasPointerCapture(pointerId)
    ) {
      canvas.releasePointerCapture(pointerId);
    }
  }

  function chooseTool(next: Tool) {
    if (next === "path" && !goal) return;

    resetSimulation();
    cancelDrag();
    setTool(next);
    setHoveredId(null);
  }

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();

    return {
      x: clamp(
        ((event.clientX - bounds.left) * WORLD.width) / bounds.width,
        0,
        WORLD.width
      ),
      y: clamp(
        ((event.clientY - bounds.top) * WORLD.height) / bounds.height,
        0,
        WORLD.height
      ),
    };
  }

  function pointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (
      event.button !== 0 ||
      dragRef.current ||
      pathDragRef.current
    ) {
      return;
    }

    resetSimulation();

    event.preventDefault();
    event.currentTarget.focus({preventScroll: true});

    const { x, y } = point(event);

    const snapped = (value: number) =>
      snap ? Math.round(value / WORLD.grid) * WORLD.grid : value;

    // Place the robot or goal.
    if (tool === "robot" || tool === "goal") {
      const radius = tool === "robot" ? robot.radius : 14;

      const position = {
        x: clamp(snapped(x), radius, WORLD.width - radius),
        y: clamp(snapped(y), radius, WORLD.height - radius),
      };

      if (tool === "robot") {
        commitScene({ robot: robot.with(position) });
      } else {
        commitScene({
          goal: new Goal(position.x, position.y),
        });
      }

      setSelectedId(null);
      chooseTool("select");
      return;
    }

    // draw replacement path
    if (tool === "path") {
      if (!goal) return;

      const points = [{ x, y }];

      pathDragRef.current = {
        pointerId: event.pointerId,
        points,
      };

      setDraftPath(points);
      setSelectedId(null);

      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }

    // Create an obstacle.
    if (tool === "rectangle" || tool === "circle") {
      const shape: ObstacleShape =
        tool === "rectangle"
          ? { kind: "rectangle", width, height }
          : { kind: "circle", radius };

      const obstacle = place(
        new Obstacle(x, y, shape, color),
        x,
        y,
        snap
      );

      commit([...items, obstacle]);
      setSelectedId(obstacle.id);
      return;
    }

    // Select and drag an obstacle.
    const hit = hitTest(items, x, y);

    setSelectedId(hit?.id ?? null);

    if (!hit) return;

    dragRef.current = {
      pointerId: event.pointerId,
      original: hit,
      current: hit,
      offsetX: x - hit.x,
      offsetY: y - hit.y,
    };

    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function dragPosition(
    event: PointerEvent<HTMLCanvasElement>,
    drag: Drag
  ) {
    const { x, y } = point(event);

    return place(
      drag.original,
      x - drag.offsetX,
      y - drag.offsetY,
      snap
    );
  }

  function pointerMove(event: PointerEvent<HTMLCanvasElement>) {
    const drawing = pathDragRef.current;

    if (drawing) {
      if (drawing.pointerId !== event.pointerId) return;

      const next = point(event);
      const last = drawing.points[drawing.points.length - 1];

      // avoid nearly identical points
      if (Math.hypot(next.x - last.x, next.y - last.y) >= 4) {
        drawing.points = [...drawing.points, next];
        setDraftPath(drawing.points);
      }

      return;
    }

    const drag = dragRef.current;

    if (drag && drag.pointerId === event.pointerId) {
      drag.current = dragPosition(event, drag);
      setPreview(drag.current);
    } else if (!drag && tool === "select") {
      const { x, y } = point(event);
      setHoveredId(hitTest(items, x, y)?.id ?? null);
    }
  }

  function pointerUp(event: PointerEvent<HTMLCanvasElement>) {
    const drawing = pathDragRef.current;

    if (drawing) {
      if (drawing.pointerId !== event.pointerId) return;

      const next = point(event);
      const last = drawing.points[drawing.points.length - 1];

      const points =
        Math.hypot(next.x - last.x, next.y - last.y) > 0.5
          ? [...drawing.points, next]
          : drawing.points;

      pathDragRef.current = null;
      setDraftPath(null);

      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }

      // undo the whole gesture
      if (points.length > 1) {
        commitScene({ path: points });
      }

      return;
    }

    const drag = dragRef.current;

    if (!drag || drag.pointerId !== event.pointerId) return;

    const moved = dragPosition(event, drag);

    dragRef.current = null;
    setPreview(null);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    // Save the entire drag as one undo step.
    if (moved.x !== drag.original.x || moved.y !== drag.original.y) {
      commit(
        items.map((item) => (item.id === moved.id ? moved : item))
      );
    }
  }

  function updateSelected(
    changes: Parameters<Obstacle["with"]>[0]
  ) {
    if (!selected) return;

    const changed = selected.with(changes);
    const bounded = place(changed, changed.x, changed.y, false);

    commit(
      items.map((item) =>
        item.id === selected.id ? bounded : item
      )
    );
  }

  function deleteSelected() {
    if (!selected) return;

    cancelDrag();
    commit(items.filter((item) => item.id !== selected.id));
    setSelectedId(null);
  }

  function duplicateSelected() {
    if (!selected) return;

    const clone = new Obstacle(
      selected.x + 20,
      selected.y + 20,
      selected.shape,
      selected.color,
      selected.name + " copy"
    );

    const bounded = place(clone, clone.x, clone.y, snap);

    commit([...items, bounded]);
    setSelectedId(bounded.id);
  }

  function undo() {
    resetSimulation();
    cancelDrag();
    dispatch({ type: "undo" });
  }

  function redo() {
    resetSimulation();
    cancelDrag();
    dispatch({ type: "redo" });
  }

  function keyboard(event: KeyboardEvent<HTMLElement>) {
    const target = event.target as HTMLElement;

    if (
      target.closest(
        "input, textarea, select, [contenteditable='true']"
      )
    ) {
      return;
    }

    const modifier = event.metaKey || event.ctrlKey;
    const key = event.key.toLowerCase();

    if (modifier && key === "z") {
      event.preventDefault();

      if (event.shiftKey) redo();
      else undo();

      return;
    }

    if (modifier && key === "y") {
      event.preventDefault();
      redo();
      return;
    }

    if (modifier && key === "d") {
      event.preventDefault();
      duplicateSelected();
      return;
    }

    if (modifier || event.altKey) return;

    if (key === "escape") {
      resetSimulation();
      cancelDrag();
      setTool("select");
      setSelectedId(null);
    }

    if (key === "v") chooseTool("select");
    if (key === "r") chooseTool("rectangle");
    if (key === "c") chooseTool("circle");
    if (key === "p") chooseTool("robot");
    if (key === "g") chooseTool("goal");
    if (key === "l") chooseTool("path");

    if (key === "delete" || key === "backspace") {
      event.preventDefault();
      deleteSelected();
    }
  }

  function loadExample() {
    commit([
      new Obstacle(
        270, 240,
        { kind: "rectangle", width: 140, height: 80 },
        COLORS[0],
        "Start barrier"
      ),
      new Obstacle(
        580, 200,
        { kind: "circle", radius: 55 },
        COLORS[1],
        "Roundabout"
      ),
      new Obstacle(
        460, 430,
        { kind: "rectangle", width: 90, height: 160 },
        COLORS[2],
        "Center wall"
      ),
      new Obstacle(
        760, 400,
        { kind: "circle", radius: 70 },
        COLORS[3],
        "Outer island"
      ),
    ]);

    setSelectedId(null);
    chooseTool("select");
  }

  function runSimulation() {
    cancelDrag();
    setSelectedId(null);

    // Don't use chooseTool here: it resets playback.
    setTool("select");

    toggleSimulation();
  }

  const shapeSize = selected?.shape;

  return (
    <main className={styles.app} onKeyDown={keyboard}>
      <header className={styles.header}>
        <h1>Robot path designer</h1>

        <button
          className={styles.secondaryButton}
          onClick={loadExample}
        >
          Load example
        </button>
      </header>

      <nav className={styles.toolbar} aria-label="Editor tools">
        <div className={styles.toolGroup}>
          {([
            ["select", "Select", "V"],
            ["rectangle", "Rectangle", "R"],
            ["circle", "Circle", "C"],
            ["robot", "Place robot", "P"],
            ["goal", "Place goal", "G"],
            ["path", "Draw path", "L"],
          ] as const).map(([value, label, shortcut]) => (
            <button
              key={value}
              className={`${styles.toolButton} ${
                tool === value ? styles.active : ""
              }`}
              aria-pressed={tool === value}
              title={`${label} (${shortcut})`}
              onClick={() => chooseTool(value)}
              disabled={value === "path" && !goal}
            >
              {label}
              <kbd>{shortcut}</kbd>
            </button>
          ))}
          <button
            className={styles.secondaryButton}
            disabled={!canRun}
            onClick={runSimulation}
          >
            {isRunning
              ? "Pause"
              : collisionObstacle
                ? "Run again"
                : progress > 0 && !finished
                  ? "Resume"
                  : "Run simulation"}
          </button>

          <button
            className={styles.smallButton}
            disabled={!isRunning && progress === 0 && !collisionObstacle}
            onClick={resetSimulation}
          >
            Reset
          </button>
        </div>

        <div className={styles.divider} />

        <button
          className={styles.smallButton}
          onClick={undo}
          disabled={!history.past.length}
          title="Undo (Ctrl/Cmd+Z)"
        >
          Undo
        </button>

        <button
          className={styles.smallButton}
          onClick={redo}
          disabled={!history.future.length}
          title="Redo (Ctrl/Cmd+Shift+Z)"
        >
          Redo
        </button>

        <button
          className={styles.smallButton}
          disabled={!path.length && !draftPath}
          onClick={clearPath}
        >
          Clear path
        </button>

        <div className={styles.toolbarSpacer} />

        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={showGrid}
            onChange={(event) => setShowGrid(event.target.checked)}
          />
          Grid
        </label>

        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={snap}
            onChange={(event) => setSnap(event.target.checked)}
          />
          Snap
        </label>
      </nav>

      <div className={styles.workspace}>
      <section className={styles.stage} aria-label="Obstacle course">
        <div className={styles.canvasArea}>
          <div
            className={styles.canvasFrame}
            style={{
              width: `min(100cqw, ${(100 * WORLD.width) / WORLD.height}cqh)`,
              aspectRatio: `${WORLD.width} / ${WORLD.height}`,
            }}
          >
            <canvas
              ref={canvasRef}
              width={WORLD.width}
              height={WORLD.height}
              tabIndex={0}
              aria-label="Obstacle canvas. Choose Rectangle or Circle and click to create; choose Select to drag."
              className={styles.canvas}
              style={{
                cursor:
                  tool !== "select"
                    ? "crosshair"
                    : preview
                      ? "grabbing"
                      : hoveredId
                        ? "grab"
                        : "default",
              }}
              onPointerDown={pointerDown}
              onPointerMove={pointerMove}
              onPointerUp={pointerUp}
              onPointerCancel={cancelDrag}
              onLostPointerCapture={cancelDrag}
              onPointerLeave={() => {
                if (!dragRef.current) setHoveredId(null);
              }}
            />
          </div>
        </div>

          <div className={styles.stageFooter}>

            <span aria-label="Simulation progress">
              {Math.round(progress * 100)}%
            </span>

            <span
              role="status"
              style={{ color: collisionObstacle ? "#b42318" : undefined }}
            >
              {collisionObstacle
                ? `Collision with ${collisionObstacle.name}`
                : isRunning
                  ? "Running"
                  : finished
                    ? "Finished"
                    : "Ready"}
            </span>
          </div>
        </section>

        <aside
          className={styles.inspector}
          aria-label="Object properties"
        >
          <div className={styles.panelTitle}>
            {tool === "select" ? "Properties" : `New ${tool}`}
          </div>

          {tool === "robot" || tool === "goal" || tool === "path" ? (
            <div className={styles.panelHint}>
              <p>
                Robot: {Math.round(robot.x)}, {Math.round(robot.y)}
              </p>

              <p>
                Goal:{" "}
                {goal
                  ? `${Math.round(goal.x)}, ${Math.round(goal.y)}`
                  : "Not placed"}
              </p>

              <p>Path: {(draftPath ?? path).length} points</p>

              {tool === "path" && (
                <p>
                  Drawing a new path replaces the previous one.
                  Its endpoints follow the robot and goal.
                </p>
              )}
            </div>
          ) : tool === "select" && !selected ? (
            <div className={styles.emptyInspector}>
              <p>Select an object to edit it.</p>
            </div>
          ) : (
            <>
              <p className={styles.panelHint}>
                {tool === "select"
                  ? "Editing selected obstacle"
                  : "Settings for new obstacles"}
              </p>

              {tool === "select" && selected && (
                <label className={styles.field}>
                  NAME
                  <input
                    type="text"
                    value={selected.name}
                    onChange={(event) =>
                      updateSelected({ name: event.target.value })
                    }
                  />
                </label>
              )}

              {tool === "select" && selected && (
                <div className={styles.fieldGrid}>
                  <NumberField
                    label="X POSITION"
                    value={selected.x}
                    min={selected.width / 2}
                    max={WORLD.width - selected.width / 2}
                    onChange={(x) => updateSelected({ x })}
                  />

                  <NumberField
                    label="Y POSITION"
                    value={selected.y}
                    min={selected.height / 2}
                    max={WORLD.height - selected.height / 2}
                    onChange={(y) => updateSelected({ y })}
                  />
                </div>
              )}

              <div className={styles.sectionLabel}>DIMENSIONS</div>

              {(tool === "rectangle" ||
                (tool === "select" &&
                  shapeSize?.kind === "rectangle")) && (
                <div className={styles.fieldGrid}>
                  <NumberField
                    label="WIDTH"
                    value={
                      tool === "select" &&
                      shapeSize?.kind === "rectangle"
                        ? shapeSize.width
                        : width
                    }
                    min={10}
                    max={WORLD.width}
                    onChange={(value) => {
                      if (
                        tool === "select" &&
                        shapeSize?.kind === "rectangle"
                      ) {
                        updateSelected({
                          shape: { ...shapeSize, width: value },
                        });
                      } else {
                        setWidth(value);
                      }
                    }}
                  />

                  <NumberField
                    label="HEIGHT"
                    value={
                      tool === "select" &&
                      shapeSize?.kind === "rectangle"
                        ? shapeSize.height
                        : height
                    }
                    min={10}
                    max={WORLD.height}
                    onChange={(value) => {
                      if (
                        tool === "select" &&
                        shapeSize?.kind === "rectangle"
                      ) {
                        updateSelected({
                          shape: { ...shapeSize, height: value },
                        });
                      } else {
                        setHeight(value);
                      }
                    }}
                  />
                </div>
              )}

              {(tool === "circle" ||
                (tool === "select" &&
                  shapeSize?.kind === "circle")) && (
                <NumberField
                  label="RADIUS"
                  value={
                    tool === "select" &&
                    shapeSize?.kind === "circle"
                      ? shapeSize.radius
                      : radius
                  }
                  min={5}
                  max={WORLD.height / 2}
                  onChange={(value) => {
                    if (tool === "select") {
                      updateSelected({
                        shape: { kind: "circle", radius: value },
                      });
                    } else {
                      setRadius(value);
                    }
                  }}
                />
              )}

              <div className={styles.sectionLabel}>APPEARANCE</div>

              <div className={styles.swatches}>
                {COLORS.map((value) => (
                  <button
                    key={value}
                    aria-label={`Use color ${value}`}
                    aria-pressed={
                      (tool === "select" ? selected?.color : color) ===
                      value
                    }
                    className={styles.swatch}
                    style={{ backgroundColor: value }}
                    onClick={() => {
                      if (tool === "select") {
                        updateSelected({ color: value });
                      } else {
                        setColor(value);
                      }
                    }}
                  />
                ))}
              </div>

              <label className={styles.colorField}>
                <input
                  type="color"
                  aria-label="Custom color"
                  value={
                    tool === "select"
                      ? selected?.color ?? color
                      : color
                  }
                  onChange={(event) => {
                    if (tool === "select") {
                      updateSelected({ color: event.target.value });
                    } else {
                      setColor(event.target.value);
                    }
                  }}
                />

                <span>
                  {tool === "select" ? selected?.color : color}
                </span>

                <small>HEX</small>
              </label>

              {tool === "select" && selected && (
                <div className={styles.objectActions}>
                  <button
                    className={styles.secondaryButton}
                    onClick={duplicateSelected}
                  >
                    Duplicate
                  </button>

                  <button
                    className={styles.dangerButton}
                    onClick={deleteSelected}
                  >
                    Delete
                  </button>
                </div>
              )}
            </>
          )}
        </aside>
      </div>
    </main>
  );
}

// Keep a draft while typing and commit on blur or Enter.
function NumberField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const [editing, setEditing] = useState(false);
  const cancelled = useRef(false);

  return (
    <label className={styles.field}>
      {label}

      <input
        type="number"
        min={min}
        max={max}
        step="any"
        value={editing ? draft : Math.round(value * 10) / 10}
        onFocus={() => {
          cancelled.current = false;
          setDraft(String(value));
          setEditing(true);
        }}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          const parsed = Number(draft);

          if (
            !cancelled.current &&
            draft.trim() &&
            Number.isFinite(parsed)
          ) {
            const next = clamp(parsed, min, max);
            if (next !== value) onChange(next);
          }

          setEditing(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.currentTarget.blur();
          }

          if (event.key === "Escape") {
            cancelled.current = true;
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}