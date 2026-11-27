import React, { useState, useEffect } from "react";
import { ScanBarcode, Loader2, Camera, Image as ImageIcon, Minus, Plus, FileText, Check } from "lucide-react";
import { INK, PAPER, MUTED, HIGHLIGHT, MACRO_COLORS } from "../theme.js";
import { BottomSheet } from "./BottomSheet.jsx";
import { scanBarcode } from "../lib/barcode.js";
import { capturePhoto, CameraSource } from "../lib/capture.js";
import { fileToBase64 } from "../lib/meals.js";
import { lookupBarcode, readLabel } from "../api.js";
import { packItem } from "../lib/kitchen.js";

const font = "'Archivo', sans-serif";
const btn = (primary) => ({
  minHeight: 48, padding: "0 14px", background: primary ? INK : PAPER, color: primary ? PAPER : INK, border: `2px solid ${INK}`,
  display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontFamily: font, fontSize: 12, fontWeight: 800, letterSpacing: 1, cursor: "pointer",
});

// Packaged food: scan (or type the number, or photograph the label), then
// say how much you had. Calls onAdd({ product, grams, keepOpen, plateFile }).
export function BarcodeSheet({ products, onAdd, onClose }) {
  const [step, setStep] = useState("scan"); // scan | notfound | portion
  const [busy, setBusy] = useState(null); // text while waiting
  const [error, setError] = useState(null);
  const [typed, setTyped] = useState("");
  const [code, setCode] = useState(null);
  const [product, setProduct] = useState(null);

  const lookup = async (raw) => {
    const digits = String(raw || "").replace(/\D/g, "");
    if (digits.length < 8) { setError("Barcode numbers have 8 to 13 digits."); return; }
    setError(null);
    setCode(digits);
    const known = products.find((p) => p.code === digits);
    if (known) { setProduct(known); setStep("portion"); return; }
    setBusy("Looking up the pack…");
    try {
      const r = await lookupBarcode(digits);
      if (r.found) { setProduct(r.product); setStep("portion"); }
      else setStep("notfound");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const scan = async () => {
    setError(null);
    try {
      const value = await scanBarcode();
      if (value) await lookup(value);
    } catch (e) {
      setError(e.message || "Scanning failed. Type the number instead.");
    }
  };

  const photographLabel = async (source) => {
    setError(null);
    const file = await capturePhoto(source);
    if (!file) return;
    setBusy("Reading the label…");
    try {
      const base64 = await fileToBase64(file);
      const r = await readLabel([base64], code);
      if (r.found) { setProduct(r.product); setStep("portion"); }
      else setError(r.note || "Couldn't read a nutrition table. Try a closer, straighter photo of the label.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  // Open the scanner straight away, as the mock does, unless there are
  // packs to pick from first.
  useEffect(() => {
    if (products.length === 0) scan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (step === "portion" && product) {
    return <PortionStep product={product} onBack={() => { setStep("scan"); setProduct(null); }} onAdd={onAdd} onClose={onClose} />;
  }

  return (
    <BottomSheet title={step === "notfound" ? "Pack not found" : "Scan a barcode"} onClose={onClose}>
      {busy ? (
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: font, fontSize: 14, color: INK, padding: "24px 0" }}>
          <Loader2 size={18} className="spin" /> {busy}
        </div>
      ) : step === "notfound" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 12, fontFamily: font }}>
          <div style={{ fontSize: 13, color: INK, lineHeight: 1.45 }}>
            Barcode {code} isn't in the product database yet. Photograph the <b>nutrition table</b> on the pack and we'll read it. We'll remember it for next time.
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
            <button onClick={() => photographLabel(CameraSource.Camera)} style={btn(true)}><Camera size={18} /> PHOTO OF LABEL</button>
            <button onClick={() => photographLabel(CameraSource.Photos)} style={btn(false)}><ImageIcon size={18} /> FROM GALLERY</button>
          </div>
          <button onClick={() => { setStep("scan"); setError(null); }} style={btn(false)}>SCAN AGAIN</button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12, fontFamily: font }}>
          <button onClick={scan} style={{ ...btn(true), height: 84, flexDirection: "column", gap: 6 }}>
            <ScanBarcode size={30} /> SCAN BARCODE
          </button>

          <div style={{ display: "flex", gap: 8 }}>
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && lookup(typed)}
              inputMode="numeric"
              placeholder="Or type the number under the bars"
              aria-label="Barcode number"
              style={{ flex: 1, minWidth: 0, height: 48, border: `2px solid ${INK}`, padding: "0 10px", fontFamily: font, fontSize: 14, background: PAPER, color: INK, boxSizing: "border-box" }}
            />
            <button onClick={() => lookup(typed)} disabled={!typed.trim()} style={{ ...btn(false), opacity: typed.trim() ? 1 : 0.5 }}>FIND</button>
          </div>

          <button onClick={() => photographLabel(CameraSource.Prompt)} style={{ ...btn(false), justifyContent: "flex-start", fontWeight: 700, letterSpacing: 0, fontSize: 13 }}>
            <FileText size={18} /> No barcode? Photograph the nutrition label
          </button>

          {products.length > 0 && (
            <>
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: MUTED, marginTop: 4 }}>SCANNED BEFORE</div>
              <div style={{ background: PAPER, border: `2px solid ${INK}`, padding: "2px 12px" }}>
                {products.slice(0, 6).map((p, i) => (
                  <button
                    key={p.code || p.name}
                    onClick={() => { setProduct(p); setCode(p.code); setStep("portion"); }}
                    style={{ width: "100%", minHeight: 52, display: "flex", alignItems: "center", gap: 10, background: "none", border: "none", borderBottom: i < Math.min(products.length, 6) - 1 ? "1px dashed #C9C4B4" : "none", padding: "4px 0", textAlign: "left", fontFamily: font, color: INK, cursor: "pointer" }}
                  >
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: "block", fontSize: 13, fontWeight: 700 }}>{p.name}</span>
                      <span style={{ display: "block", fontSize: 11, color: p.openRemaining ? "#6B4E0C" : MUTED, fontWeight: p.openRemaining ? 700 : 400 }}>
                        {p.openRemaining ? `Open pack · ${p.openRemaining} g left` : p.pack_grams ? `${p.pack_grams} g pack` : p.brand || ""}
                      </span>
                    </span>
                    <span style={{ fontSize: 11, fontWeight: 800 }}>USE</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
      {error && <div style={{ fontFamily: font, fontSize: 12, color: MACRO_COLORS.protein, marginTop: 10, lineHeight: 1.4 }}>{error}</div>}
    </BottomSheet>
  );
}

function PortionStep({ product, onBack, onAdd, onClose }) {
  const base = product.openRemaining > 0 ? product.openRemaining : product.pack_grams || null;
  const start = product.openRemaining > 0 ? product.openRemaining : base ? Math.round(base / 2) : product.serving_grams || 100;
  const [grams, setGrams] = useState(start);
  const [keepOpen, setKeepOpen] = useState(true);
  const item = packItem(product, grams);
  const left = base ? Math.max(0, base - grams) : 0;
  const fractions = base ? [["All", 1], ["¾", 0.75], ["½", 0.5], ["¼", 0.25]] : [];

  const add = (plateFile = null) => onAdd({ product, grams, keepOpen: keepOpen && left > 0 ? left : 0, plateFile });
  const addWithPlate = async (source) => {
    const file = await capturePhoto(source);
    if (file) add(file);
  };

  return (
    <BottomSheet title="How much did you have?" onClose={onClose}>
      <div style={{ fontFamily: font, color: INK, display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ background: PAPER, border: `3px solid ${INK}`, padding: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, fontWeight: 800, letterSpacing: 1, color: "#4F5C25" }}>
            <Check size={14} /> FROM {String(product.source || "the pack").toUpperCase()}
          </div>
          <div style={{ fontFamily: "'Fraunces', serif", fontSize: 20, fontWeight: 700, lineHeight: 1.15, marginTop: 2 }}>{product.name}</div>
          <div style={{ fontSize: 11, color: MUTED, marginTop: 2 }}>
            {[product.brand, product.pack_grams ? `${product.pack_grams} g pack` : null, `${product.per100g.calories} kcal per 100 g`].filter(Boolean).join(" · ")}
          </div>
          {product.openRemaining > 0 && <div style={{ fontSize: 12, fontWeight: 700, color: "#6B4E0C", marginTop: 6 }}>Open pack: {product.openRemaining} g left</div>}
        </div>

        {fractions.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6 }}>
            {fractions.map(([label, f]) => {
              const g = Math.round(base * f);
              const on = g === grams;
              return (
                <button key={label} onClick={() => setGrams(g)} aria-pressed={on} style={{ height: 52, border: `2px solid ${INK}`, background: on ? INK : PAPER, color: on ? PAPER : INK, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: font, fontSize: 14, fontWeight: 800, cursor: "pointer" }}>
                  {label}
                  <span style={{ fontSize: 10, fontWeight: 500, color: on ? "#E8E4D8" : MUTED }}>{g} g</span>
                </button>
              );
            })}
          </div>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1, color: MUTED, width: 64 }}>{fractions.length ? "OR EXACT" : "HOW MUCH"}</div>
          <button onClick={() => setGrams((g) => Math.max(5, g - 10))} aria-label="10 grams less" style={{ width: 44, height: 44, background: PAPER, border: `2px solid ${INK}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><Minus size={18} /></button>
          <label style={{ flex: 1, height: 44, border: `2px solid ${INK}`, background: PAPER, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
            <input
              type="number"
              inputMode="numeric"
              value={grams}
              onChange={(e) => setGrams(Math.max(0, Math.round(Number(e.target.value) || 0)))}
              aria-label="Grams eaten"
              style={{ width: 70, border: "none", background: "none", textAlign: "right", fontFamily: "'Fraunces', serif", fontSize: 20, fontWeight: 700, color: INK }}
            />
            <span style={{ fontSize: 12, fontWeight: 700 }}>g</span>
          </label>
          <button onClick={() => setGrams((g) => g + 10)} aria-label="10 grams more" style={{ width: 44, height: 44, background: PAPER, border: `2px solid ${INK}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><Plus size={18} /></button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", border: `2px solid ${INK}`, background: PAPER, textAlign: "center" }}>
          {[["KCAL", Math.round(item.calories), ""], ["PROTEIN", Math.round(item.protein_g), " g"], ["CARBS", Math.round(item.carbs_g), " g"], ["FAT", Math.round(item.fat_g), " g"], ["FIBRE", Math.round(item.fiber_g), " g"]].map(([l, v, u], i) => (
            <div key={l} style={{ padding: "8px 0", borderRight: i < 4 ? "1px solid #C9C4B4" : "none" }}>
              <div style={{ fontFamily: "'Fraunces', serif", fontSize: 17, fontWeight: 700 }}>{v}{u}</div>
              <div style={{ fontSize: 9, fontWeight: 800, letterSpacing: 0.5, color: MUTED }}>{l}</div>
            </div>
          ))}
        </div>

        {left > 0 && (
          <label style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", border: "1px dashed #6B665C", fontSize: 12, lineHeight: 1.4, cursor: "pointer" }}>
            <input type="checkbox" checked={keepOpen} onChange={(e) => setKeepOpen(e.target.checked)} style={{ width: 20, height: 20, accentColor: INK }} />
            <span><b>Keep the other {left} g as an open pack.</b> It'll show up first next time you scan.</span>
          </label>
        )}

        <div style={{ background: HIGHLIGHT, border: `3px solid ${INK}`, padding: 12 }}>
          <div style={{ fontSize: 14, fontWeight: 800 }}>Had it with something?</div>
          <div style={{ fontSize: 12, color: "#3D3A33", marginTop: 2, marginBottom: 8 }}>Snap your plate. The pack stays at its label values; we add the rest.</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
            <button onClick={() => addWithPlate(CameraSource.Camera)} style={btn(false)}><Camera size={16} /> CAMERA</button>
            <button onClick={() => addWithPlate(CameraSource.Photos)} style={btn(false)}><ImageIcon size={16} /> GALLERY</button>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={onBack} style={btn(false)}>BACK</button>
          <button onClick={() => add(null)} disabled={grams <= 0} style={{ ...btn(true), flex: 1, opacity: grams > 0 ? 1 : 0.5 }}>
            ADD {grams} G · {Math.round(item.calories)} KCAL
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
