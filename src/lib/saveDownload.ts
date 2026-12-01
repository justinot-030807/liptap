import { isNativePlatform } from './nativePlatform';

export function saveFileAccept(): string | undefined {
  // Android's chooser filters by MIME type and .liptap has no registered type.
  return isNativePlatform() ? undefined : '.liptap,.json,application/json';
}

export async function downloadSave(filename: string, data: string): Promise<void> {
  if (isNativePlatform()) {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'),
      import('@capacitor/share'),
    ]);
    const { uri } = await Filesystem.writeFile({
      path: filename,
      data,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({ files: [uri], dialogTitle: 'Export LIPTAP save' });
    return;
  }

  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
