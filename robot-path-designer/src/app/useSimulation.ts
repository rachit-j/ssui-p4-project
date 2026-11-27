"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { routePoints } from "./scene";
import type { Point, Scene } from "./scene";
import type { Obstacle } from "./editor";
import { firstPathCollision } from "./collision";

type Segment = {
  start: Point;
  end: Point;
  length: number;
  offset: number;
};

type Route = {
  segments: Segment[];
  length: number;
};

type Playback = {
  scene: Scene;
  distance: number;
  running: boolean;
  collision: Obstacle | null;
};

// convert points into distances
export function buildRoute(points: Point[]): Route {
  const segments: Segment[] = [];
  let length = 0;

  for (let i = 1; i < points.length; i++) {
    const start = points[i - 1];
    const end = points[i];

    const size = Math.hypot(
      end.x - start.x,
      end.y - start.y
    );

    // ignore duplicates
    if (size === 0) continue;

    segments.push({
      start,
      end,
      length: size,
      offset: length,
    });

    length += size;
  }

  return { segments, length };
}

// find position along route distance
export function sampleRoute(route: Route, distance: number) {
  if (!route.segments.length) return null;

  const bounded = Math.max(
    0,
    Math.min(route.length, distance)
  );

  const segment =
    route.segments.find(
      (item) => bounded <= item.offset + item.length
    ) ?? route.segments[route.segments.length - 1];

  const t = (bounded - segment.offset) / segment.length;

  return {
    x: segment.start.x +
      (segment.end.x - segment.start.x) * t,

    y: segment.start.y +
      (segment.end.y - segment.start.y) * t,

    heading: Math.atan2(
      segment.end.y - segment.start.y,
      segment.end.x - segment.start.x
    ),
  };
}

export function useSimulation(scene: Scene, speed = 120) {
  const route = useMemo(
    () => buildRoute(
      routePoints(scene.robot, scene.goal, scene.path)
    ),
    [scene]
  );

  const firstHit = useMemo(() =>
        firstPathCollision(
        routePoints(scene.robot, scene.goal, scene.path),
        scene.robot.radius,
        scene.items
        ), [scene]
    );

  const [playback, setPlayback] = useState<Playback>({
    scene,
    distance: 0,
    running: false,
    collision: null,
  });

  const distanceRef = useRef(0);
  const frameRef = useRef<number | null>(null);

  const distance =
    playback.scene === scene ? playback.distance : 0;

  const isRunning =
    playback.scene === scene && playback.running;

  const canRun =
    route.length > 0 &&
    Number.isFinite(speed) &&
    speed > 0;

  const collisionObstacle = playback.scene === scene ? playback.collision : null;

    const finished = canRun && !collisionObstacle && distance >= route.length;

  function cancelFrame() {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
    }

    frameRef.current = null;
  }

  function resetSimulation() {
    cancelFrame();
    distanceRef.current = 0;

    setPlayback({
        scene,
        distance: 0,
        running: false,
        collision: null,
    });
    }

    function toggleSimulation() {
    if (!canRun) return;

    cancelFrame();

    const nextDistance =
        finished || collisionObstacle ? 0 : distance;

    distanceRef.current = nextDistance;

    setPlayback({
        scene,
        distance: nextDistance,
        running: !isRunning,
        collision: null,
    });
    }

  useEffect(() => {
    if (!isRunning || !canRun) return;

    let previousTime: number | null = null;
    let cancelled = false;

    function tick(time: number) {
        if (cancelled) return;

        const dt =
        previousTime === null
            ? 0
            : Math.min((time - previousTime) / 1000, 0.1);

        previousTime = time;

        // Stop at the first collision or the end of the route.
        distanceRef.current = Math.min(
        firstHit?.distance ?? route.length,
        distanceRef.current + speed * dt
        );

        const hit =
        firstHit !== null &&
        distanceRef.current >= firstHit.distance;

        const done = hit || distanceRef.current >= route.length;

        setPlayback({
        scene,
        distance: distanceRef.current,
        running: !done,
        collision: hit ? firstHit.obstacle : null,
        });

        // Schedule another frame only while moving.
        frameRef.current = done
        ? null
        : requestAnimationFrame(tick);
    } // Close tick here.

    // Start the animation.
    frameRef.current = requestAnimationFrame(tick);

    return () => {
        cancelled = true;

        if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        }

        frameRef.current = null;
    };
    }, [isRunning, canRun, route, scene, speed, firstHit]);

  const simulationRobot = useMemo(() => {
    const pose = sampleRoute(route, distance);

    return pose && (isRunning || distance > 0)
      ? scene.robot.with(pose)
      : scene.robot;
  }, [route, distance, isRunning, scene.robot]);

  return {
    simulationRobot,
    isRunning,
    canRun,
    finished,
    collisionObstacle,
    progress: route.length ? distance / route.length : 0,
    toggleSimulation,
    resetSimulation,
    };
}