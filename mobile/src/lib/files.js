import { getDocumentAsync } from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { request } from './session';

const MAX_BYTES = 2 * 1024 * 1024;

// Lets the student choose a CSV or Excel file. Resolves to a form ready to upload, or null if they
// change their mind. Android often mislabels CSV files, so every file can be picked and the name decides.
export async function pickSpreadsheet() {
  const picked = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const { uri, name, size } = picked.assets[0];
  const file = new File(uri);
  try {
    if (!/\.(csv|xlsx)$/i.test(name)) throw new Error('Upload a .csv or .xlsx file.');
    if (size > MAX_BYTES) throw new Error('File is larger than the 2 MB limit.');
    const bytes = await file.bytes();
    const form = new FormData();
    // Expo's fetch reads the content through bytes(); the picker's own copy has a random name.
    form.append('file', { name, type: /\.csv$/i.test(name) ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', bytes: async () => bytes });
    return form;
  } finally {
    // The picker leaves a copy in the app's cache.
    try {
      file.delete();
    } catch {
      // Android clears the cache itself.
    }
  }
}

// Exports hold the student's own data, so none is left on the phone once they sign out.
const exportsFolder = () => new Directory(Paths.cache, 'exports');
export function clearExports() {
  try {
    const folder = exportsFolder();
    if (folder.exists) folder.delete();
  } catch {
    // Android clears the cache itself.
  }
}

// Fetches a text file from the API and opens Android's share sheet, to save or send it.
export async function shareDownload(path, name) {
  const res = await request('GET', path, undefined, { raw: true });
  // The previous file goes now rather than after sharing: the other app may still have been reading it.
  clearExports();
  const file = new File(exportsFolder(), name);
  file.create({ intermediates: true, overwrite: true });
  await file.write(await res.text());
  await shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: name });
}
