"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";

type ContentType = "url" | "text" | "wifi" | "vcard";

const TABS: { key: ContentType; label: string }[] = [
  { key: "url", label: "URL" },
  { key: "text", label: "Text" },
  { key: "wifi", label: "WiFi" },
  { key: "vcard", label: "vCard" },
];

function buildPayload(
  type: ContentType,
  fields: Record<string, string>
): string {
  switch (type) {
    case "url":
      return fields.url || "https://";
    case "text":
      return fields.text || "";
    case "wifi": {
      const { ssid = "", password = "", encryption = "WPA", hidden = "false" } = fields;
      const esc = (s: string) => s.replace(/([\\;,:"])/g, "\\$1");
      return `WIFI:T:${encryption};S:${esc(ssid)};P:${esc(password)};H:${hidden};;`;
    }
    case "vcard": {
      const { name = "", phone = "", email = "", org = "" } = fields;
      return [
        "BEGIN:VCARD",
        "VERSION:3.0",
        `FN:${name}`,
        phone ? `TEL:${phone}` : "",
        email ? `EMAIL:${email}` : "",
        org ? `ORG:${org}` : "",
        "END:VCARD",
      ]
        .filter(Boolean)
        .join("\n");
    }
  }
}

const QR_SIZE = 320;
const PADDING = 32;

export default function QRGenerator() {
  const [type, setType] = useState<ContentType>("url");
  const [fields, setFields] = useState<Record<string, string>>({
    url: "https://example.com",
  });
  const [fgColor, setFgColor] = useState("#4c1d95");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [frameEnabled, setFrameEnabled] = useState(true);
  const [frameText, setFrameText] = useState("SCAN ME");
  const [frameColor, setFrameColor] = useState("#4c1d95");
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const payload = buildPayload(type, fields);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !payload.trim()) return;

    const frameBottom = frameEnabled ? 56 : 0;
    const totalW = QR_SIZE + PADDING * 2;
    const totalH = QR_SIZE + PADDING * 2 + frameBottom;
    canvas.width = totalW;
    canvas.height = totalH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const qrCanvas = document.createElement("canvas");
    QRCode.toCanvas(
      qrCanvas,
      payload,
      { width: QR_SIZE, margin: 0, color: { dark: fgColor, light: bgColor } },
      (err?: Error | null) => {
        if (err) {
          setError(err.message);
          return;
        }
        setError(null);
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, totalW, totalH);

        if (frameEnabled) {
          ctx.strokeStyle = frameColor;
          ctx.lineWidth = 8;
          ctx.strokeRect(4, 4, totalW - 8, totalH - 8);
          ctx.fillStyle = frameColor;
          ctx.fillRect(4, totalH - frameBottom - 4, totalW - 8, frameBottom);
          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 22px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(frameText || "SCAN ME", totalW / 2, totalH - frameBottom / 2 - 4);
        }

        ctx.drawImage(qrCanvas, PADDING, PADDING, QR_SIZE, QR_SIZE);
      }
    );
  }, [payload, fgColor, bgColor, frameEnabled, frameText, frameColor]);

  function updateField(key: string, value: string) {
    setFields((f) => ({ ...f, [key]: value }));
  }

  function downloadPNG() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = "qrcode.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  async function downloadSVG() {
    if (!payload.trim()) return;
    const qrSvg = await QRCode.toString(payload, {
      type: "svg",
      margin: 0,
      color: { dark: fgColor, light: bgColor },
    });

    const frameBottom = frameEnabled ? 56 : 0;
    const totalW = QR_SIZE + PADDING * 2;
    const totalH = QR_SIZE + PADDING * 2 + frameBottom;

    const innerSvg = qrSvg
      .replace("<svg", `<svg x="${PADDING}" y="${PADDING}" width="${QR_SIZE}" height="${QR_SIZE}"`)
      .replace("<?xml version=\"1.0\" encoding=\"UTF-8\"?>", "");

    const frameMarkup = frameEnabled
      ? `
        <rect x="4" y="4" width="${totalW - 8}" height="${totalH - 8}" fill="none" stroke="${frameColor}" stroke-width="8"/>
        <rect x="4" y="${totalH - frameBottom - 4}" width="${totalW - 8}" height="${frameBottom}" fill="${frameColor}"/>
        <text x="${totalW / 2}" y="${totalH - frameBottom / 2 - 4}" text-anchor="middle" dominant-baseline="middle" fill="#ffffff" font-size="22" font-weight="bold" font-family="sans-serif">${frameText || "SCAN ME"}</text>
      `
      : "";

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">
      <rect width="${totalW}" height="${totalH}" fill="${bgColor}"/>
      ${innerSvg}
      ${frameMarkup}
    </svg>`;

    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = "qrcode.svg";
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-100 via-fuchsia-50 to-cyan-100 dark:from-violet-950 dark:via-fuchsia-950 dark:to-cyan-950 px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-center text-3xl sm:text-4xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-violet-600 via-fuchsia-500 to-cyan-500 mb-8">
          QR Code Generator
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Controls */}
          <div className="bg-white/80 dark:bg-black/40 backdrop-blur rounded-2xl shadow-lg p-5 sm:p-6 space-y-6">
            <div className="flex flex-wrap gap-2">
              {TABS.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setType(tab.key)}
                  className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
                    type === tab.key
                      ? "bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white shadow"
                      : "bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {type === "url" && (
                <Field label="URL" value={fields.url ?? ""} onChange={(v) => updateField("url", v)} placeholder="https://example.com" />
              )}
              {type === "text" && (
                <TextAreaField label="Text" value={fields.text ?? ""} onChange={(v) => updateField("text", v)} placeholder="Any text..." />
              )}
              {type === "wifi" && (
                <>
                  <Field label="Network name (SSID)" value={fields.ssid ?? ""} onChange={(v) => updateField("ssid", v)} placeholder="MyWiFi" />
                  <Field label="Password" value={fields.password ?? ""} onChange={(v) => updateField("password", v)} placeholder="password" />
                  <div>
                    <label className="text-sm font-medium text-zinc-700 dark:text-zinc-200 block mb-1">Encryption</label>
                    <select
                      value={fields.encryption ?? "WPA"}
                      onChange={(e) => updateField("encryption", e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
                    >
                      <option value="WPA">WPA/WPA2</option>
                      <option value="WEP">WEP</option>
                      <option value="nopass">None</option>
                    </select>
                  </div>
                </>
              )}
              {type === "vcard" && (
                <>
                  <Field label="Full name" value={fields.name ?? ""} onChange={(v) => updateField("name", v)} placeholder="Jane Doe" />
                  <Field label="Phone" value={fields.phone ?? ""} onChange={(v) => updateField("phone", v)} placeholder="+1 555 0100" />
                  <Field label="Email" value={fields.email ?? ""} onChange={(v) => updateField("email", v)} placeholder="jane@example.com" />
                  <Field label="Organization" value={fields.org ?? ""} onChange={(v) => updateField("org", v)} placeholder="Acme Inc." />
                </>
              )}
            </div>

            <hr className="border-zinc-200 dark:border-zinc-700" />

            <div className="grid grid-cols-2 gap-4">
              <ColorField label="Foreground" value={fgColor} onChange={setFgColor} />
              <ColorField label="Background" value={bgColor} onChange={setBgColor} />
            </div>

            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm font-medium text-zinc-700 dark:text-zinc-200">
                <input
                  type="checkbox"
                  checked={frameEnabled}
                  onChange={(e) => setFrameEnabled(e.target.checked)}
                  className="rounded"
                />
                Add frame with text
              </label>
              {frameEnabled && (
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Frame text" value={frameText} onChange={setFrameText} placeholder="SCAN ME" />
                  <ColorField label="Frame color" value={frameColor} onChange={setFrameColor} />
                </div>
              )}
            </div>
          </div>

          {/* Preview */}
          <div className="bg-white/80 dark:bg-black/40 backdrop-blur rounded-2xl shadow-lg p-5 sm:p-6 flex flex-col items-center justify-center gap-6">
            {error && <p className="text-red-500 text-sm">{error}</p>}
            <canvas ref={canvasRef} className="max-w-full h-auto rounded-lg shadow" />
            <div className="flex gap-3 flex-wrap justify-center">
              <button
                onClick={downloadPNG}
                className="px-5 py-2.5 rounded-full font-semibold text-white bg-gradient-to-r from-violet-600 to-fuchsia-500 shadow hover:opacity-90 transition-opacity"
              >
                Export PNG
              </button>
              <button
                onClick={downloadSVG}
                className="px-5 py-2.5 rounded-full font-semibold text-white bg-gradient-to-r from-cyan-600 to-blue-500 shadow hover:opacity-90 transition-opacity"
              >
                Export SVG
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="text-sm font-medium text-zinc-700 dark:text-zinc-200 block mb-1">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
      />
    </div>
  );
}

function TextAreaField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="text-sm font-medium text-zinc-700 dark:text-zinc-200 block mb-1">{label}</label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={4}
        className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
      />
    </div>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="text-sm font-medium text-zinc-700 dark:text-zinc-200 block mb-1">{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-12 rounded border border-zinc-300 dark:border-zinc-700 cursor-pointer bg-transparent"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1.5 text-sm"
        />
      </div>
    </div>
  );
}
