'use client';

import { useState } from 'react';
import { photoError, photoFormats } from '@/lib/photo-policy';

export function usePhotoUpload(
  count: number,
  setImages: React.Dispatch<React.SetStateAction<string[]>>,
  setError: (message: string) => void,
) {
  const [uploading, setUploading] = useState(false);

  function handleImageUpload() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = Object.keys(photoFormats).join(',');
    input.multiple = true;
    input.onchange = async () => {
      const files = Array.from(input.files ?? []);
      if (files.length + count > 8) {
        setError(`Choose up to ${8 - count} more photos.`);
        return;
      }
      const invalid = files.map(photoError).find(Boolean);
      if (invalid) return setError(invalid);
      setUploading(true);
      setError('');
      try {
        // Keep completed uploads if another file fails and limit memory on mobile.
        for (const file of files) {
          const body = new FormData();
          body.append('file', file);
          const res = await fetch('/api/upload', { method: 'POST', body });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.url) throw new Error(data.error || 'Image upload failed.');
          setImages(prev => [...prev, data.url]);
        }
      } catch (error) {
        setError(error instanceof Error ? error.message : 'Image upload failed.');
      } finally {
        setUploading(false);
      }
    };
    input.click();
  }
  return { uploading, handleImageUpload };
}
