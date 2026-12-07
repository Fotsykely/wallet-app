import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** The file leaves the phone only through the destination the user picks. */
export async function shareTextFile(
  name: string,
  content: string,
  mimeType: string,
): Promise<void> {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}

/** The content of a file chosen by the user, or null if they changed their mind. */
export async function pickTextFile(): Promise<string | null> {
  // Any type: many apps hand over a JSON file as an unknown one.
  const result = await DocumentPicker.getDocumentAsync({ type: '*/*' });
  if (result.canceled) return null;
  return new File(result.assets[0].uri).text();
}
