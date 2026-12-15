import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

/** Opens the share sheet so the user picks where the file goes. */
export async function saveTextFile(name: string, text: string): Promise<void> {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: "application/json", dialogTitle: "Salvar backup" });
}

export async function pickTextFile(): Promise<string | undefined> {
  const res = await DocumentPicker.getDocumentAsync({
    // Android file managers often label .json as plain binary.
    type: ["application/json", "text/*", "application/octet-stream"],
    copyToCacheDirectory: true,
  });
  const asset = res.canceled ? undefined : res.assets[0];
  return asset && new File(asset.uri).text();
}
