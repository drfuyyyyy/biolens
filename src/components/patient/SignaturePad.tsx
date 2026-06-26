import { useRef, useEffect, forwardRef, useImperativeHandle } from "react";

export interface SignaturePadHandle {
  toDataURL(): string | null;
  isEmpty(): boolean;
  clear(): void;
}

interface Props {
  width?: number;
  height?: number;
}

export const SignaturePad = forwardRef<SignaturePadHandle, Props>(
  ({ width = 400, height = 140 }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const drawing = useRef(false);
    const empty = useRef(true);

    useImperativeHandle(ref, () => ({
      toDataURL() {
        return empty.current ? null : canvasRef.current?.toDataURL("image/png") ?? null;
      },
      isEmpty() { return empty.current; },
      clear() {
        const ctx = canvasRef.current?.getContext("2d");
        if (ctx) { ctx.clearRect(0, 0, width, height); empty.current = true; }
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d")!;
      ctx.strokeStyle = "#1e3a5f";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const pos = (e: MouseEvent | Touch) => {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
      };

      const start = (e: MouseEvent | TouchEvent) => {
        drawing.current = true;
        const p = pos("touches" in e ? e.touches[0] : e);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        e.preventDefault();
      };
      const move = (e: MouseEvent | TouchEvent) => {
        if (!drawing.current) return;
        const p = pos("touches" in e ? e.touches[0] : e);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        empty.current = false;
        e.preventDefault();
      };
      const stop = () => { drawing.current = false; };

      canvas.addEventListener("mousedown", start);
      canvas.addEventListener("mousemove", move);
      canvas.addEventListener("mouseup", stop);
      canvas.addEventListener("mouseleave", stop);
      canvas.addEventListener("touchstart", start, { passive: false });
      canvas.addEventListener("touchmove", move, { passive: false });
      canvas.addEventListener("touchend", stop);

      return () => {
        canvas.removeEventListener("mousedown", start);
        canvas.removeEventListener("mousemove", move);
        canvas.removeEventListener("mouseup", stop);
        canvas.removeEventListener("mouseleave", stop);
        canvas.removeEventListener("touchstart", start);
        canvas.removeEventListener("touchmove", move);
        canvas.removeEventListener("touchend", stop);
      };
    }, [width, height]);

    return (
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{
          border: "1.5px solid hsl(240 6% 80%)",
          borderRadius: 8,
          background: "#fafcff",
          cursor: "crosshair",
          touchAction: "none",
          width: "100%",
          maxWidth: width,
          display: "block",
        }}
      />
    );
  }
);

SignaturePad.displayName = "SignaturePad";
