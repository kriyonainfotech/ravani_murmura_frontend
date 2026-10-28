import React, { useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { compressPhoto } from './EntryPhoto';

// Optional photo for a waste / difference entry. value = JPEG data URL or ''.
const PhotoPicker = ({ value, onChange }) => {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const onPick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      onChange(await compressPhoto(file));
    } catch {
      alert('Please choose a photo');
    }
    setBusy(false);
  };

  return (
    <div className="photo-picker">
      <input ref={inputRef} type="file" accept="image/*" capture="environment" hidden onChange={onPick} />
      {value ? (
        <span className="photo-picker-thumb">
          <img src={value} alt="" />
          <button type="button" onClick={() => onChange('')} title="Remove photo"><X size={12} /></button>
        </span>
      ) : (
        <button type="button" className="btn-secondary btn-sm" disabled={busy} onClick={() => inputRef.current?.click()}>
          <Camera size={14} /> {busy ? '...' : 'Photo (optional)'}
        </button>
      )}
    </div>
  );
};

export default PhotoPicker;
