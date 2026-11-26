"use client";

import Image from "next/image";
import styles from "./page.module.css";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";

type Obstacle = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export default function Home() {
  return (
    <canvas
      width={800}
      height={500}
      style={{
        border: "1px solid black",
        backgroundColor: "white",
      }}
    />
  );
}