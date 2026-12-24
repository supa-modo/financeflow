import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { expectToLeave } from "./away";
import { requireThat } from "./ledger-schema";

/** Lets the person choose a picture and returns a small square copy that is kept inside the app's own storage. */
export async function pickImage(kind: "logo" | "photo") {
  expectToLeave();
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1 });
  const asset = result.assets?.[0];
  if (result.canceled || !asset) return null;
  const side = Math.min(asset.width, asset.height);
  const picture = ImageManipulator.manipulate(asset.uri);
  if (asset.width !== asset.height) picture.crop({ originX: (asset.width - side) / 2, originY: (asset.height - side) / 2, width: side, height: side });
  const image = await picture.resize({ width: kind === "photo" ? 256 : 160 }).renderAsync();
  // Logos often have clear backgrounds, which JPEG would turn black.
  const format = kind === "logo" ? SaveFormat.PNG : SaveFormat.JPEG;
  const { base64 } = await image.saveAsync({ base64: true, compress: 0.85, format });
  requireThat(base64, "This picture could not be read. Try another one.");
  return `data:image/${kind === "logo" ? "png" : "jpeg"};base64,${base64.replace(/^data:[^,]*,/, "")}`;
}
