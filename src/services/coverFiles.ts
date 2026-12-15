// Cover photos on the phone: one JPEG per photo in the app's documents.
import { Directory, File, Paths } from "expo-file-system";

const dir = new Directory(Paths.document, "covers");
function fileFor(id: string): File {
  if (!dir.exists) dir.create({ intermediates: true });
  return new File(dir, `${id}.jpg`);
}

export async function saveCoverBytes(id: string, bytes: Uint8Array): Promise<void> {
  const file = fileFor(id);
  if (!file.exists) file.create();
  file.write(bytes);
}
export async function readCoverBytes(id: string): Promise<Uint8Array | undefined> {
  const file = fileFor(id);
  return file.exists ? file.bytes() : undefined;
}
/** Something an <Image> can show. */
export async function coverFileUri(id: string): Promise<string | undefined> {
  const file = fileFor(id);
  return file.exists ? file.uri : undefined;
}
export async function clearCoverFiles(): Promise<void> {
  if (dir.exists) dir.delete();
}
/** Reads the file made by the image picker/resizer. */
export async function bytesFromUri(uri: string): Promise<Uint8Array> {
  return new File(uri).bytes();
}
