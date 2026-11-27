import React, { useState, useEffect, useRef } from "react";
import { Mic, Loader2, Camera, Image as ImageIcon, X } from "lucide-react";
import { INK, PAPER, MUTED, MACRO_COLORS } from "../theme.js";
import { BottomSheet } from "./BottomSheet.jsx";
import { listenOnce } from "../lib/speech.js";
import { capturePhoto, CameraSource } from "../lib/capture.js";

const MAX_PHOTOS = 3;

const font = "'Archivo', sans-serif";
const EXAMPLES = ["2 idlis with sambar and chutney", "1 cup rice, rasam, beans poriyal", "Filter coffee with sugar"];

// Type it or Say it: both end in a sentence that the backend turns into items.
// mode "voice" starts listening as soon as it opens.
export function DescribeSheet({ mode, onSubmit, onClose }) {
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);
  const [photos, setPhotos] = useState([]); // [{ file, url }]

  const addPhoto = async (source) => {
    const file = await capturePhoto(source);
    if (file) setPhotos((p) => [...p, { file, url: URL.createObjectURL(file) }].slice(0, MAX_PHOTOS));
  };
  const removePhoto = (idx) => setPhotos((p) => p.filter((_, i) => i !== idx));

  const listen = async () => {
    setError(null);
    setListening(true);
    try {
      const said = (await listenOnce()).trim();
      if (said) setText((t) => (t.trim() ? `${t.trim()}, ${said}` : said));
      else setError("Didn't catch that. Tap the mic and try again.");
    } catch (e) {
      setError(e.message || "Voice input failed. You can type instead.");
    } finally {
      setListening(false);
    }
  };

  useEffect(() => {
    if (mode === "voice") listen();
    else if (inputRef.current) inputRef.current.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = () => {
    const t = text.trim();
    if (!t) return;
    onSubmit(t, photos.map((p) => p.file));
  };

  return (
    <BottomSheet title={mode === "voice" ? "Say what you ate" : "Type what you ate"} onClose={onClose}>
      {mode === "voice" && (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, marginBottom: 14 }}>
          <button
            onClick={listen}
            disabled={listening}
            aria-label={listening ? "Listening" : "Speak again"}
            style={{ width: 96, height: 96, borderRadius: "50%", background: listening ? MACRO_COLORS.protein : INK, color: PAPER, border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
          >
            {listening ? <Loader2 size={36} className="spin" /> : <Mic size={36} />}
          </button>
          <div style={{ fontFamily: font, fontSize: 12, color: MUTED }}>
            {listening ? "Listening…" : text ? "Tap the mic to add more" : "Tap the mic and say your meal"}
          </div>
        </div>
      )}

      <label htmlFor="meal-description" style={{ display: "block", fontFamily: font, fontSize: 11, fontWeight: 800, letterSpacing: 1, color: MUTED, marginBottom: 6 }}>
        {mode === "voice" ? "WHAT WE HEARD (FIX ANY WORDS)" : "WHAT DID YOU HAVE?"}
      </label>
      <textarea
        id="meal-description"
        ref={inputRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        placeholder="e.g. 2 dosas with coconut chutney and a cup of tea"
        style={{ width: "100%", boxSizing: "border-box", border: `2px solid ${INK}`, padding: 10, fontFamily: font, fontSize: 15, color: INK, background: PAPER, resize: "vertical" }}
      />
      {error && <div style={{ fontFamily: font, fontSize: 12, color: MACRO_COLORS.protein, marginTop: 6 }}>{error}</div>}

      {mode === "text" && !text && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
          {EXAMPLES.map((ex) => (
            <button key={ex} onClick={() => setText(ex)} style={{ minHeight: 36, padding: "6px 10px", border: `1px solid ${INK}`, background: PAPER, fontFamily: font, fontSize: 12, color: INK, cursor: "pointer" }}>
              {ex}
            </button>
          ))}
        </div>
      )}

      <div style={{ fontFamily: font, fontSize: 11, color: MUTED, marginTop: 10, lineHeight: 1.4 }}>
        Say amounts the way you'd say them at home: "1 katori dal", "2 phulkas", "half cup curd".
      </div>

      <div style={{ fontFamily: font, fontSize: 11, fontWeight: 800, letterSpacing: 1, color: MUTED, marginTop: 16, marginBottom: 6 }}>
        ADD PHOTOS TOO (OPTIONAL, UP TO {MAX_PHOTOS})
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        {photos.map((p, i) => (
          <div key={p.url} style={{ position: "relative", width: 56, height: 56 }}>
            <img src={p.url} alt={`Photo ${i + 1}`} style={{ width: 56, height: 56, objectFit: "cover", border: `2px solid ${INK}`, boxSizing: "border-box" }} />
            <button onClick={() => removePhoto(i)} aria-label={`Remove photo ${i + 1}`} style={{ position: "absolute", top: -10, right: -10, width: 28, height: 28, borderRadius: "50%", background: INK, color: PAPER, border: `2px solid ${PAPER}`, display: "flex", alignItems: "center", justifyContent: "center", padding: 0, cursor: "pointer" }}>
              <X size={14} />
            </button>
          </div>
        ))}
        {photos.length < MAX_PHOTOS && (
          <>
            <button onClick={() => addPhoto(CameraSource.Camera)} style={photoBtn}>
              <Camera size={16} /> CAMERA
            </button>
            <button onClick={() => addPhoto(CameraSource.Photos)} style={photoBtn}>
              <ImageIcon size={16} /> GALLERY
            </button>
          </>
        )}
      </div>

      <button
        onClick={submit}
        disabled={!text.trim() || listening}
        style={{ width: "100%", height: 54, marginTop: 14, background: text.trim() && !listening ? INK : "#B9B3A3", color: PAPER, border: "none", fontFamily: font, fontSize: 13, fontWeight: 800, letterSpacing: 1, cursor: text.trim() ? "pointer" : "default" }}
      >
        ESTIMATE CALORIES
      </button>
    </BottomSheet>
  );
}

const photoBtn = {
  height: 44, padding: "0 12px", background: PAPER, border: `2px solid ${INK}`, display: "flex", alignItems: "center", gap: 6,
  fontFamily: font, fontSize: 11, fontWeight: 800, letterSpacing: 0.5, color: INK, cursor: "pointer",
};
