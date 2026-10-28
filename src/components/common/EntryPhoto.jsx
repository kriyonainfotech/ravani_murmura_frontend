import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Camera, Trash2 } from 'lucide-react';
import { isSuperAdmin } from '../../utils/sessionGuard';

const API = import.meta.env.VITE_API_URL;

// Phone photos are several MB: shrink to max 1280px JPEG before upload
export const compressPhoto = (file) => new Promise((resolve, reject) => {
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    const max = 1280;
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    resolve(canvas.toDataURL('image/jpeg', 0.7));
  };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Not a photo')); };
  img.src = url;
});

// Optional photo proof on a waste / difference entry
const EntryPhoto = ({ entryId, hasPhoto }) => {
  const [photo, setPhoto] = useState('');
  const [by, setBy] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    setPhoto(''); setBy('');
    if (!entryId || !hasPhoto) return;
    axios.get(`${API}/loss/entries/${entryId}/photo`)
      .then(res => { setPhoto(res.data.photo || ''); setBy(res.data.photoBy || ''); })
      .catch(() => {});
  }, [entryId, hasPhoto]);

  const save = async (data) => {
    setBusy(true);
    try {
      const res = await axios.put(`${API}/loss/entries/${entryId}/photo`, { photo: data });
      setPhoto(res.data.photo || '');
      setBy(data ? (JSON.parse(localStorage.getItem('user') || '{}').name || '') : '');
    } catch (err) {
      alert(err.response?.data?.message || 'Could not save the photo');
    }
    setBusy(false);
  };

  const onPick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      await save(await compressPhoto(file));
    } catch {
      alert('Please choose a photo (JPG / PNG)');
    }
  };

  return (
    <div className="entry-photo">
      <p className="detail-label">Photo</p>
      {photo ? (
        <a href={photo} target="_blank" rel="noreferrer" title="Open full size">
          <img src={photo} alt="Loss proof" className="entry-photo-img" />
        </a>
      ) : (
        <p className="text-muted" style={{ margin: '2px 0 6px' }}>No photo</p>
      )}
      {by && <p className="cell-sub">Added by {by}</p>}
      <div className="action-group" style={{ justifyContent: 'flex-start', marginTop: 6 }}>
        <input ref={inputRef} type="file" accept="image/*" capture="environment" hidden onChange={onPick} />
        <button type="button" className="btn-secondary btn-sm" disabled={busy} onClick={() => inputRef.current?.click()}>
          <Camera size={14} /> {busy ? 'Saving...' : photo ? 'Change photo' : 'Add photo'}
        </button>
        {photo && isSuperAdmin() && (
          <button type="button" className="btn-secondary btn-sm" disabled={busy} onClick={() => window.confirm('Remove this photo?') && save('')}>
            <Trash2 size={14} /> Remove
          </button>
        )}
      </div>
    </div>
  );
};

export default EntryPhoto;
