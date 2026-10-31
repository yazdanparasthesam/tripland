import React, { useRef, useState } from "react";
import { Camera, ImagePlus, MessageCircle, Send, Trash2, ExternalLink } from "lucide-react";

const MAX_FILE_BYTES = 500 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Build a device-local storage key for the selected coordinate, rounded to about 11 metres. */
function storageKey(point) {
  return `tripland-place-v1:${point.lat.toFixed(4)},${point.lng.toFixed(4)}`;
}

/** Read saved local photos and comments; malformed or unavailable storage starts empty. */
function readEntries(key) {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "{}");
    return {
      photos: Array.isArray(stored.photos) ? stored.photos : [],
      comments: Array.isArray(stored.comments) ? stored.comments : [],
    };
  } catch {
    return { photos: [], comments: [] };
  }
}

/** Show device-local photos and notes for a map point or destination centre. */
export function PlaceCommunity({ point, destination, selected, author }) {
  const key = storageKey(point);
  const [entries, setEntries] = useState(() => readEntries(key));
  const entriesRef = useRef(entries);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const fileRef = useRef(null);

  /** Commit only after localStorage accepts the update, preserving state on quota errors. */
  function persist(next) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      entriesRef.current = next;
      setEntries(next);
      setError("");
      return true;
    } catch {
      setError("ذخیره ممکن نشد؛ فضای مرورگر کافی نیست یا ذخیره محلی غیرفعال است.");
      return false;
    }
  }

  /** Validate and read one user-selected image without uploading it to the server. */
  function addPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("فقط تصویر JPG، PNG یا WebP پشتیبانی می‌شود.");
      return;
    }
    if (file.size > MAX_FILE_BYTES || !file.size) {
      setError("حجم هر تصویر باید بیشتر از صفر و حداکثر ۵۰۰ کیلوبایت باشد.");
      return;
    }
    if (entries.photos.length >= 5) {
      setError("برای هر نقطه حداکثر ۵ تصویر در این مرورگر ذخیره می‌شود.");
      return;
    }
    setReading(true);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        const current = entriesRef.current;
        persist({ ...current, photos: [...current.photos, { id: crypto.randomUUID(), url: reader.result }] });
      }
      setReading(false);
    };
    reader.onerror = () => { setReading(false); setError("خواندن تصویر ممکن نشد."); };
    reader.readAsDataURL(file);
  }

  /** Save a non-empty text comment to this point on the current browser. */
  function addComment(event) {
    event.preventDefault();
    const text = comment.trim();
    if (!text) { setError("لطفاً نظر خود را بنویسید."); return; }
    if (entries.comments.length >= 50) { setError("حداکثر ۵۰ نظر برای هر نقطه ذخیره می‌شود."); return; }
    const next = { ...entries, comments: [{ id: crypto.randomUUID(), text, author: author || "شما", date: new Date().toLocaleDateString("fa-IR") }, ...entries.comments] };
    if (persist(next)) setComment("");
  }

  return <section className="place-discovery" aria-labelledby="place-discovery-title">
    <div className="place-discovery-title"><div><span className="eyebrow">خاطره‌های سفر شما</span><h2 id="place-discovery-title">تصاویر و نظرهای مکان</h2></div><Camera size={20}/></div>
    <p className="community-description">{selected ? `نقطه انتخاب‌شده روی نقشه (${point.lat.toFixed(4)}، ${point.lng.toFixed(4)})` : `مرکز ${destination} · برای انتخاب مکان دیگر روی نقشه کلیک کنید`}</p>
    <p className="community-privacy">عکس‌ها و نظرهای این بخش فقط در همین مرورگر ذخیره می‌شوند؛ عمومی نیستند و از نشان دریافت نشده‌اند.</p>
    <div className="community-columns">
      <div className="community-block"><div className="community-heading"><h3><Camera size={17}/> تصاویر مکان <span>{entries.photos.length}</span></h3><button type="button" className="community-add" disabled={reading} onClick={() => fileRef.current?.click()}><ImagePlus size={15}/> افزودن تصویر</button></div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={addPhoto} className="visually-hidden" aria-label="انتخاب تصویر مکان"/>
        {entries.photos.length ? <div className="community-gallery">{entries.photos.map((photo, index) => <figure key={photo.id}><img src={photo.url} alt={`تصویر شخصی ${index + 1} از مکان`}/><button type="button" className="photo-delete" aria-label={`حذف تصویر ${index + 1}`} onClick={() => persist({ ...entries, photos: entries.photos.filter((item) => item.id !== photo.id) })}><Trash2 size={15}/></button></figure>)}</div> : <div className="community-empty"><ImagePlus size={24}/><strong>هنوز تصویری اضافه نشده</strong><span>JPG، PNG یا WebP · حداکثر ۵۰۰ کیلوبایت</span></div>}
      </div>
      <div className="community-block"><div className="community-heading"><h3><MessageCircle size={17}/> نظرهای شما <span>{entries.comments.length}</span></h3></div>
        <form className="comment-form" onSubmit={addComment}><label htmlFor="place-comment">تجربه خود را بنویسید</label><textarea id="place-comment" value={comment} maxLength={500} onChange={(event) => setComment(event.target.value)} placeholder="از این مکان چه خاطره‌ای دارید؟"/><div><small>{comment.length} / ۵۰۰</small><button type="submit" className="primary"><Send size={14}/> ثبت نظر</button></div></form>
        {entries.comments.length ? <div className="community-comments">{entries.comments.map((item) => <article key={item.id}><div><strong>{item.author}</strong><small>{item.date}</small><button type="button" aria-label="حذف نظر" onClick={() => persist({ ...entries, comments: entries.comments.filter((entry) => entry.id !== item.id) })}><Trash2 size={14}/></button></div><p>{item.text}</p></article>)}</div> : <p className="community-no-comments">هنوز نظری برای این نقطه ننوشته‌اید.</p>}
      </div>
    </div>
    {error && <p role="alert" className="account-error community-error">{error}</p>}
    <a className="community-source" href={`https://nshn.ir/?lat=${point.lat}&lng=${point.lng}`} target="_blank" rel="noopener noreferrer">مشاهده این نقطه در نشان <ExternalLink size={13}/></a>
  </section>;
}
