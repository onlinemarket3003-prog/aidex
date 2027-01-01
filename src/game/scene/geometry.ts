import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Geometriyani bitta rangga bo‘yaydi, shunda hammasini bitta chizishga birlashtirish mumkin. */
export function paint(geometry: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const count = geometry.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([c.r, c.g, c.b], i * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

export function box(
  size: [number, number, number],
  position: [number, number, number],
  color = "#ffffff",
) {
  return paint(new THREE.BoxGeometry(...size).translate(...position), color);
}

function apple() {
  const profile = [
    [0, 0.015],
    [0.05, 0],
    [0.095, 0.035],
    [0.108, 0.095],
    [0.09, 0.155],
    [0.045, 0.18],
    [0, 0.16],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return merge([
    paint(new THREE.LatheGeometry(profile, 18), "#c12c22"),
    paint(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6).translate(0, 0.19, 0), "#5b3a1e"),
    paint(
      new THREE.SphereGeometry(0.03, 8, 6).scale(1.3, 0.25, 0.7).translate(0.04, 0.2, 0),
      "#4f8a3a",
    ),
  ]);
}

function bananas() {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const spread = (i - 1.5) * 0.065;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.17, 0.14, spread * 0.3),
      new THREE.Vector3(0, -0.04, spread * 1.3),
      new THREE.Vector3(0.18, 0.1, spread),
    );
    parts.push(paint(new THREE.TubeGeometry(curve, 14, 0.033, 8), i % 2 ? "#efc02c" : "#f6cc3d"));
    parts.push(
      paint(new THREE.SphereGeometry(0.022, 8, 6).translate(0.18, 0.1, spread), "#7a6a22"),
    );
  }
  parts.push(paint(new THREE.SphereGeometry(0.038, 8, 6).translate(-0.17, 0.14, 0), "#8a7a2a"));
  return merge(parts);
}

function grapes() {
  const parts: THREE.BufferGeometry[] = [];
  const shades = ["#5d2a6e", "#6f3580", "#4d2160"];
  [
    { y: 0.045, r: 0.085, n: 9 },
    { y: 0.1, r: 0.065, n: 7 },
    { y: 0.15, r: 0.03, n: 4 },
  ].forEach(({ y, r, n }, row) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + row;
      parts.push(
        paint(
          new THREE.SphereGeometry(0.042, 8, 6).translate(Math.cos(a) * r, y, Math.sin(a) * r),
          shades[(i + row) % 3] ?? "#5d2a6e",
        ),
      );
    }
  });
  parts.push(
    paint(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 6).translate(0, 0.2, 0), "#6a5a2a"),
  );
  return merge(parts);
}

function bread() {
  const loaf = new THREE.SphereGeometry(0.2, 24, 14).scale(1.3, 0.75, 0.9).translate(0, 0.12, 0);
  const parts = [paint(loaf, "#c8823a")];
  for (let i = -1; i <= 1; i++) {
    parts.push(
      paint(
        new THREE.CapsuleGeometry(0.016, 0.16, 4, 8)
          .rotateX(Math.PI / 2)
          .rotateY(0.5)
          .translate(i * 0.11, 0.264 - Math.abs(i) * 0.02, 0),
        "#f0cf94",
      ),
    );
  }
  return merge(parts);
}

function water() {
  const profile = [
    [0, 0],
    [0.085, 0.005],
    [0.092, 0.05],
    [0.082, 0.09],
    [0.092, 0.14],
    [0.092, 0.31],
    [0.035, 0.39],
    [0.033, 0.43],
    [0, 0.43],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return merge([
    paint(new THREE.LatheGeometry(profile, 16), "#a9ddf0"),
    paint(
      new THREE.CylinderGeometry(0.096, 0.096, 0.1, 16, 1, true).translate(0, 0.22, 0),
      "#1f6fb0",
    ),
    paint(new THREE.CylinderGeometry(0.038, 0.038, 0.04, 12).translate(0, 0.445, 0), "#1f6fb0"),
  ]);
}

function milk() {
  const body = new THREE.BoxGeometry(0.22, 0.34, 0.2).translate(0, 0.17, 0);
  const gable = new THREE.CylinderGeometry(0.02, 0.156, 0.09, 4, 1)
    .rotateY(Math.PI / 4)
    .scale(1, 1, 0.91)
    .translate(0, 0.385, 0);
  return mergeGeometries([body, gable], false);
}

function carton(width: number, height: number, depth: number) {
  return new THREE.BoxGeometry(width, height, depth).translate(0, height / 2, 0);
}

export const GEOMETRY = {
  apple,
  banana: bananas,
  grape: grapes,
  bread,
  water,
  milk,
  coffee: () => carton(0.24, 0.36, 0.14),
  tea: () => carton(0.3, 0.26, 0.16),
  cereal: () => carton(0.32, 0.46, 0.12),
  chocolate: () => carton(0.3, 0.36, 0.05),
  gita: () => carton(0.34, 0.5, 0.09),
};
