import React, { useState, useEffect } from 'react';
import {
  collection,
  addDoc,
  getDoc,
  getDocs,
  doc,
  query,
  where,
  onSnapshot,
  updateDoc,
  deleteDoc,
  serverTimestamp
} from 'firebase/firestore';
import { signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { db, auth, googleProvider } from './firebase';
import {
  BookOpen,
  PenTool,
  ChevronLeft,
  ChevronRight,
  Camera,
  Lock,
  Share2,
  Trash2,
  Edit3,
  LogOut,
  PlusCircle,
  Copy,
  KeyRound,
  Plus,
  X,
  User
} from 'lucide-react';
import './App.css';

const PAGE_COLORS = ['#fff0f6', '#fefce8', '#f0f9ff', '#f0fdf4', '#faf5ff'];
const INK_COLORS = ['#18181b', '#be185d', '#1d4ed8', '#15803d', '#6d28d9'];

const STICKER_PACK = [
  '⚡', '🍥', '🏴‍☠️', '🤞', '⚔️', '🐉', '👾', '🎭', '🦑', '🫰',
  '🍜', '🌸', '🦋', '🎧', '🧸', '💖', '🌙', '🔥', '👑', '✨'
];

const AVATARS = ['✨', '🎧', '🧸', '😎', '🌸', '🦋'];

const EMPTY_FORM = {
  name: '',
  nickname: '',
  birthday: '',
  favColor: '',
  favHoliday: '',
  favAnimal: '',
  favFood: '',
  favRestaurant: '',
  favSmell: '',
  favSound: '',
  favWord: '',
  favCelebrity: '',
  favSubject: '',
  favWebsite: '',
  favBook: '',
  favShow: '',
  favMovie: '',
  favCharacter: '',
  favGame: '',
  favSport: '',
  favHobby: '',
  song1: '',
  song2: '',
  song3: '',
  lifeThemeSong: '',
  songCantStand: '',
  goodAt1: '',
  goodAt2: '',
  goodAt3: '',
  secretTalent: '',
  wishGoodAt: '',
  beforeAge: '',
  bucket1: '',
  bucket2: '',
  bucket3: '',
  bucket4: '',
  bucket5: '',
  neverDo1: '',
  neverDo2: '',
  neverDo3: '',
  doTogether: '',
  favTeacher: '',
  favSchoolMemory: '',
  secretMessage: '',
  customFields: [{ prompt: '', answer: '' }],
  pageColor: '#fff0f6',
  inkColor: '#18181b',
  avatar: '✨',
  photo: '',
  stickers: ['⚡', '🫰']
};

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);

  // 'auth' | 'dashboard' | 'cover' | 'read' | 'write'
  const [view, setView] = useState('auth');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);

  // Custom Profile (No Gmail Name or Gmail Photo used)
  const [customProfileName, setCustomProfileName] = useState('');
  const [customProfilePhoto, setCustomProfilePhoto] = useState('');

  // User's slambooks
  const [myBooks, setMyBooks] = useState([]);
  const [newBookTitle, setNewBookTitle] = useState('');
  const [newBookSecret, setNewBookSecret] = useState('');

  // Active Slambook & entries
  const [activeBook, setActiveBook] = useState(null);
  const [entries, setEntries] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Secret Key unlock state
  const [enteredSecret, setEnteredSecret] = useState('');
  const [isBookUnlocked, setIsBookUnlocked] = useState(false);
  const [secretError, setSecretError] = useState('');

  // Owner edit state
  const [editingEntryId, setEditingEntryId] = useState(null);

  // Entry Form state
  const [formData, setFormData] = useState(EMPTY_FORM);

  // 1. Auth & Shared URL (?book=ID)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedBookId = params.get('book');

    if (sharedBookId) {
      loadBookById(sharedBookId);
    }

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthChecking(false);

      if (user) {
        const savedName = localStorage.getItem(`slam_name_${user.uid}`) || '';
        const savedPhoto = localStorage.getItem(`slam_photo_${user.uid}`) || '';
        setCustomProfileName(savedName);
        setCustomProfilePhoto(savedPhoto);
      } else {
        setCustomProfileName('');
        setCustomProfilePhoto('');
      }

      if (!sharedBookId) {
        setView(user ? 'dashboard' : 'auth');
      }
    });

    return () => unsubAuth();
  }, []);

  // 2. Fetch logged-in user's slambooks
  useEffect(() => {
    if (!currentUser) {
      setMyBooks([]);
      return;
    }
    const q = query(
      collection(db, 'slambooks'),
      where('ownerUid', '==', currentUser.uid)
    );
    const unsub = onSnapshot(q, (snap) => {
      setMyBooks(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [currentUser]);

  // 3. Fetch active book pages
  useEffect(() => {
    if (!activeBook?.id) {
      setEntries([]);
      return;
    }
    const q = query(
      collection(db, 'slambookEntries'),
      where('bookId', '==', activeBook.id)
    );
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
      setEntries(list);
    });
    return () => unsub();
  }, [activeBook]);

  const loadBookById = async (bookId) => {
    setLoading(true);
    try {
      const snap = await getDoc(doc(db, 'slambooks', bookId));
      if (snap.exists()) {
        setActiveBook({ id: snap.id, ...snap.data() });
        setCurrentIndex(0);
        setIsBookUnlocked(false);
        setEnteredSecret('');
        setSecretError('');
        setView('cover');
      } else {
        alert('This Slambook link is invalid or deleted!');
        setView(auth.currentUser ? 'dashboard' : 'auth');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError('');
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user && !activeBook) {
        setView('dashboard');
      }
    } catch (err) {
      console.error(err);
      setAuthError(`Google Sign-In failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setActiveBook(null);
    setIsBookUnlocked(false);
    window.history.replaceState({}, '', window.location.pathname);
    setView('auth');
  };

  const handleProfileNameChange = (val) => {
    setCustomProfileName(val);
    if (currentUser) {
      localStorage.setItem(`slam_name_${currentUser.uid}`, val);
    }
  };

  const handleProfilePhotoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSize = 200;
        let width = img.width;
        let height = img.height;
        if (width > height && width > maxSize) {
          height *= maxSize / width;
          width = maxSize;
        } else if (height > maxSize) {
          width *= maxSize / height;
          height = maxSize;
        }
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.75);
        setCustomProfilePhoto(dataUrl);
        if (currentUser) {
          localStorage.setItem(`slam_photo_${currentUser.uid}`, dataUrl);
        }
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveProfilePhoto = () => {
    setCustomProfilePhoto('');
    if (currentUser) {
      localStorage.removeItem(`slam_photo_${currentUser.uid}`);
    }
  };

  const handleCreateBook = async (e) => {
    e.preventDefault();
    if (!newBookTitle.trim() || !newBookSecret.trim()) {
      return alert('Both Slambook title and Secret Key are required!');
    }
    const creatorLabel = customProfileName.trim() || 'Creator';
    const formattedTitle = newBookTitle.trim().toUpperCase();
    setLoading(true);
    try {
      const docRef = await addDoc(collection(db, 'slambooks'), {
        title: formattedTitle,
        secretKey: newBookSecret.trim(),
        ownerUid: currentUser.uid,
        ownerName: creatorLabel,
        createdAt: serverTimestamp()
      });

      const created = {
        id: docRef.id,
        title: formattedTitle,
        secretKey: newBookSecret.trim(),
        ownerUid: currentUser.uid,
        ownerName: creatorLabel
      };

      setNewBookTitle('');
      setNewBookSecret('');
      setActiveBook(created);
      setView('cover');
    } catch (err) {
      console.error(err);
      alert(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteBook = async (book) => {
    if (
      !window.confirm(`Delete "${book.title}" and all its pages permanently?`)
    ) {
      return;
    }
    setLoading(true);
    try {
      const entriesSnap = await getDocs(
        query(
          collection(db, 'slambookEntries'),
          where('bookId', '==', book.id)
        )
      );
      for (const d of entriesSnap.docs) {
        await deleteDoc(doc(db, 'slambookEntries', d.id));
      }
      await deleteDoc(doc(db, 'slambooks', book.id));
      if (activeBook?.id === book.id) {
        setActiveBook(null);
      }
    } catch (err) {
      console.error(err);
      alert(`Delete error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const getShareUrl = (bookId) =>
    `${window.location.origin}${window.location.pathname}?book=${bookId}`;

  const shareOnWhatsApp = (book) => {
    const link = getShareUrl(book.id);
    const text = `Hey! Check out my digital Slambook *"${book.title.toUpperCase()}"* ✨\nLink: ${link}\n(DM me for the Secret Key to unlock & fill a page!)`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const shareOnFacebook = (book) => {
    const link = getShareUrl(book.id);
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`,
      '_blank'
    );
  };

  const copyForInstagram = (book) => {
    const link = getShareUrl(book.id);
    navigator.clipboard.writeText(
      `Fill a page in my Slambook "${book.title.toUpperCase()}" ✨ ${link}`
    );
    alert('Link copied! Now paste it in your Instagram Story, Bio, or DM 💖');
  };

  const isOwner =
    currentUser && activeBook && currentUser.uid === activeBook.ownerUid;

  const handleVerifySecret = (e) => {
    e.preventDefault();
    if (enteredSecret.trim() === activeBook.secretKey) {
      setIsBookUnlocked(true);
      setSecretError('');
    } else {
      setSecretError('Wrong Secret Key! Ask the Slambook owner for the correct key.');
    }
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSize = 280;
        let width = img.width;
        let height = img.height;
        if (width > height && width > maxSize) {
          height *= maxSize / width;
          width = maxSize;
        } else if (height > maxSize) {
          width *= maxSize / height;
          height = maxSize;
        }
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        setFormData((prev) => ({
          ...prev,
          photo: canvas.toDataURL('image/jpeg', 0.75)
        }));
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const toggleSticker = (st) => {
    setFormData((prev) => {
      const exists = prev.stickers.includes(st);
      return {
        ...prev,
        stickers: exists
          ? prev.stickers.filter((s) => s !== st)
          : [...prev.stickers, st].slice(0, 8)
      };
    });
  };

  const handleAddCustomField = () => {
    setFormData((prev) => ({
      ...prev,
      customFields: [...prev.customFields, { prompt: '', answer: '' }]
    }));
  };

  const handleRemoveCustomField = (index) => {
    setFormData((prev) => ({
      ...prev,
      customFields: prev.customFields.filter((_, idx) => idx !== index)
    }));
  };

  const handleCustomFieldChange = (index, key, value) => {
    setFormData((prev) => {
      const updated = prev.customFields.map((item, idx) =>
        idx === index ? { ...item, [key]: value } : item
      );
      return { ...prev, customFields: updated };
    });
  };

  const resetEntryForm = () => {
    setEditingEntryId(null);
    setFormData({
      ...EMPTY_FORM,
      customFields: [{ prompt: '', answer: '' }],
      stickers: ['⚡', '🫰']
    });
  };

  const handleSaveEntry = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) return alert('Your name is required!');

    const cleanedCustomFields = (formData.customFields || []).filter(
      (cf) => cf.prompt.trim() || cf.answer.trim()
    );

    const payload = {
      ...formData,
      customFields: cleanedCustomFields
    };

    setLoading(true);
    try {
      if (editingEntryId && isOwner) {
        await updateDoc(doc(db, 'slambookEntries', editingEntryId), payload);
        alert('Page updated! ✨');
      } else {
        await addDoc(collection(db, 'slambookEntries'), {
          ...payload,
          bookId: activeBook.id,
          createdAtMs: Date.now()
        });
        setCurrentIndex(entries.length);
      }
      resetEntryForm();
      setView('read');
    } catch (err) {
      console.error(err);
      alert(`Save error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleEditEntry = (entry) => {
    if (!isOwner) return;
    setEditingEntryId(entry.id);

    const existingCustom =
      entry.customFields && entry.customFields.length > 0
        ? entry.customFields
        : entry.customPrompt || entry.customAnswer
        ? [{ prompt: entry.customPrompt || '', answer: entry.customAnswer || '' }]
        : [{ prompt: '', answer: '' }];

    setFormData({
      ...EMPTY_FORM,
      ...entry,
      favSchoolMemory: entry.favSchoolMemory || entry.bestMemory || '',
      customFields: existingCustom,
      stickers: entry.stickers || ['⚡', '🫰']
    });
    setView('write');
  };

  const handleDeleteEntry = async (entryId) => {
    if (!isOwner) return;
    if (!window.confirm('Delete this slambook page permanently?')) return;
    try {
      await deleteDoc(doc(db, 'slambookEntries', entryId));
      setCurrentIndex((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error(err);
      alert(`Delete error: ${err.message}`);
    }
  };

  const activeEntry = entries[currentIndex] || entries[0];

  const renderSecretKeyGate = (purposeText) => (
    <div className="glass-card secret-gate">
      <div className="lock-badge">
        <KeyRound size={30} color="#ec4899" />
      </div>
      <h2 className="genz-heading">Private Slambook 🔒</h2>
      <p className="sub-text">
        Only <b>{activeBook.ownerName}</b>&apos;s Cover Page is public. Enter the{' '}
        <b>Secret Key</b> to {purposeText}:
      </p>

      {secretError && <div className="error-banner">{secretError}</div>}

      <form onSubmit={handleVerifySecret} className="secret-form-row">
        <input
          required
          type="password"
          placeholder="Enter Secret Key..."
          value={enteredSecret}
          onChange={(e) => setEnteredSecret(e.target.value)}
          className="genz-input"
        />
        <button type="submit" className="genz-btn pink">
          <Lock size={16} /> Unlock Now
        </button>
      </form>
    </div>
  );

  const getFilledFavorites = (entry) =>
    [
      { label: 'Color', val: entry.favColor },
      { label: 'Holiday', val: entry.favHoliday },
      { label: 'Animal', val: entry.favAnimal },
      { label: 'Food', val: entry.favFood },
      { label: 'Restaurant', val: entry.favRestaurant },
      { label: 'Smell', val: entry.favSmell },
      { label: 'Sound', val: entry.favSound },
      { label: 'Word', val: entry.favWord },
      { label: 'Celebrity', val: entry.favCelebrity },
      { label: 'Subject', val: entry.favSubject },
      { label: 'Website', val: entry.favWebsite },
      { label: 'Book', val: entry.favBook },
      { label: 'TV Show', val: entry.favShow },
      { label: 'Movie', val: entry.favMovie },
      { label: 'Character', val: entry.favCharacter },
      { label: 'Game', val: entry.favGame },
      { label: 'Sport', val: entry.favSport },
      { label: 'Hobby', val: entry.favHobby }
    ].filter((item) => item.val && item.val.trim());

  if (authChecking) {
    return (
      <div className="app-wrapper" style={{ marginTop: '100px' }}>
        <div className="glass-card" style={{ textAlign: 'center' }}>
          <h2 className="genz-heading">Loading My Slambook... ✨</h2>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* FULL-SCREEN SCENIC BACKDROP: CLOUDS + REALISTIC BIRDS + MINI ANIME + SWAYING GRASS & FLOWERS */}
      <div className="anime-universe" aria-hidden="true">
        <div className="ambient-glow glow-1" />
        <div className="ambient-glow glow-2" />

        {/* --- 4 REALISTIC DRIFTING CLOUDS --- */}
        <div className="sky-cloud cloud-1">
          <svg viewBox="0 0 240 90">
            <path
              d="M40,72 Q15,72 15,52 Q15,34 36,32 Q45,10 74,12 Q98,2 122,18 Q145,8 168,24 Q195,22 205,44 Q225,48 220,66 Q216,74 195,72 Z"
              fill="rgba(255,255,255,0.88)"
            />
          </svg>
        </div>

        <div className="sky-cloud cloud-2">
          <svg viewBox="0 0 260 95">
            <path
              d="M45,76 Q18,76 18,54 Q18,36 42,34 Q55,10 88,14 Q115,4 142,20 Q170,12 190,30 Q222,28 232,50 Q248,56 240,72 Q232,78 210,76 Z"
              fill="rgba(255,255,255,0.82)"
            />
          </svg>
        </div>

        <div className="sky-cloud cloud-3">
          <svg viewBox="0 0 220 85">
            <path
              d="M35,68 Q12,68 14,48 Q16,32 36,30 Q48,12 76,16 Q102,6 124,22 Q150,16 168,32 Q196,32 202,52 Q206,68 184,68 Z"
              fill="rgba(255,255,255,0.75)"
            />
          </svg>
        </div>

        <div className="sky-cloud cloud-4">
          <svg viewBox="0 0 240 90">
            <path
              d="M40,72 Q15,72 15,52 Q15,34 36,32 Q45,10 74,12 Q98,2 122,18 Q145,8 168,24 Q195,22 205,44 Q225,48 220,66 Q216,74 195,72 Z"
              fill="rgba(255,255,255,0.7)"
            />
          </svg>
        </div>

        {/* --- 4 REALISTIC FLAPPING BIRDS --- */}
        <div className="realistic-bird bird-1">
          <svg viewBox="0 0 100 50">
            <ellipse cx="52" cy="28" rx="14" ry="5" fill="#334155" />
            <polygon points="65,26 74,28 65,30" fill="#f59e0b" />
            <polygon points="39,27 28,23 31,28 27,32" fill="#1e293b" />
            <path className="bird-wing-back" d="M48,26 Q38,8 24,14 Q36,20 44,27 Z" fill="#64748b" />
            <path className="bird-wing-front" d="M52,27 Q44,6 28,12 Q40,20 48,28 Z" fill="#1e293b" />
          </svg>
        </div>

        <div className="realistic-bird bird-2">
          <svg viewBox="0 0 100 50">
            <ellipse cx="52" cy="28" rx="13" ry="4.5" fill="#475569" />
            <polygon points="64,26 72,28 64,30" fill="#f59e0b" />
            <polygon points="39,27 29,23 32,28 28,32" fill="#334155" />
            <path className="bird-wing-back" d="M48,26 Q38,8 24,14 Q36,20 44,27 Z" fill="#94a3b8" />
            <path className="bird-wing-front" d="M52,27 Q44,6 28,12 Q40,20 48,28 Z" fill="#334155" />
          </svg>
        </div>

        <div className="realistic-bird bird-3">
          <svg viewBox="0 0 100 50">
            <ellipse cx="52" cy="28" rx="14" ry="5" fill="#0284c7" />
            <polygon points="65,26 74,28 65,30" fill="#f59e0b" />
            <polygon points="39,27 28,23 31,28 27,32" fill="#0369a1" />
            <path className="bird-wing-back" d="M48,26 Q38,8 24,14 Q36,20 44,27 Z" fill="#7dd3fc" />
            <path className="bird-wing-front" d="M52,27 Q44,6 28,12 Q40,20 48,28 Z" fill="#0284c7" />
          </svg>
        </div>

        <div className="realistic-bird bird-4">
          <svg viewBox="0 0 100 50">
            <ellipse cx="52" cy="28" rx="12" ry="4.2" fill="#334155" />
            <polygon points="63,26 71,28 63,30" fill="#f59e0b" />
            <polygon points="40,27 30,24 33,28 29,31" fill="#1e293b" />
            <path className="bird-wing-back" d="M48,26 Q38,8 24,14 Q36,20 44,27 Z" fill="#64748b" />
            <path className="bird-wing-front" d="M52,27 Q44,6 28,12 Q40,20 48,28 Z" fill="#1e293b" />
          </svg>
        </div>

        {/* --- 8 MINIATURE CHIBI ANIME CHARACTERS WITH RANDOM ROAMING --- */}
        {/* 1. MINI CHIBI GOKU */}
        <div className="mini-chibi chibi-goku">
          <svg viewBox="0 0 260 120">
            <defs>
              <linearGradient id="miniKame" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="30%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
              </linearGradient>
            </defs>
            <circle className="chibi-aura" cx="56" cy="62" r="42" fill="rgba(250,204,21,0.28)" />
            <rect x="42" y="72" width="28" height="24" rx="10" fill="#f97316" stroke="#1e293b" strokeWidth="2" />
            <rect x="42" y="83" width="28" height="5" fill="#2563eb" />
            <circle cx="56" cy="52" r="22" fill="#fed7aa" stroke="#1e293b" strokeWidth="2" />
            <path
              d="M32,46 L20,26 L38,34 L36,14 L52,28 L60,10 L68,28 L84,16 L76,36 L94,28 L80,46 Z"
              fill="#facc15"
              stroke="#1e293b"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <ellipse cx="48" cy="54" rx="3.2" ry="4.5" fill="#0f172a" />
            <circle cx="47" cy="52.5" r="1.3" fill="#ffffff" />
            <ellipse cx="64" cy="54" rx="3.2" ry="4.5" fill="#0f172a" />
            <circle cx="63" cy="52.5" r="1.3" fill="#ffffff" />
            <ellipse cx="42" cy="59" rx="3.5" ry="2" fill="#fb7185" opacity="0.7" />
            <ellipse cx="70" cy="59" rx="3.5" ry="2" fill="#fb7185" opacity="0.7" />
            <path d="M53,61 Q56,64 59,61" fill="none" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="76" cy="78" r="5" fill="#fed7aa" stroke="#1e293b" strokeWidth="1.8" />
            <circle className="kame-orb" cx="90" cy="78" r="10" fill="#38bdf8" />
            <rect className="kame-beam" x="92" y="69" width="160" height="18" rx="9" fill="url(#miniKame)" />
          </svg>
        </div>

        {/* 2. MINI CHIBI NARUTO */}
        <div className="mini-chibi chibi-naruto">
          <svg viewBox="0 0 150 120">
            <rect x="44" y="72" width="28" height="25" rx="10" fill="#f97316" stroke="#1e293b" strokeWidth="2" />
            <path d="M44,72 L72,72 L72,80 L44,80 Z" fill="#1e293b" />
            <circle cx="58" cy="52" r="22" fill="#fed7aa" stroke="#1e293b" strokeWidth="2" />
            <path d="M35,44 L26,28 L44,34 L54,18 L64,34 L78,20 L76,36 L90,30 L80,45 Z" fill="#facc15" stroke="#1e293b" strokeWidth="2" />
            <rect x="37" y="41" width="42" height="8" rx="3" fill="#1e293b" />
            <rect x="49" y="42" width="18" height="6" rx="1" fill="#cbd5e1" />
            <ellipse cx="50" cy="55" rx="3" ry="4.2" fill="#0f172a" />
            <circle cx="49" cy="53.5" r="1.2" fill="#ffffff" />
            <ellipse cx="66" cy="55" rx="3" ry="4.2" fill="#0f172a" />
            <circle cx="65" cy="53.5" r="1.2" fill="#ffffff" />
            <path d="M41,56 L45,56 M41,59 L45,59 M71,56 L75,56 M71,59 L75,59" stroke="#9a3412" strokeWidth="1.4" />
            <path d="M54,62 Q58,66 62,62" fill="none" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
            <g className="rasengan-spin">
              <circle cx="96" cy="76" r="15" fill="rgba(96,165,250,0.45)" />
              <circle cx="96" cy="76" r="9" fill="#38bdf8" stroke="#ffffff" strokeWidth="2" />
            </g>
          </svg>
        </div>

        {/* 3. MINI CHIBI LUFFY */}
        <div className="mini-chibi chibi-luffy">
          <svg viewBox="0 0 210 120">
            <rect x="42" y="72" width="28" height="24" rx="9" fill="#ef4444" stroke="#1e293b" strokeWidth="2" />
            <rect x="42" y="89" width="28" height="5" fill="#facc15" />
            <circle cx="56" cy="52" r="21" fill="#fed7aa" stroke="#1e293b" strokeWidth="2" />
            <ellipse cx="56" cy="37" rx="34" ry="8" fill="#eab308" stroke="#1e293b" strokeWidth="2" />
            <path d="M36,37 Q56,16 76,37 Z" fill="#facc15" stroke="#1e293b" strokeWidth="2" />
            <rect x="37" y="32" width="38" height="4" fill="#dc2626" />
            <ellipse cx="48" cy="52" rx="3" ry="4" fill="#0f172a" />
            <circle cx="47" cy="50.5" r="1.2" fill="#ffffff" />
            <ellipse cx="64" cy="52" rx="3" ry="4" fill="#0f172a" />
            <circle cx="63" cy="50.5" r="1.2" fill="#ffffff" />
            <path d="M47,60 Q56,69 65,60 Z" fill="#ffffff" stroke="#1e293b" strokeWidth="1.6" />
            <rect className="luffy-stretch" x="70" y="77" width="95" height="7" rx="3.5" fill="#fed7aa" stroke="#1e293b" strokeWidth="1.8" />
            <circle className="luffy-fist" cx="168" cy="80.5" r="9" fill="#fed7aa" stroke="#1e293b" strokeWidth="2" />
          </svg>
        </div>

        {/* 4. MINI CHIBI GOJO */}
        <div className="mini-chibi chibi-gojo">
          <svg viewBox="0 0 160 125">
            <rect x="44" y="74" width="28" height="26" rx="10" fill="#18181b" stroke="#09090b" strokeWidth="2" />
            <circle cx="58" cy="53" r="22" fill="#ffedd5" stroke="#1e293b" strokeWidth="2" />
            <path d="M34,46 L24,28 L42,34 L50,14 L60,30 L70,14 L76,34 L92,28 L82,46 Z" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.8" />
            <rect x="36" y="45" width="44" height="12" rx="4" fill="#09090b" />
            <path d="M53,63 Q58,67 63,63" fill="none" stroke="#be123c" strokeWidth="2" strokeLinecap="round" />
            <g className="purple-pulse">
              <circle cx="112" cy="64" r="22" fill="rgba(168,85,247,0.35)" />
              <circle cx="112" cy="64" r="11" fill="#a855f7" stroke="#ffffff" strokeWidth="2" />
            </g>
          </svg>
        </div>

        {/* 5. MINI CHIBI PIKACHU */}
        <div className="mini-chibi chibi-pika">
          <svg viewBox="0 0 140 120">
            <path d="M46,44 L32,14 L56,36 Z" fill="#facc15" stroke="#1e293b" strokeWidth="2" />
            <path d="M38,24 L32,14 L44,21 Z" fill="#1e293b" />
            <path d="M82,44 L96,14 L72,36 Z" fill="#facc15" stroke="#1e293b" strokeWidth="2" />
            <path d="M90,24 L96,14 L84,21 Z" fill="#1e293b" />
            <ellipse cx="64" cy="68" rx="25" ry="27" fill="#facc15" stroke="#1e293b" strokeWidth="2" />
            <circle cx="54" cy="58" r="4" fill="#0f172a" />
            <circle cx="53" cy="56.5" r="1.5" fill="#ffffff" />
            <circle cx="74" cy="58" r="4" fill="#0f172a" />
            <circle cx="73" cy="56.5" r="1.5" fill="#ffffff" />
            <circle cx="47" cy="65" r="4.5" fill="#ef4444" />
            <circle cx="81" cy="65" r="4.5" fill="#ef4444" />
            <path d="M60,65 Q64,68 68,65" fill="none" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
            <polyline className="bolt-flash" points="96,42 112,52 100,58 118,72" fill="none" stroke="#eab308" strokeWidth="4" strokeLinecap="round" />
            <polyline className="bolt-flash" points="32,44 16,54 28,60 10,74" fill="none" stroke="#eab308" strokeWidth="4" strokeLinecap="round" />
          </svg>
        </div>

        {/* 6. MINI CHIBI TANJIRO */}
        <div className="mini-chibi chibi-tanjiro">
          <svg viewBox="0 0 175 120">
            <rect x="42" y="72" width="28" height="25" rx="9" fill="#10b981" stroke="#1e293b" strokeWidth="2" />
            <circle cx="56" cy="52" r="21" fill="#fed7aa" stroke="#1e293b" strokeWidth="2" />
            <path d="M35,46 L28,30 L45,35 L55,20 L65,35 L80,28 L75,46 Z" fill="#881337" stroke="#1e293b" strokeWidth="2" />
            <ellipse cx="48" cy="54" rx="3" ry="4" fill="#0f172a" />
            <circle cx="47" cy="52.5" r="1.2" fill="#ffffff" />
            <ellipse cx="64" cy="54" rx="3" ry="4" fill="#0f172a" />
            <circle cx="63" cy="52.5" r="1.2" fill="#ffffff" />
            <line x1="72" y1="78" x2="114" y2="52" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" />
            <path className="water-arc" d="M88,32 Q138,52 122,96" fill="none" stroke="#0ea5e9" strokeWidth="7" strokeLinecap="round" />
          </svg>
        </div>

        {/* 7. MINI CHIBI NEZUKO */}
        <div className="mini-chibi chibi-nezuko">
          <svg viewBox="0 0 130 120">
            <rect x="46" y="72" width="28" height="25" rx="10" fill="#f472b6" stroke="#1e293b" strokeWidth="2" />
            <circle cx="60" cy="52" r="21" fill="#ffedd5" stroke="#1e293b" strokeWidth="2" />
            <path d="M38,48 Q34,82 44,92 L76,92 Q86,82 82,48 Q60,30 38,48 Z" fill="#1e293b" />
            <circle cx="60" cy="53" r="19" fill="#ffedd5" />
            <ellipse cx="52" cy="53" rx="3.2" ry="4.4" fill="#db2777" />
            <circle cx="51" cy="51.5" r="1.3" fill="#ffffff" />
            <ellipse cx="68" cy="53" rx="3.2" ry="4.4" fill="#db2777" />
            <circle cx="67" cy="51.5" r="1.3" fill="#ffffff" />
            <rect x="52" y="61" width="16" height="5" rx="2.5" fill="#22c55e" stroke="#1e293b" strokeWidth="1.5" />
          </svg>
        </div>

        {/* 8. MINI CHIBI SAILOR STAR */}
        <div className="mini-chibi chibi-sailor">
          <svg viewBox="0 0 140 120">
            <rect x="44" y="72" width="26" height="24" rx="9" fill="#ec4899" stroke="#1e293b" strokeWidth="2" />
            <circle cx="57" cy="52" r="20" fill="#ffedd5" stroke="#1e293b" strokeWidth="2" />
            <circle cx="36" cy="40" r="8" fill="#facc15" stroke="#1e293b" strokeWidth="2" />
            <circle cx="78" cy="40" r="8" fill="#facc15" stroke="#1e293b" strokeWidth="2" />
            <path d="M37,48 Q57,28 77,48 Z" fill="#facc15" stroke="#1e293b" strokeWidth="2" />
            <ellipse cx="50" cy="54" rx="3" ry="4" fill="#2563eb" />
            <circle cx="49" cy="52.5" r="1.2" fill="#ffffff" />
            <ellipse cx="64" cy="54" rx="3" ry="4" fill="#2563eb" />
            <circle cx="63" cy="52.5" r="1.2" fill="#ffffff" />
            <line x1="72" y1="78" x2="98" y2="54" stroke="#f472b6" strokeWidth="3.5" strokeLinecap="round" />
            <circle className="rasengan-spin" cx="101" cy="51" r="8" fill="#fde047" stroke="#eab308" strokeWidth="1.5" />
          </svg>
        </div>

        {/* --- BOTTOM REALISTIC SWAYING GRASS & WIND-BLOWN FLOWERS --- */}
        <div className="nature-meadow">
          <svg
            viewBox="0 0 1440 175"
            preserveAspectRatio="none"
            className="meadow-svg"
          >
            <defs>
              <linearGradient id="grassBack" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4ade80" />
                <stop offset="100%" stopColor="#15803d" />
              </linearGradient>
              <linearGradient id="grassFront" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22c55e" />
                <stop offset="100%" stopColor="#14532d" />
              </linearGradient>
            </defs>

            {/* Rolling Ground Base */}
            <path
              d="M0,145 Q360,122 720,142 T1440,136 L1440,175 L0,175 Z"
              fill="#15803d"
            />

            {/* Back Grass Blades (Swaying slowly in wind) */}
            <g className="wind-sway-slow">
              <path
                d="M15,175 Q25,95 45,62 Q35,115 40,175 Z M65,175 Q52,85 32,50 Q62,105 85,175 Z M115,175 Q130,88 152,55 Q136,112 142,175 Z M185,175 Q172,92 155,60 Q182,110 205,175 Z M255,175 Q272,82 296,48 Q276,108 282,175 Z M330,175 Q315,95 298,64 Q326,115 352,175 Z M410,175 Q428,85 450,52 Q430,110 436,175 Z M485,175 Q470,92 452,58 Q480,112 505,175 Z M560,175 Q580,80 605,46 Q582,108 590,175 Z M640,175 Q625,90 608,56 Q635,112 662,175 Z M725,175 Q745,84 768,50 Q748,110 755,175 Z M805,175 Q790,94 772,62 Q800,115 828,175 Z M890,175 Q912,82 936,48 Q914,108 922,175 Z M975,175 Q960,92 942,58 Q970,112 998,175 Z M1060,175 Q1080,86 1105,52 Q1084,110 1092,175 Z M1145,175 Q1130,95 1112,62 Q1140,115 1168,175 Z M1230,175 Q1252,82 1276,48 Q1255,108 1262,175 Z M1315,175 Q1300,90 1282,56 Q1310,112 1338,175 Z M1385,175 Q1405,86 1428,54 Q1408,112 1418,175 Z"
                fill="url(#grassBack)"
              />
            </g>

            {/* Swaying Wildflowers in the Breeze */}
            <g className="wind-sway-flower">
              {/* Flower 1: Pink Cosmos (Left) */}
              <path d="M128,175 Q122,115 134,74" stroke="#15803d" strokeWidth="4" fill="none" />
              <g transform="translate(134,74)">
                <ellipse cx="0" cy="-11" rx="5" ry="10" fill="#f472b6" />
                <ellipse cx="0" cy="11" rx="5" ry="10" fill="#f472b6" />
                <ellipse cx="-11" cy="0" rx="10" ry="5" fill="#ec4899" />
                <ellipse cx="11" cy="0" rx="10" ry="5" fill="#ec4899" />
                <circle cx="0" cy="0" r="5.5" fill="#facc15" />
              </g>

              {/* Flower 2: Sunny Yellow Daisy */}
              <path d="M312,175 Q320,120 308,82" stroke="#166534" strokeWidth="4" fill="none" />
              <g transform="translate(308,82)">
                <ellipse cx="0" cy="-10" rx="4.5" ry="9" fill="#fde047" />
                <ellipse cx="0" cy="10" rx="4.5" ry="9" fill="#fde047" />
                <ellipse cx="-10" cy="0" rx="9" ry="4.5" fill="#facc15" />
                <ellipse cx="10" cy="0" rx="9" ry="4.5" fill="#facc15" />
                <circle cx="0" cy="0" r="5" fill="#ea580c" />
              </g>

              {/* Flower 3: Lavender Blossom */}
              <path d="M535,175 Q528,118 542,76" stroke="#15803d" strokeWidth="4" fill="none" />
              <g transform="translate(542,76)">
                <circle cx="-7" cy="-6" r="7" fill="#c084fc" />
                <circle cx="7" cy="-6" r="7" fill="#c084fc" />
                <circle cx="-7" cy="6" r="7" fill="#a855f7" />
                <circle cx="7" cy="6" r="7" fill="#a855f7" />
                <circle cx="0" cy="0" r="5" fill="#fef08a" />
              </g>

              {/* Flower 4: White & Gold Daisy */}
              <path d="M865,175 Q874,116 860,75" stroke="#166534" strokeWidth="4" fill="none" />
              <g transform="translate(860,75)">
                <ellipse cx="0" cy="-11" rx="5" ry="10" fill="#ffffff" />
                <ellipse cx="0" cy="11" rx="5" ry="10" fill="#ffffff" />
                <ellipse cx="-11" cy="0" rx="10" ry="5" fill="#f8fafc" />
                <ellipse cx="11" cy="0" rx="10" ry="5" fill="#f8fafc" />
                <circle cx="0" cy="0" r="5.5" fill="#f59e0b" />
              </g>

              {/* Flower 5: Rose Pink Tulip/Blossom */}
              <path d="M1120,175 Q1112,115 1126,72" stroke="#15803d" strokeWidth="4" fill="none" />
              <g transform="translate(1126,72)">
                <ellipse cx="0" cy="-11" rx="5" ry="10" fill="#fb7185" />
                <ellipse cx="0" cy="11" rx="5" ry="10" fill="#fb7185" />
                <ellipse cx="-11" cy="0" rx="10" ry="5" fill="#f43f5e" />
                <ellipse cx="11" cy="0" rx="10" ry="5" fill="#f43f5e" />
                <circle cx="0" cy="0" r="5.5" fill="#fde047" />
              </g>

              {/* Flower 6: Sky Blue Wildflower (Right) */}
              <path d="M1345,175 Q1354,118 1340,78" stroke="#166534" strokeWidth="4" fill="none" />
              <g transform="translate(1340,78)">
                <circle cx="-7" cy="-6" r="7" fill="#38bdf8" />
                <circle cx="7" cy="-6" r="7" fill="#38bdf8" />
                <circle cx="-7" cy="6" r="7" fill="#0ea5e9" />
                <circle cx="7" cy="6" r="7" fill="#0ea5e9" />
                <circle cx="0" cy="0" r="5" fill="#fde047" />
              </g>
            </g>

            {/* Front Lush Grass Blades (Faster Breeze Sway) */}
            <g className="wind-sway-fast">
              <path
                d="M0,175 Q18,108 38,78 Q25,128 28,175 Z M48,175 Q68,102 92,72 Q75,125 80,175 Z M98,175 Q85,112 70,84 Q95,130 118,175 Z M155,175 Q176,98 202,68 Q182,124 188,175 Z M220,175 Q205,110 190,82 Q216,128 242,175 Z M285,175 Q306,100 330,70 Q312,124 318,175 Z M365,175 Q350,112 335,84 Q362,130 388,175 Z M440,175 Q462,98 486,66 Q466,124 474,175 Z M515,175 Q500,110 484,82 Q510,128 538,175 Z M595,175 Q618,100 642,70 Q622,125 630,175 Z M680,175 Q664,112 648,85 Q675,130 702,175 Z M765,175 Q788,98 814,66 Q794,124 802,175 Z M845,175 Q830,110 814,82 Q840,128 868,175 Z M935,175 Q958,100 982,70 Q962,125 970,175 Z M1018,175 Q1002,112 986,85 Q1014,130 1040,175 Z M1100,175 Q1124,98 1148,68 Q1128,124 1136,175 Z M1185,175 Q1170,110 1154,82 Q1180,128 1208,175 Z M1270,175 Q1292,100 1316,70 Q1296,125 1304,175 Z M1355,175 Q1340,112 1324,85 Q1352,130 1378,175 Z M1405,175 Q1424,104 1440,76 L1440,175 Z"
                fill="url(#grassFront)"
              />
            </g>
          </svg>
        </div>
      </div>

      <div className="app-wrapper">
        {/* Top Navbar with Logout Pushed to Far Right Corner */}
        <nav className="top-nav">
          <div className="nav-left-group">
            {currentUser ? (
              <button
                className={`nav-pill ${view === 'dashboard' ? 'active' : ''}`}
                onClick={() => {
                  window.history.replaceState({}, '', window.location.pathname);
                  setActiveBook(null);
                  setIsBookUnlocked(false);
                  setView('dashboard');
                }}
              >
                ✨ My Slambooks{' '}
                {customProfileName.trim() ? `(${customProfileName.trim()})` : ''}
              </button>
            ) : (
              <button
                className={`nav-pill ${view === 'auth' ? 'active' : ''}`}
                onClick={() => setView('auth')}
              >
                🔐 Sign In with Gmail
              </button>
            )}

            {activeBook && (
              <>
                <button
                  className={`nav-pill ${view === 'cover' ? 'active' : ''}`}
                  onClick={() => setView('cover')}
                >
                  📖 Cover Page
                </button>
                <button
                  className={`nav-pill ${view === 'read' ? 'active' : ''}`}
                  onClick={() => setView('read')}
                >
                  <BookOpen size={15} /> Read Pages{' '}
                  {isOwner || isBookUnlocked ? `(${entries.length})` : '🔒'}
                </button>
                <button
                  className={`nav-pill accent ${view === 'write' ? 'active' : ''}`}
                  onClick={() => {
                    resetEntryForm();
                    setView('write');
                  }}
                >
                  <PenTool size={15} /> Fill a Page{' '}
                  {isOwner || isBookUnlocked ? '' : '🔒'}
                </button>
              </>
            )}
          </div>

          {currentUser && (
            <button className="nav-pill logout-right" onClick={handleLogout}>
              <LogOut size={15} /> Logout
            </button>
          )}
        </nav>

        {/* 1. GOOGLE SIGN-IN VIEW */}
        {view === 'auth' && (
          <div className="glass-card auth-box">
            <div className="tag-pill">MY SLAMBOOK</div>
            <h1 className="hero-title">
              Your Core Memories,{' '}
              <span className="gradient-text">Locked & Secure.</span>
            </h1>
            <p className="sub-text">
              Create your custom Slambook, share the Cover Page link with your
              squad, and protect every memory with a Secret Key.
            </p>

            {authError && <div className="error-banner">{authError}</div>}

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleLogin}
              className="genz-btn pink full-btn"
            >
              {loading ? 'Connecting...' : '🚀 Continue with Google (Gmail)'}
            </button>
          </div>
        )}

        {/* 2. DASHBOARD VIEW */}
        {view === 'dashboard' && currentUser && (
          <div className="glass-card dashboard-box">
            <div className="custom-profile-card">
              <div className="profile-avatar-col">
                {customProfilePhoto ? (
                  <img
                    src={customProfilePhoto}
                    alt="Profile"
                    className="avatar-ring"
                  />
                ) : (
                  <div className="default-avatar-circle">
                    <User size={26} color="#ec4899" />
                  </div>
                )}
                <div className="photo-actions-mini">
                  <label className="mini-upload-btn">
                    <Camera size={12} />{' '}
                    {customProfilePhoto ? 'Change' : 'Add Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={handleProfilePhotoUpload}
                    />
                  </label>
                  {customProfilePhoto && (
                    <button
                      type="button"
                      className="mini-remove-btn"
                      onClick={handleRemoveProfilePhoto}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="profile-name-col">
                <label className="mini-label">
                  YOUR DISPLAY NAME (OPTIONAL)
                </label>
                <input
                  className="genz-input"
                  placeholder="Enter you name..."
                  value={customProfileName}
                  onChange={(e) => handleProfileNameChange(e.target.value)}
                />
              </div>
            </div>

            <form onSubmit={handleCreateBook} className="create-bento">
              <div className="bento-title">Create a New Slambook</div>
              <div className="form-grid">
                <div className="field-group">
                  <label>Slambook Title *</label>
                  <input
                    required
                    className="genz-input"
                    placeholder="e.g. SQUAD DUMP 2026 ✨"
                    value={newBookTitle}
                    onChange={(e) => setNewBookTitle(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label>Secret Key (For Read & Fill access) *</label>
                  <input
                    required
                    className="genz-input"
                    placeholder="e.g. besties26"
                    value={newBookSecret}
                    onChange={(e) => setNewBookSecret(e.target.value)}
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="genz-btn pink full-btn"
                style={{ marginTop: '12px' }}
              >
                <PlusCircle size={17} /> Create Slambook
              </button>
            </form>

            <h3 className="section-label">Your Slambooks ({myBooks.length})</h3>

            {myBooks.length === 0 && (
              <p className="sub-text">
                No slambooks yet—create your first one above!
              </p>
            )}

            <div className="books-stack">
              {myBooks.map((book) => (
                <div key={book.id} className="book-bento-item">
                  <div className="book-bento-top">
                    <div>
                      <h4 className="book-name">{book.title}</h4>
                      <span className="key-chip">🔑 Key: {book.secretKey}</span>
                    </div>
                    <div className="book-btn-group">
                      <button
                        className="genz-btn dark"
                        onClick={() => {
                          setActiveBook(book);
                          setCurrentIndex(0);
                          setView('cover');
                        }}
                      >
                        Open Cover Page
                      </button>
                      <button
                        type="button"
                        className="genz-btn danger-btn"
                        title="Delete Slambook"
                        onClick={() => handleDeleteBook(book)}
                      >
                        <Trash2 size={16} /> Delete
                      </button>
                    </div>
                  </div>

                  <div className="share-row center">
                    <button
                      type="button"
                      className="social-chip wa"
                      onClick={() => shareOnWhatsApp(book)}
                    >
                      <Share2 size={14} /> WhatsApp
                    </button>
                    <button
                      type="button"
                      className="social-chip fb"
                      onClick={() => shareOnFacebook(book)}
                    >
                      Facebook
                    </button>
                    <button
                      type="button"
                      className="social-chip ig"
                      onClick={() => copyForInstagram(book)}
                    >
                      <Copy size={14} /> Copy for Insta
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 3. DESIGNER COVER PAGE VIEW (WITH BOOK SPINE RINGS & GOLD CORNERS) */}
        {view === 'cover' && activeBook && (
          <div className="cover-showcase">
            {/* Decorative Book Spine Rings */}
            <div className="book-spine-rings" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>

            {/* Ornate Corner Frames */}
            <div className="book-corner tl" />
            <div className="book-corner tr" />
            <div className="book-corner bl" />
            <div className="book-corner br" />

            <div className="cover-inner-frame">
              <div className="cover-tag">✨ OFFICIAL SLAMBOOK EDITION ✨</div>

              <div className="cover-center">
                <div className="cover-emblem">🦋 💖 ✨</div>
                <h1 className="cover-main-title">{activeBook.title}</h1>
                <div className="cover-divider">✦ ━━━━━━━━ ✦</div>
                {activeBook.ownerName && activeBook.ownerName !== 'Creator' && (
                  <p className="cover-creator">
                    Curated by <b>{activeBook.ownerName}</b>
                  </p>
                )}
                <div className="privacy-pill">
                  <Lock size={13} /> Pages inside are Secret-Key protected
                </div>
              </div>

              <div className="share-row center">
                <button
                  type="button"
                  className="social-chip wa"
                  onClick={() => shareOnWhatsApp(activeBook)}
                >
                  WhatsApp
                </button>
                <button
                  type="button"
                  className="social-chip fb"
                  onClick={() => shareOnFacebook(activeBook)}
                >
                  Facebook
                </button>
                <button
                  type="button"
                  className="social-chip ig"
                  onClick={() => copyForInstagram(activeBook)}
                >
                  Copy Link
                </button>
              </div>

              <div className="cover-cta-row">
                <button
                  className="genz-btn light"
                  onClick={() => setView('read')}
                >
                  {isOwner || isBookUnlocked
                    ? `Read Pages (${entries.length})`
                    : '🔒 Unlock & Read Pages'}
                </button>
                <button
                  className="genz-btn pink"
                  onClick={() => {
                    resetEntryForm();
                    setView('write');
                  }}
                >
                  {isOwner || isBookUnlocked
                    ? '✍️ Fill a Page'
                    : '🔒 Unlock & Fill a Page'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 4. DESIGNER READ PAGES VIEW (WITH SPIRAL BINDING & PAGE CORNERS) */}
        {view === 'read' && activeBook && (
          <>
            {!isOwner && !isBookUnlocked ? (
              renderSecretKeyGate('read the pages inside this slambook')
            ) : entries.length === 0 ? (
              <div className="glass-card" style={{ textAlign: 'center' }}>
                <h3 className="genz-heading">No pages filled yet! 📭</h3>
                <p className="sub-text">
                  Share the link with your besties or write the first page
                  yourself.
                </p>
                <button
                  className="genz-btn pink"
                  onClick={() => {
                    resetEntryForm();
                    setView('write');
                  }}
                >
                  ✍️ Write First Page
                </button>
              </div>
            ) : (
              activeEntry && (
                <>
                  <div
                    className="slambook-spread"
                    style={{
                      backgroundColor: activeEntry.pageColor || '#fff0f6',
                      color: activeEntry.inkColor || '#18181b'
                    }}
                  >
                    {/* Center Spiral Notebook Binding Rings */}
                    <div className="center-spiral-rings" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                    </div>

                    {/* Decorative Page Corners */}
                    <div className="page-corner-ornament top-left">✿</div>
                    <div className="page-corner-ornament top-right">✿</div>
                    <div className="page-corner-ornament bottom-left">✦</div>
                    <div className="page-corner-ornament bottom-right">✦</div>

                    {/* LEFT COLUMN */}
                    <div className="spread-col left-col">
                      <div className="file-no-badge">
                        FRIEND FILE NO. {currentIndex + 1}
                      </div>

                      <div className="polaroid-frame">
                        <div className="washi-tape" />
                        {activeEntry.photo ? (
                          <img src={activeEntry.photo} alt={activeEntry.name} />
                        ) : (
                          <div className="avatar-placeholder">
                            {activeEntry.avatar || '✨'}
                          </div>
                        )}
                        <div className="polaroid-tag">
                          {activeEntry.nickname || activeEntry.name}
                        </div>
                      </div>

                      <div className="info-pill-box">
                        <span className="mini-label">NAME & NICKNAME</span>
                        <div className="info-val">
                          {activeEntry.name}{' '}
                          {activeEntry.nickname
                            ? `(${activeEntry.nickname})`
                            : ''}
                        </div>
                      </div>

                      {activeEntry.birthday && (
                        <div className="info-pill-box">
                          <span className="mini-label">BIRTHDAY</span>
                          <div className="info-val">{activeEntry.birthday}</div>
                        </div>
                      )}

                      {activeEntry.favTeacher && (
                        <div className="info-pill-box">
                          <span className="mini-label">FAV SCHOOL TEACHER</span>
                          <div className="info-val">
                            {activeEntry.favTeacher}
                          </div>
                        </div>
                      )}

                      {getFilledFavorites(activeEntry).length > 0 && (
                        <div className="story-block">
                          <span className="mini-label">
                            🌈 ME, AT THE MOMENT! — FAVORITES
                          </span>
                          <div className="fav-read-grid">
                            {getFilledFavorites(activeEntry).map((item, idx) => (
                              <div key={idx} className="fav-chip-row">
                                <b>{item.label}:</b> <span>{item.val}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* RIGHT COLUMN */}
                    <div className="spread-col right-col">
                      <div className="page-meta">
                        <span>{activeBook.title}</span>
                        <span>
                          Page {currentIndex + 1} / {entries.length}
                        </span>
                      </div>

                      {(activeEntry.song1 ||
                        activeEntry.song2 ||
                        activeEntry.song3 ||
                        activeEntry.lifeThemeSong ||
                        activeEntry.songCantStand) && (
                        <div className="story-block">
                          <span className="mini-label">🎧 NOW PLAYING</span>
                          {[activeEntry.song1, activeEntry.song2, activeEntry.song3]
                            .filter(Boolean)
                            .map((s, i) => (
                              <p key={i} className="story-text">
                                {i + 1}. {s}
                              </p>
                            ))}
                          {activeEntry.lifeThemeSong && (
                            <p className="story-text" style={{ marginTop: '6px' }}>
                              <b>My life theme song:</b>{' '}
                              {activeEntry.lifeThemeSong}
                            </p>
                          )}
                          {activeEntry.songCantStand && (
                            <p className="story-text">
                              <b>Song I can&apos;t stand:</b>{' '}
                              {activeEntry.songCantStand}
                            </p>
                          )}
                        </div>
                      )}

                      {(activeEntry.goodAt1 ||
                        activeEntry.goodAt2 ||
                        activeEntry.goodAt3 ||
                        activeEntry.secretTalent ||
                        activeEntry.wishGoodAt) && (
                        <div className="story-block">
                          <span className="mini-label">
                            ⭐ TOP 3 THINGS I&apos;M GOOD AT
                          </span>
                          {[
                            activeEntry.goodAt1,
                            activeEntry.goodAt2,
                            activeEntry.goodAt3
                          ]
                            .filter(Boolean)
                            .map((g, i) => (
                              <p key={i} className="story-text">
                                {i + 1}. {g}
                              </p>
                            ))}
                          {activeEntry.secretTalent && (
                            <p className="story-text" style={{ marginTop: '6px' }}>
                              <b>Secret Talent:</b> {activeEntry.secretTalent}
                            </p>
                          )}
                          {activeEntry.wishGoodAt && (
                            <p className="story-text">
                              <b>I wish I were good at:</b>{' '}
                              {activeEntry.wishGoodAt}
                            </p>
                          )}
                        </div>
                      )}

                      {(activeEntry.bucket1 ||
                        activeEntry.bucket2 ||
                        activeEntry.bucket3 ||
                        activeEntry.bucket4 ||
                        activeEntry.bucket5) && (
                        <div className="story-block">
                          <span className="mini-label">
                            ✏️ 5 THINGS I WANT TO DO BEFORE I&apos;M{' '}
                            {activeEntry.beforeAge || '30'}
                          </span>
                          {[
                            activeEntry.bucket1,
                            activeEntry.bucket2,
                            activeEntry.bucket3,
                            activeEntry.bucket4,
                            activeEntry.bucket5
                          ]
                            .filter(Boolean)
                            .map((b, i) => (
                              <p key={i} className="story-text">
                                {i + 1}. {b}
                              </p>
                            ))}
                        </div>
                      )}

                      {(activeEntry.neverDo1 ||
                        activeEntry.neverDo2 ||
                        activeEntry.neverDo3 ||
                        activeEntry.doTogether) && (
                        <div className="story-block">
                          <span className="mini-label">
                            🚫 3 THINGS I&apos;LL NEVER DO (ASK AGAIN IN 5, 10, 50 YRS)
                          </span>
                          {[
                            activeEntry.neverDo1,
                            activeEntry.neverDo2,
                            activeEntry.neverDo3
                          ]
                            .filter(Boolean)
                            .map((n, i) => (
                              <p key={i} className="story-text">
                                {i + 1}. {n}
                              </p>
                            ))}
                          {activeEntry.doTogether && (
                            <p className="story-text" style={{ marginTop: '6px' }}>
                              <b>💖 One thing we should totally do together:</b>{' '}
                              {activeEntry.doTogether}
                            </p>
                          )}
                        </div>
                      )}

                      {(activeEntry.favSchoolMemory ||
                        activeEntry.bestMemory) && (
                        <div className="story-block">
                          <span className="mini-label">FAV SCHOOL MEMORY</span>
                          <p className="story-text">
                            {activeEntry.favSchoolMemory ||
                              activeEntry.bestMemory}
                          </p>
                        </div>
                      )}

                      {activeEntry.secretMessage && (
                        <div className="story-block">
                          <span className="mini-label">SECRET NOTE FOR YOU</span>
                          <p className="handwritten-note">
                            “{activeEntry.secretMessage}”
                          </p>
                        </div>
                      )}

                      {(activeEntry.customFields &&
                      activeEntry.customFields.length > 0
                        ? activeEntry.customFields
                        : activeEntry.customPrompt || activeEntry.customAnswer
                        ? [
                            {
                              prompt: activeEntry.customPrompt,
                              answer: activeEntry.customAnswer
                            }
                          ]
                        : []
                      ).map(
                        (cf, i) =>
                          (cf.prompt || cf.answer) && (
                            <div
                              key={i}
                              className="story-block custom-highlight"
                            >
                              <span className="mini-label">
                                ✨ {(cf.prompt || 'CUSTOM NOTE').toUpperCase()}
                              </span>
                              <p className="story-text">{cf.answer}</p>
                            </div>
                          )
                      )}

                      <div>
                        <span className="mini-label">VIBE STICKERS</span>
                        <div className="sticker-row">
                          {(activeEntry.stickers || []).map((st, idx) => (
                            <span key={idx} className="sticker-badge">
                              {st}
                            </span>
                          ))}
                        </div>
                      </div>

                      {isOwner && (
                        <div className="owner-bar">
                          <button
                            type="button"
                            className="social-chip"
                            onClick={() => handleEditEntry(activeEntry)}
                          >
                            <Edit3 size={14} /> Edit Page
                          </button>
                          <button
                            type="button"
                            className="social-chip danger"
                            onClick={() => handleDeleteEntry(activeEntry.id)}
                          >
                            <Trash2 size={14} /> Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pager-bar">
                    <button
                      className="nav-pill"
                      disabled={currentIndex === 0}
                      onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                    >
                      <ChevronLeft size={17} /> Prev
                    </button>
                    <span className="page-counter">
                      {currentIndex + 1} of {entries.length}
                    </span>
                    <button
                      className="nav-pill"
                      disabled={currentIndex === entries.length - 1}
                      onClick={() =>
                        setCurrentIndex((i) => Math.min(entries.length - 1, i + 1))
                      }
                    >
                      Next <ChevronRight size={17} />
                    </button>
                  </div>
                </>
              )
            )}
          </>
        )}

        {/* 5. FILL A PAGE / EDIT VIEW */}
        {view === 'write' && activeBook && (
          <>
            {!isOwner && !isBookUnlocked ? (
              renderSecretKeyGate('fill a page in this slambook')
            ) : (
              <div className="glass-card form-box">
                <div className="form-top-header">
                  <h2 className="slambook-top-title">{activeBook.title}</h2>
                  <p className="fill-page-subtitle">
                    {editingEntryId ? '✏️ Edit Page' : '✍️ Fill a Page'}
                  </p>
                </div>

                <form onSubmit={handleSaveEntry}>
                  <div className="form-section-banner">
                    👤 Friend File Info
                  </div>
                  <div className="form-grid">
                    <div className="field-group">
                      <label>Name *</label>
                      <input
                        required
                        className="genz-input"
                        placeholder="Enter your name..."
                        value={formData.name}
                        onChange={(e) =>
                          setFormData({ ...formData, name: e.target.value })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Nickname</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Drama Queen / Bro"
                        value={formData.nickname}
                        onChange={(e) =>
                          setFormData({ ...formData, nickname: e.target.value })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Birthday</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. 24 Oct"
                        value={formData.birthday}
                        onChange={(e) =>
                          setFormData({ ...formData, birthday: e.target.value })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Fav School Teacher</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Sharma Sir / Priya Ma'am"
                        value={formData.favTeacher}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            favTeacher: e.target.value
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="form-section-banner">
                    🌈 Me, At the Moment! — Favorites
                  </div>
                  <div className="form-grid">
                    <div className="field-group">
                      <label>Color</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Lavender / Black"
                        value={formData.favColor}
                        onChange={(e) =>
                          setFormData({ ...formData, favColor: e.target.value })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Subject</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Computer / Arts / Lunch break"
                        value={formData.favSubject}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            favSubject: e.target.value
                          })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Holiday</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Manali / Goa / Winter Break"
                        value={formData.favHoliday}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            favHoliday: e.target.value
                          })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Website</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. YouTube / Pinterest / Instagram"
                        value={formData.favWebsite}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            favWebsite: e.target.value
                          })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Animal</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Husky / Panda / Cat"
                        value={formData.favAnimal}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            favAnimal: e.target.value
                          })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Book</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Atomic Habits / Harry Potter"
                        value={formData.favBook}
                        onChange={(e) =>
                          setFormData({ ...formData, favBook: e.target.value })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Food</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Momos / Ramen / Pizza"
                        value={formData.favFood}
                        onChange={(e) =>
                          setFormData({ ...formData, favFood: e.target.value })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>TV Show / Fav Show</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Stranger Things, Squid Game, Naruto"
                        value={formData.favShow}
                        onChange={(e) =>
                          setFormData({ ...formData, favShow: e.target.value })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Restaurant</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Domino's / Local Cafe"
                        value={formData.favRestaurant}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            favRestaurant: e.target.value
                          })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Movie</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Yeh Jawaani Hai Deewani / Your Name"
                        value={formData.favMovie}
                        onChange={(e) =>
                          setFormData({ ...formData, favMovie: e.target.value })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Smell</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Rain on soil / Coffee / Vanilla"
                        value={formData.favSmell}
                        onChange={(e) =>
                          setFormData({ ...formData, favSmell: e.target.value })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Character</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Gojo / Goku / Iron Man"
                        value={formData.favCharacter}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            favCharacter: e.target.value
                          })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Sound</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Ocean waves / Lo-fi beats"
                        value={formData.favSound}
                        onChange={(e) =>
                          setFormData({ ...formData, favSound: e.target.value })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Game</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. BGMI / Valorant / Minecraft"
                        value={formData.favGame}
                        onChange={(e) =>
                          setFormData({ ...formData, favGame: e.target.value })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Word</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Slay / Vibe / Bro"
                        value={formData.favWord}
                        onChange={(e) =>
                          setFormData({ ...formData, favWord: e.target.value })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Sport</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Cricket / Football / Badminton"
                        value={formData.favSport}
                        onChange={(e) =>
                          setFormData({ ...formData, favSport: e.target.value })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Celebrity</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Virat Kohli / BTS / Shraddha"
                        value={formData.favCelebrity}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            favCelebrity: e.target.value
                          })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Hobby</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Sketching / Gaming / Reels"
                        value={formData.favHobby}
                        onChange={(e) =>
                          setFormData({ ...formData, favHobby: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className="form-section-banner">🎧 Now Playing</div>
                  <div className="form-grid">
                    <div className="field-group full">
                      <label>Songs I&apos;m loving right now (1, 2, 3)</label>
                      <div className="triple-stack">
                        <input
                          className="genz-input"
                          placeholder="1. First song..."
                          value={formData.song1}
                          onChange={(e) =>
                            setFormData({ ...formData, song1: e.target.value })
                          }
                        />
                        <input
                          className="genz-input"
                          placeholder="2. Second song..."
                          value={formData.song2}
                          onChange={(e) =>
                            setFormData({ ...formData, song2: e.target.value })
                          }
                        />
                        <input
                          className="genz-input"
                          placeholder="3. Third song..."
                          value={formData.song3}
                          onChange={(e) =>
                            setFormData({ ...formData, song3: e.target.value })
                          }
                        />
                      </div>
                    </div>

                    <div className="field-group">
                      <label>My life theme song</label>
                      <input
                        className="genz-input"
                        placeholder="Song that describes your life..."
                        value={formData.lifeThemeSong}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            lifeThemeSong: e.target.value
                          })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>Song I can&apos;t stand</label>
                      <input
                        className="genz-input"
                        placeholder="Overplayed or annoying song..."
                        value={formData.songCantStand}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            songCantStand: e.target.value
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="form-section-banner">
                    ⭐ Top 3 Things I&apos;m Good At
                  </div>
                  <div className="form-grid">
                    <div className="field-group full">
                      <label>Top 3 Things I&apos;m Good At (1, 2, 3)</label>
                      <div className="triple-stack">
                        <input
                          className="genz-input"
                          placeholder="1. First talent/skill..."
                          value={formData.goodAt1}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              goodAt1: e.target.value
                            })
                          }
                        />
                        <input
                          className="genz-input"
                          placeholder="2. Second talent/skill..."
                          value={formData.goodAt2}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              goodAt2: e.target.value
                            })
                          }
                        />
                        <input
                          className="genz-input"
                          placeholder="3. Third talent/skill..."
                          value={formData.goodAt3}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              goodAt3: e.target.value
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="field-group">
                      <label>Secret Talent</label>
                      <input
                        className="genz-input"
                        placeholder="Something nobody knows you can do..."
                        value={formData.secretTalent}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            secretTalent: e.target.value
                          })
                        }
                      />
                    </div>

                    <div className="field-group">
                      <label>I wish I were good at...</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Dancing / Singing / Waking up early"
                        value={formData.wishGoodAt}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            wishGoodAt: e.target.value
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="form-section-banner">
                    ✏️ 5 Things I Want to Do Before I&apos;m...
                  </div>
                  <div className="form-grid">
                    <div className="field-group full">
                      <label>Write Age Here (e.g. 25 or 30)</label>
                      <input
                        className="genz-input"
                        placeholder="Write target age (e.g. 25)..."
                        value={formData.beforeAge}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            beforeAge: e.target.value
                          })
                        }
                      />
                    </div>

                    <div className="field-group full">
                      <div className="triple-stack">
                        <input
                          className="genz-input"
                          placeholder="1. First goal / dream..."
                          value={formData.bucket1}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              bucket1: e.target.value
                            })
                          }
                        />
                        <input
                          className="genz-input"
                          placeholder="2. Second goal / dream..."
                          value={formData.bucket2}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              bucket2: e.target.value
                            })
                          }
                        />
                        <input
                          className="genz-input"
                          placeholder="3. Third goal / dream..."
                          value={formData.bucket3}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              bucket3: e.target.value
                            })
                          }
                        />
                        <input
                          className="genz-input"
                          placeholder="4. Fourth goal / dream..."
                          value={formData.bucket4}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              bucket4: e.target.value
                            })
                          }
                        />
                        <input
                          className="genz-input"
                          placeholder="5. Fifth goal / dream..."
                          value={formData.bucket5}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              bucket5: e.target.value
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>

                  <div className="form-section-banner">
                    🚫 3 Things I&apos;ll Never Do (But ask me again in 5, 10, 50 years)
                  </div>
                  <div className="form-grid">
                    <div className="field-group full">
                      <div className="triple-stack">
                        <input
                          className="genz-input"
                          placeholder="1. First thing I'll never do..."
                          value={formData.neverDo1}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              neverDo1: e.target.value
                            })
                          }
                        />
                        <input
                          className="genz-input"
                          placeholder="2. Second thing I'll never do..."
                          value={formData.neverDo2}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              neverDo2: e.target.value
                            })
                          }
                        />
                        <input
                          className="genz-input"
                          placeholder="3. Third thing I'll never do..."
                          value={formData.neverDo3}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              neverDo3: e.target.value
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="field-group full">
                      <label>💖 One thing we should totally do together</label>
                      <input
                        className="genz-input"
                        placeholder="e.g. Late night road trip / Concert / World tour..."
                        value={formData.doTogether}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            doTogether: e.target.value
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="form-section-banner">
                    💌 Memories & Custom Questions
                  </div>
                  <div className="form-grid">
                    <div className="field-group full">
                      <label>Fav School Memory</label>
                      <textarea
                        rows="2"
                        className="genz-input"
                        placeholder="Backbench masti, bunking period, farewell day, or canteen stories..."
                        value={formData.favSchoolMemory}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            favSchoolMemory: e.target.value
                          })
                        }
                      />
                    </div>

                    <div className="field-group full">
                      <label>Secret Note / Core Message</label>
                      <textarea
                        rows="2"
                        className="genz-input"
                        placeholder="Something you never said out loud..."
                        value={formData.secretMessage}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            secretMessage: e.target.value
                          })
                        }
                      />
                    </div>

                    <div className="field-group full custom-prompt-card">
                      <div className="custom-header-row">
                        <label>
                          ✨ Add Your Own Option / Question (Optional)
                        </label>
                        <button
                          type="button"
                          className="add-more-pill"
                          onClick={handleAddCustomField}
                        >
                          <Plus size={15} /> Add More
                        </button>
                      </div>

                      {formData.customFields.map((cf, index) => (
                        <div key={index} className="custom-item-box">
                          <div className="custom-item-top">
                            <input
                              className="genz-input"
                              placeholder={`Question / Topic #${index + 1} (e.g. My Crush, Fav K-Drama, Dream Trip...)`}
                              value={cf.prompt}
                              onChange={(e) =>
                                handleCustomFieldChange(
                                  index,
                                  'prompt',
                                  e.target.value
                                )
                              }
                            />
                            {formData.customFields.length > 1 && (
                              <button
                                type="button"
                                className="remove-custom-btn"
                                onClick={() => handleRemoveCustomField(index)}
                                title="Remove option"
                              >
                                <X size={15} />
                              </button>
                            )}
                          </div>
                          <textarea
                            rows="2"
                            className="genz-input"
                            placeholder="Write your answer here..."
                            value={cf.answer}
                            onChange={(e) =>
                              handleCustomFieldChange(
                                index,
                                'answer',
                                e.target.value
                              )
                            }
                            style={{ marginTop: '6px' }}
                          />
                        </div>
                      ))}
                    </div>

                    <div className="field-group">
                      <label>Upload My Photo</label>
                      <label
                        className="nav-pill"
                        style={{ justifyContent: 'center' }}
                      >
                        <Camera size={16} />{' '}
                        {formData.photo ? 'Photo Added ✅' : 'Choose Photo'}
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={handlePhotoUpload}
                        />
                      </label>
                    </div>

                    <div className="field-group">
                      <label>Or Pick Vibe Avatar</label>
                      <div className="picker-row">
                        {AVATARS.map((av) => (
                          <button
                            type="button"
                            key={av}
                            className={`sticker-toggle ${
                              formData.avatar === av ? 'selected' : ''
                            }`}
                            onClick={() =>
                              setFormData({ ...formData, avatar: av })
                            }
                          >
                            {av}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="field-group">
                      <label>Page Pastel Shade</label>
                      <div className="picker-row">
                        {PAGE_COLORS.map((col) => (
                          <button
                            type="button"
                            key={col}
                            className={`swatch-btn ${
                              formData.pageColor === col ? 'selected' : ''
                            }`}
                            style={{ backgroundColor: col }}
                            onClick={() =>
                              setFormData({ ...formData, pageColor: col })
                            }
                          />
                        ))}
                      </div>
                    </div>

                    <div className="field-group">
                      <label>Ink Color</label>
                      <div className="picker-row">
                        {INK_COLORS.map((col) => (
                          <button
                            type="button"
                            key={col}
                            className={`swatch-btn ${
                              formData.inkColor === col ? 'selected' : ''
                            }`}
                            style={{ backgroundColor: col }}
                            onClick={() =>
                              setFormData({ ...formData, inkColor: col })
                            }
                          />
                        ))}
                      </div>
                    </div>

                    <div className="field-group full">
                      <label>
                        Pick Stickers — Anime, Web Series & K-Drama (Max 8)
                      </label>
                      <div className="picker-row">
                        {STICKER_PACK.map((st) => (
                          <button
                            type="button"
                            key={st}
                            className={`sticker-toggle ${
                              formData.stickers.includes(st) ? 'selected' : ''
                            }`}
                            onClick={() => toggleSticker(st)}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="genz-btn pink full-btn"
                    style={{ marginTop: '18px' }}
                  >
                    {loading
                      ? 'Saving...'
                      : editingEntryId
                      ? 'Save Changes ✨'
                      : 'Post My Slambook Page 💖'}
                  </button>
                </form>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}