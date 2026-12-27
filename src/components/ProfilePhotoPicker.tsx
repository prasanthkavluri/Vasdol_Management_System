import { useRef, useState } from 'react';
import { Camera, Trash2, Upload } from 'lucide-react';
import { Avatar } from './Avatar';
import { useERP } from '../store/erp';

/** Reads an image file, resizes it to 256px and returns a small data URL that fits in localStorage. */
function resizeToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('The selected file is not a valid image.'));
      image.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('Image processing is not available in this browser.')); return; }
        const scale = Math.max(size / image.width, size / image.height);
        const w = image.width * scale;
        const h = image.height * scale;
        ctx.drawImage(image, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/** Profile photo section: shows the person image and lets the user upload or remove it. */
export function ProfilePhotoPicker({ name, src, onChange, size = '2xl' }: { name: string; src?: string; onChange: (dataUrl: string | undefined) => void; size?: 'lg' | 'xl' | '2xl' }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const toast = useERP((s) => s.toast);
  const [busy, setBusy] = useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('Not an image', 'error', 'Choose a JPG, PNG or WebP image file.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast('Image too large', 'error', 'Choose an image smaller than 8 MB.');
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await resizeToDataUrl(file);
      onChange(dataUrl);
      toast('Profile photo updated', 'success', 'Your photo is saved and visible across your portal.');
    } catch (error) {
      toast('Photo upload failed', 'error', error instanceof Error ? error.message : 'Choose a different image file.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="flex flex-col items-center gap-3 sm:items-start">
      <div className="relative">
        <Avatar name={name} src={src} size={size} className="ring-4 ring-canvas" />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-surface bg-brand-600 text-white shadow-md transition hover:bg-brand-700 disabled:opacity-60"
          aria-label="Change profile photo"
          title="Change profile photo"
        >
          <Camera className="h-4 w-4" />
        </button>
      </div>
      <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
        <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[12px] font-semibold text-ink transition hover:bg-canvas disabled:opacity-60">
          <Upload className="h-3.5 w-3.5" />{busy ? 'Uploading…' : src ? 'Change photo' : 'Upload photo'}
        </button>
        {src && (
          <button type="button" onClick={() => { onChange(undefined); toast('Profile photo removed', 'info', 'Your portal shows your initials again.'); }} disabled={busy} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[12px] font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60 dark:text-rose-300 dark:hover:bg-rose-500/10">
            <Trash2 className="h-3.5 w-3.5" />Remove
          </button>
        )}
      </div>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void pick(e.target.files?.[0]); }} />
    </div>
  );
}
