"use client";

import Image from "next/image";
import styles from "./page.module.css";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";

type ObstacleShape =
  | {kind: "rectangle"; width: number; height: number}
  | { kind: "circle"; radius: number}

class Obstacle {
  static nextId = 0;
  id: number;
  x: number;
  y: number;
  shape: ObstacleShape;
  color: string;

  constructor(x: number, y: number, shape: ObstacleShape, color: string) {
    this.id = Obstacle.nextId++;
    this.x = x;
    this.y = y;
    this.shape = shape;
    this.color = color;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.fillStyle = this.color;

    if (this.shape.kind === "rectangle") {
      const {width, height} = this.shape;
      ctx.fillRect(this.x - width / 2, this.y - height / 2, width, height);
    } else {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.shape.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);

  // clear canvas and draw every obstacle
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    for (const obstacle of obstacles) {
      obstacle.draw(ctx);
    }
  }, [obstacles])

  function handlePointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0) {
      return;
    }

    const canvas = event.currentTarget;
    const bounds = canvas.getBoundingClientRect();

    // Convert the position of the pointer to convas coordinates
    const x = (event.clientX - bounds.left) * (canvas.width / bounds.width);
    const y = (event.clientY - bounds.top) * (canvas.height / bounds.height);

    const obstacle = new Obstacle(x, y, {kind:"rectangle", width: 80, height: 60}, "blue");

    setObstacles((previous) => [...previous, obstacle]);
  }


  return (
    <canvas
      ref={canvasRef}
      width={800}
      height={500}
      onPointerDown={handlePointerDown}
      style={{
        border: "1px solid black",
        backgroundColor: "white",
        cursor: "crosshair",
        touchAction: "none"
      }}
    />
  );
}