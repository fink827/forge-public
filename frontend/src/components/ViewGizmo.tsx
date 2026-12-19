"use client";
import { useThree } from "@react-three/fiber";
import { GizmoHelper, GizmoViewport } from "@react-three/drei";

/** The axis gizmo. In the bottom-right corner on a wide view; on a phone-width view that corner holds the
 *  dimension labels or the status chip, so it moves: to the top-right, or (`above`) up the right edge to clear
 *  a status chip of that many pixels, where the top is taken by banners (Systems' highlight banner). */
export const NARROW_VIEW_PX = 640;
export default function ViewGizmo({ above }: { above?: number } = {}) {
  const narrow = useThree((s) => s.size.width) < NARROW_VIEW_PX;
  const height = useThree((s) => s.size.height);
  // kept inside a short view: its centre stays at least 48 px from either edge
  const lift = above == null ? 56 : Math.max(48, Math.min(above, height - 48));
  return (
    <GizmoHelper alignment={narrow && above == null ? "top-right" : "bottom-right"}
      margin={narrow ? [48, lift] : [72, 72]}>
      <GizmoViewport axisColors={["#ef4444", "#22c55e", "#3b82f6"]} labelColor="#161513" />
    </GizmoHelper>
  );
}
