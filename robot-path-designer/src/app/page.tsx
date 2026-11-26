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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const obstacle = new Obstacle(100, 100, {kind: "rectangle", width: 80, height: 60}, "gray");
    obstacle.draw(ctx);
  })




  return (
    <canvas
      ref={canvasRef}
      width={800}
      height={500}
      style={{
        border: "1px solid black",
        backgroundColor: "white",
      }}
    />
  );
}