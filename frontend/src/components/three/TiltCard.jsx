import { useCallback, useRef } from "react";

/**
 * Mouse-tracking 3D tilt surface.
 *
 * The rotation is applied directly to the DOM node (no React re-render per
 * mouse move). Touch devices and users who prefer reduced motion get a static
 * card, and the glare layer only appears while the pointer is inside.
 */
export default function TiltCard({
  children,
  className = "",
  innerClassName = "",
  intensity = 9,
  lift = 8,
  glare = true,
  disabled = false,
  as: Tag = "div",
  ...props
}) {
  const ref = useRef(null);
  const frame = useRef(0);

  const reset = useCallback(() => {
    cancelAnimationFrame(frame.current);
    const node = ref.current;
    if (!node) return;
    node.style.transform = "";
    node.style.boxShadow = "";
  }, []);

  const onPointerMove = useCallback(
    (event) => {
      if (disabled || event.pointerType === "touch") return;
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
      const node = ref.current;
      if (!node) return;

      const rect = node.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      const rotateY = (x - 0.5) * intensity * 2;
      const rotateX = (0.5 - y) * intensity * 2;

      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        node.style.transform = `perspective(1100px) rotateX(${rotateX.toFixed(
          2
        )}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-${lift}px)`;
        node.style.setProperty("--glare-x", `${(x * 100).toFixed(1)}%`);
        node.style.setProperty("--glare-y", `${(y * 100).toFixed(1)}%`);
      });
    },
    [disabled, intensity, lift]
  );

  return (
    <Tag
      ref={ref}
      onPointerMove={onPointerMove}
      onPointerLeave={reset}
      onBlur={reset}
      className={`tilt-scene ${className}`}
      {...props}
    >
      <div className={`tilt-card ${innerClassName}`}>
        {children}
        {glare && <span aria-hidden="true" className="tilt-card__glare" />}
      </div>
    </Tag>
  );
}
