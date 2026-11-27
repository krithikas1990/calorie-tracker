import { Capacitor } from "@capacitor/core";
import { Camera as CapCamera, CameraResultType, CameraSource } from "@capacitor/camera";
import { MAX_DIMENSION } from "./meals.js";

export { CameraSource };

// Gets one photo as a File, or null if the person cancels.
// source: CameraSource.Camera (live camera), .Photos (gallery) or
// .Prompt (Android asks: take a photo or pick from the gallery).
export async function capturePhoto(source = CameraSource.Prompt) {
  if (!Capacitor.isNativePlatform()) return pickFileInBrowser();
  try {
    const photo = await CapCamera.getPhoto({
      source,
      resultType: CameraResultType.DataUrl,
      quality: 85,
      width: MAX_DIMENSION,
      correctOrientation: true,
      promptLabelHeader: "Add a photo",
      promptLabelPicture: "Take a photo",
      promptLabelPhoto: "Choose from gallery",
    });
    const blob = await (await fetch(photo.dataUrl)).blob();
    return new File([blob], "meal.jpg", { type: blob.type || "image/jpeg" });
  } catch (e) {
    console.log("Photo cancelled or unavailable", e);
    return null;
  }
}

// Browser testing: the file picker offers both camera and files on phones.
function pickFileInBrowser() {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = () => resolve((input.files && input.files[0]) || null);
    input.click();
  });
}
