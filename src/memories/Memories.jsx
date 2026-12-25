import React, { useEffect, useRef, useState } from 'react';
import diary from './diary';
import './memories.css';

// every image in ./photos appears in the album, in filename order
const photos = Object.entries(import.meta.glob('./photos/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG}', { eager: true, import: 'default' }))
  .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
  .map(([, url]) => url);

export default function Memories({ type, onClose }) {
  const ref = useRef(null);
  const [page, setPage] = useState(0);
  useEffect(() => { if (!ref.current.open) ref.current.showModal(); }, []);

  const album = type === 'album';
  const total = album ? photos.length : diary.length + 1;
  const turn = (step) => { if (total) setPage((p) => (p + step + total) % total); };
  const entry = diary[page - 1];
  let content;
  if (album) {
    content = <>
      <h2>Memories</h2>
      {total ? <img src={photos[page]} alt={`Photo ${page + 1} of ${total}`} /> : <p>Add photos to src/memories/photos, then reload.</p>}
    </>;
  } else if (page === 0) {
    content = <div><h2>Diary</h2><p>Manish &amp; Shikha</p></div>;
  } else {
    content = <article><h3>{entry.title}</h3><p>{entry.text}</p><footer>{entry.from}</footer></article>;
  }

  return <dialog ref={ref} className={`memory ${type}`} aria-label={album ? 'Memories' : 'Diary'} onClose={onClose}
    onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}
    onKeyDown={(e) => { if (e.key === 'ArrowRight') turn(1); if (e.key === 'ArrowLeft') turn(-1); }}>
    <div className="sheet">
      <button type="button" className="close" aria-label="Close" onClick={() => ref.current.close()}>×</button>
      {content}
      {total > 1 && <div className="turn">
        <button type="button" onClick={() => turn(-1)}>Previous</button>
        <span>{page + 1} / {total}</span>
        <button type="button" onClick={() => turn(1)}>{!album && page === 0 ? 'Open diary' : 'Next'}</button>
      </div>}
    </div>
  </dialog>;
}
