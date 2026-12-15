import * as DocumentPicker from "expo-document-picker";

export async function saveTextFile(name: string, text: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function pickTextFile(): Promise<string | undefined> {
  const res = await DocumentPicker.getDocumentAsync({ type: "application/json" });
  return res.canceled ? undefined : res.assets[0]?.file?.text();
}
