import { useRef, useState, type PointerEvent, type RefObject } from "react";

import type { Input } from "../scene/Player";

const RADIUS = 44;

export function Joystick({ input }: { input: RefObject<Input> }) {
  const active = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const update = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const scale = Math.min(1, RADIUS / (Math.hypot(dx, dy) || 1));
    const x = dx * scale;
    const y = dy * scale;
    setKnob({ x, y });
    input.current.stick = { x: x / RADIUS, y: -y / RADIUS };
  };

  const release = () => {
    active.current = null;
    setKnob({ x: 0, y: 0 });
    input.current.stick = { x: 0, y: 0 };
  };

  return (
    <div
      role="group"
      aria-label="Yurish joystigi"
      className="pointer-events-auto absolute bottom-[calc(1.5rem_+_env(safe-area-inset-bottom))] left-5 grid size-28 touch-none select-none place-items-center rounded-full border border-card/60 bg-foreground/30 backdrop-blur-sm"
      onPointerDown={(e) => {
        active.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e);
      }}
      onPointerMove={(e) => active.current === e.pointerId && update(e)}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <div
        className="size-12 rounded-full bg-card shadow-lg"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
}
