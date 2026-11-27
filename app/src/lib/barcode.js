import { Capacitor } from "@capacitor/core";
import { BarcodeScanner, BarcodeFormat } from "@capacitor-mlkit/barcode-scanning";

// Opens Google's barcode scanner (it brings its own camera screen, so the
// app needs no extra permission) and returns the number, or null if cancelled.
export async function scanBarcode() {
  if (!Capacitor.isNativePlatform()) {
    throw new Error("Scanning works in the phone app. Type the number under the barcode instead.");
  }
  const { supported } = await BarcodeScanner.isSupported();
  if (!supported) throw new Error("This phone can't scan barcodes. Type the number or photograph the label.");

  const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
  if (!available) {
    await BarcodeScanner.installGoogleBarcodeScannerModule();
    throw new Error("Getting the scanner ready (a one-time download from Google). Try again in a minute.");
  }

  try {
    const { barcodes } = await BarcodeScanner.scan({
      formats: [BarcodeFormat.Ean13, BarcodeFormat.Ean8, BarcodeFormat.UpcA, BarcodeFormat.UpcE],
    });
    const first = barcodes && barcodes[0];
    return first ? String(first.rawValue || first.displayValue || "") : null;
  } catch (e) {
    if (/cancel/i.test(String(e && e.message))) return null;
    throw e;
  }
}
