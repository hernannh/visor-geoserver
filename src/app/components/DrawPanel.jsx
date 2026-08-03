"use client";

const COLORS = ["#0f9d58", "#1a73e8", "#d93025", "#fbbc04", "#a142f4", "#ea8a00", "#202124"];

export default function DrawPanel({ color, onColor, label, onLabel }) {
  return (
    <div className="draw-panel">
      <span className="draw-panel-title">Color</span>
      <div className="draw-colors">
        {COLORS.map((c) => (
          <button
            key={c}
            type="button"
            className={`draw-swatch ${c === color ? "on" : ""}`}
            style={{ background: c }}
            onClick={() => onColor(c)}
            aria-label={"Color " + c}
            title={"Color " + c}
          />
        ))}
      </div>
      <input
        className="draw-label-input"
        placeholder="Etiqueta..."
        value={label}
        onChange={(e) => onLabel(e.target.value)}
        maxLength={40}
      />
    </div>
  );
}
