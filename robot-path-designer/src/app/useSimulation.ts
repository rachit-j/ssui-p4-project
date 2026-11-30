"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { routePoints } from "./scene";
import type { Point, Scene } from "./scene";
import type { Obstacle } from "./editor";
import { firstPathCollision } from "./collision";

// File for running a simulation

// Type for sgements between points
type Segment = {
  start: Point;
  end: Point;
  length: number;
  offset: number;
};

// A route is a collection of segments
type Route = {
  segments: Segment[];
  length: number;
};

// Playback is a run for a a scene, track progress and if collisions happen
type Playback = {
  scene: Scene;
  distance: number;
  running: boolean;
  collision: Obstacle | null;
};

// Convert route points into segments which are then merged into a route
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

    // ignore duplicates (consecutively)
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

// Find the position and heading of a robot using the distance
export function sampleRoute(route: Route, distance: number) {
  if (!route.segments.length) return null;

  // Bound the distance we are searching for
  const bounded = Math.max(
    0,
    Math.min(route.length, distance)
  );

  // Find the segment we are searching for
  const segment =
    route.segments.find(
      (item) => bounded <= item.offset + item.length
    ) ?? route.segments[route.segments.length - 1];

  // Find the fraction of the segment we are looking for
  const t = (bounded - segment.offset) / segment.length;

  // Find and return the direction (radian using atan2(delta y, delta x)) and the coordinates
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

// Manage playback seperately from the saved scene
// Speed is fixed at 120 world coordinates / sec
export function useSimulation(scene: Scene, speed = 120) {
  const route = useMemo(
    () => buildRoute(
      routePoints(scene.robot, scene.goal, scene.path)
    ),
    [scene]
  );

  // Calculate the first collision along the full route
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

  // Keep latest distance and pending animation frame between renders
  const distanceRef = useRef(0);
  const frameRef = useRef<number | null>(null);

  // Ignore playback from older scenes after an edit or after history change
  const distance = playback.scene === scene ? playback.distance : 0;

  const isRunning = playback.scene === scene && playback.running;

  // Playback requires nonempty route and valid positive finite speed
  const canRun =
    route.length > 0 &&
    Number.isFinite(speed) &&
    speed > 0;

  const collisionObstacle = playback.scene === scene ? playback.collision : null;

  // We reach the end only if we can run and we dont hit a collision obstacle and we go all the way
    const finished = canRun && !collisionObstacle && distance >= route.length;

    // Cancel the next frame
  function cancelFrame() {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
    }

    frameRef.current = null;
  }

  // Reset the simulation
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

    // Pause/resume playback. If valid state (not collision or end), can continue, otherwise restart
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

        // Convert elapsed time to seconds and cap large gaps at 0.1 seconds, use 0 for the first time
        const dt =
        previousTime === null
            ? 0
            : Math.min((time - previousTime) / 1000, 0.1);

        previousTime = time;

        // Stop at the first collision or the end of the route
        distanceRef.current = Math.min(
          firstHit?.distance ?? route.length,
          distanceRef.current + speed * dt
        );

        const hit =
        firstHit !== null &&
        distanceRef.current >= firstHit.distance;

        const done = hit || distanceRef.current >= route.length;

        // Update the displayed progress and stop if collisions occur
        setPlayback({
          scene,
          distance: distanceRef.current,
          running: !done,
          collision: hit ? firstHit.obstacle : null,
        });

        // Schedule another frame only while moving
        frameRef.current = done
        ? null
        : requestAnimationFrame(tick);
    } // Close tick here

    // Start the animation
    frameRef.current = requestAnimationFrame(tick);

    // Stop the animation
    return () => {
        cancelled = true;

        if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        }

        frameRef.current = null;
    };
    }, [isRunning, canRun, route, scene, speed, firstHit]);

  // Create robot without changing its saved starting position
  const simulationRobot = useMemo(() => {
    const pose = sampleRoute(route, distance);

    return pose && (isRunning || distance > 0)
      ? scene.robot.with(pose)
      : scene.robot;
  }, [route, distance, isRunning, scene.robot]);

  // Return everything (robot, status, controls) to caller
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