import { useEffect, useRef, useState } from "react";
import { clamp, hexToHsv, hsvToHex, normalizeHex } from "./color.js";

function pointerPosition(event, element) {
  const rect = element.getBoundingClientRect();
  return {
    x: clamp((event.clientX - rect.left) / rect.width, 0, 1),
    y: clamp((event.clientY - rect.top) / rect.height, 0, 1),
  };
}

export default function ColorPicker({ color, onChange }) {
  const svRef = useRef(null);
  const hueRef = useRef(null);
  const hsv = hexToHsv(color);
  const [hexDraft, setHexDraft] = useState(color.toUpperCase());

  useEffect(() => {
    setHexDraft(color.toUpperCase());
  }, [color]);

  function updateFromSv(event) {
    const point = pointerPosition(event, svRef.current);
    onChange(hsvToHex(hsv.h, point.x, 1 - point.y));
  }

  function updateFromHue(event) {
    const point = pointerPosition(event, hueRef.current);
    onChange(hsvToHex(point.x * 360, hsv.s, hsv.v));
  }

  function startDrag(event, updater) {
    event.preventDefault();
    updater(event);

    const move = (moveEvent) => updater(moveEvent);
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  }

  function commitHex(value) {
    const next = normalizeHex(value);
    if (next) onChange(next);
    else setHexDraft(color.toUpperCase());
  }

  return (
    <div className="picker">
      <div className="picker-header">
        <span>Color picker</span>
        <span className="picker-swatch" style={{ background: color }} />
      </div>

      <div
        ref={svRef}
        className="picker-sv"
        style={{ backgroundColor: hsvToHex(hsv.h, 1, 1) }}
        onPointerDown={(event) => startDrag(event, updateFromSv)}
      >
        <span
          className="picker-knob"
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
        />
      </div>

      <div
        ref={hueRef}
        className="picker-hue"
        onPointerDown={(event) => startDrag(event, updateFromHue)}
      >
        <span className="picker-hue-knob" style={{ left: `${(hsv.h / 360) * 100}%` }} />
      </div>

      <label className="picker-hex">
        Hex
        <input
          type="text"
          value={hexDraft}
          spellCheck="false"
          onChange={(event) => setHexDraft(event.target.value)}
          onBlur={(event) => commitHex(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") commitHex(event.currentTarget.value);
          }}
        />
        <input
          type="color"
          value={color}
          aria-label="Open system color picker"
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    </div>
  );
}
