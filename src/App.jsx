import { useEffect, useRef, useState } from "react";
import ColorPicker from "./ColorPicker.jsx";
import { recolorImageData } from "./recolor.js";

const PRESETS = [
  { name: "Pink", value: "#f5c5d4" },
  { name: "Yellow", value: "#ffd84a" },
  { name: "Red", value: "#ef4d5a" },
  { name: "Orange", value: "#ff9a3c" },
  { name: "Purple", value: "#b57bff" },
  { name: "Blue", value: "#4d8dff" },
  { name: "White", value: "#f4f1ea" },
];

export default function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const audioRef = useRef(null);
  const frameRef = useRef(0);
  const [color, setColor] = useState("#ffd84a");
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState("Ready");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const audio = audioRef.current;
    if (!video || !canvas || !audio) return undefined;

    const context = canvas.getContext("2d", { willReadFrequently: true });

    const draw = () => {
      if (video.readyState >= 2) {
        canvas.width = video.videoWidth || 720;
        canvas.height = video.videoHeight || 1280;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
        recolorImageData(imageData, color);
        context.putImageData(imageData, 0, 0);
      }
      frameRef.current = requestAnimationFrame(draw);
    };

    frameRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frameRef.current);
  }, [color]);

  async function togglePlay() {
    const video = videoRef.current;
    const audio = audioRef.current;
    if (!video || !audio) return;

    if (playing) {
      video.pause();
      audio.pause();
      setPlaying(false);
      return;
    }

    video.currentTime = 0;
    audio.currentTime = 0;
    await Promise.all([video.play(), audio.play()]);
    setPlaying(true);
  }

  async function generate() {
    setBusy(true);
    setStatus("Generating MP4...");
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ color }),
      });

      if (!response.ok) {
        throw new Error("Generate failed");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `floral-transition-${color.replace("#", "")}.mp4`;
      link.click();
      URL.revokeObjectURL(url);
      setStatus("Downloaded");
    } catch (error) {
      console.error(error);
      setStatus("Generate failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page">
      <header className="mobile-header">
        <p className="eyebrow">Green screen overlay</p>
        <h1>Floral Transition</h1>
      </header>

      <section className="preview-card">
        <div className="phone">
          <canvas ref={canvasRef} className="preview" />
        </div>
        <video
          ref={videoRef}
          src="/floral-source.mp4"
          muted
          playsInline
          preload="auto"
          onEnded={() => setPlaying(false)}
          className="hidden-media"
        />
        <audio
          ref={audioRef}
          src="/transition-sfx.wav"
          preload="auto"
          onEnded={() => {
            videoRef.current?.pause();
            setPlaying(false);
          }}
        />
      </section>

      <section className="controls">
        <p className="eyebrow desktop-only">Green screen overlay</p>
        <h1 className="desktop-only">Floral Transition</h1>
        <p className="lede">
          Same flower bloom as the reference clip, recolored to any shade, with
          the transition sound from video 126.
        </p>

        <ColorPicker color={color} onChange={setColor} />

        <div className="presets">
          {PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              className={preset.value === color ? "preset active" : "preset"}
              style={{ "--swatch": preset.value }}
              onClick={() => setColor(preset.value)}
            >
              {preset.name}
            </button>
          ))}
        </div>

        <div className="actions desktop-actions">
          <button type="button" className="secondary" onClick={togglePlay}>
            {playing ? "Pause preview" : "Play preview"}
          </button>
          <button type="button" className="primary" onClick={generate} disabled={busy}>
            {busy ? "Generating..." : "Generate & download"}
          </button>
        </div>

        <p className="status desktop-only">{status}</p>
      </section>

      <div className="action-bar">
        <p className="status">{status}</p>
        <div className="actions">
          <button type="button" className="secondary" onClick={togglePlay}>
            {playing ? "Pause preview" : "Play preview"}
          </button>
          <button type="button" className="primary" onClick={generate} disabled={busy}>
            {busy ? "Generating..." : "Generate & download"}
          </button>
        </div>
      </div>
    </main>
  );
}
