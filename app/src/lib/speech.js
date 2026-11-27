import { Capacitor } from "@capacitor/core";
import { SpeechRecognition as NativeSpeech } from "@capacitor-community/speech-recognition";

// Listens once and returns what was said as text.
// On the phone this opens Android's own "Speak now" prompt; in a desktop
// browser (for testing) it uses the browser's speech recognition if it has one.
export async function listenOnce() {
  if (Capacitor.isNativePlatform()) {
    const { available } = await NativeSpeech.available();
    if (!available) throw new Error("Voice input isn't available on this phone. You can type instead.");
    const perm = await NativeSpeech.checkPermissions();
    if (perm.speechRecognition !== "granted") {
      const asked = await NativeSpeech.requestPermissions();
      if (asked.speechRecognition !== "granted") throw new Error("Microphone permission is off. Allow it in Settings, or type instead.");
    }
    const result = await NativeSpeech.start({
      language: "en-IN",
      maxResults: 1,
      prompt: "Say what you ate",
      partialResults: false,
      popup: true,
    });
    return (result && result.matches && result.matches[0]) || "";
  }

  const WebSpeech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!WebSpeech) throw new Error("Voice input isn't available in this browser. You can type instead.");
  return await new Promise((resolve, reject) => {
    const rec = new WebSpeech();
    rec.lang = "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => resolve(e.results[0][0].transcript);
    rec.onerror = (e) => reject(new Error(e.error === "no-speech" ? "Didn't catch that. Try again." : "Voice input failed. You can type instead."));
    rec.onend = () => resolve("");
    rec.start();
  });
}
