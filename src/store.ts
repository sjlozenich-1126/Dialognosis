import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { ADMIN_EMAIL, auth, db, googleProvider, storage } from './firebase';
import { OperationType, handleFirestoreError } from './firestoreErrors';
import {
  CategoryId,
  CommentItem,
  EssayPost,
  GENERATED_PLATES,
  MediaPlate,
  PostStatus,
  createSeedState,
} from './data';

export interface AuthState {
  ready: boolean;
  user: User | null;
  isAdmin: boolean;
}

export interface PostInput {
  id?: string;
  title: string;
  deck: string;
  category: CategoryId;
  status: PostStatus;
  authorName: string;
  authorRole: string;
  journalContext: string;
  publishedDate: string;
  published: boolean;
  featuredOnHome: boolean;
  heroImage: string;
  heroCaption: string;
  galleryImages: string[];
  body: string[];
  quote: string;
  quoteBy: string;
  callout: string;
}

export const authState: AuthState = {
  ready: false,
  user: null,
  isAdmin: false,
};

export let cloudPosts: EssayPost[] = [];
export let cloudMedia: MediaPlate[] = [];
const mediaById = new Map<string, MediaPlate>();

function sanitizeId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 100);
  return clean || `post-${Date.now()}`;
}

export function resolveImageSrc(raw: string): string {
  if (!raw) return GENERATED_PLATES[0].imageUrl;
  if (raw.startsWith('media:')) {
    const id = raw.slice(6);
    const found = mediaById.get(id);
    if (found) return found.imageUrl;
    return GENERATED_PLATES[0].imageUrl;
  }
  return raw;
}

export function getAllMediaPlates(): MediaPlate[] {
  const seen = new Set<string>();
  const merged: MediaPlate[] = [];
  for (const m of cloudMedia) {
    if (!seen.has(m.id)) {
      seen.add(m.id);
      merged.push(m);
    }
  }
  for (const g of GENERATED_PLATES) {
    if (!seen.has(g.id)) {
      seen.add(g.id);
      merged.push(g);
    }
  }
  return merged;
}

async function resolveAdminRole(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === ADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists() && snap.data()?.role === 'admin';
  } catch {
    return false;
  }
}

export function subscribeAuth(onChange: (st: AuthState) => void): () => void {
  return onAuthStateChanged(auth, async (user) => {
    const isAdmin = await resolveAdminRole(user);
    authState.ready = true;
    authState.user = user;
    authState.isAdmin = isAdmin;
    onChange({ ...authState });
  });
}

export async function signInWithGoogleAdmin(): Promise<AuthState> {
  const res = await signInWithPopup(auth, googleProvider);
  const isAdmin = await resolveAdminRole(res.user);
  authState.ready = true;
  authState.user = res.user;
  authState.isAdmin = isAdmin;
  return { ...authState };
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
  authState.user = null;
  authState.isAdmin = false;
}

function mapDocToPost(id: string, data: Record<string, unknown>, idx: number): EssayPost {
  const bodyArr = Array.isArray(data.body)
    ? data.body.map((x) => String(x)).filter(Boolean)
    : [''];
  const galleryArr = Array.isArray(data.galleryImages)
    ? data.galleryImages.map((x) => String(x)).filter(Boolean)
    : [];
  const words = typeof data.words === 'number' ? data.words : Math.max(240, bodyArr.join(' ').split(/\s+/).length);
  const readMin = typeof data.readMin === 'number' ? data.readMin : Math.max(2, Math.round(words / 210));
  const title = String(data.title || 'Untitled Essay');
  const deck = String(data.deck || bodyArr[0] || '');
  const category = (String(data.category || 'clinical') as CategoryId);
  const status = (String(data.status || 'Essay') as PostStatus);
  const authorName = String(data.authorName || 'Editorial Desk');
  const authorRole = String(data.authorRole || 'Contributing Analyst');
  const journalContext = String(data.journalContext || 'Dialog•nosis');
  const publishedDate = String(data.publishedDate || '2026-12-14');
  const heroImage = String(data.heroImage || GENERATED_PLATES[0].imageUrl);
  const heroCaption = String(data.heroCaption || '');
  const quote = String(data.quote || '');
  const quoteBy = String(data.quoteBy || authorName);
  const callout = String(data.callout || '');

  return {
    id,
    numId: 1000 + idx,
    source: 'cloud',
    category,
    status,
    authorName,
    authorRole,
    journalContext,
    publishedDate,
    time: '09:00',
    readMin,
    words,
    published: Boolean(data.published),
    featuredOnHome: Boolean(data.featuredOnHome),
    heroImage,
    heroCaption,
    galleryImages: galleryArr,
    headline: title,
    deck,
    brief: [
      ['Thesis', deck],
      ['Inquiry', `${journalContext} · ${category}`],
      ['Form', `${status} · ${readMin} min reading time`],
    ],
    body: bodyArr,
    quote: quote || deck,
    quoteBy: quoteBy || `${authorName} · ${authorRole}`,
    fieldNote: `Published in Dialog•nosis (${journalContext}) by ${authorName}.`,
    metrics: [
      [`${readMin} min`, 'Reading time', 'Estimated reading duration across the full text and annotations.'],
      [words.toLocaleString('en-US'), 'Word count', `Published under the ${category} desk.`],
      [String(galleryArr.length + 1), 'Visual plates', 'Photographic and archival plates accompanying this piece.'],
    ],
    sec2Title: 'Clinical & theoretical elaboration',
    sec2Body: bodyArr.length > 2 ? bodyArr.slice(1, Math.ceil(bodyArr.length / 2) + 1) : bodyArr.slice(1),
    sec3Title: 'Implications for practice & reading',
    sec3Body: bodyArr.length > 3 ? bodyArr.slice(Math.ceil(bodyArr.length / 2) + 1) : [deck],
    callout: callout || `“${title}”`,
    facts: [
      ['School', category],
      ['Format', status],
      ['Context', journalContext],
      ['Author', `${authorName} (${authorRole})`],
    ],
    saves: 1,
    recs: 1,
    comments: [],
  };
}

export async function refreshCloudContent(): Promise<void> {
  const postsPath = 'posts';
  try {
    const pq = authState.isAdmin
      ? query(collection(db, postsPath), limit(50))
      : query(collection(db, postsPath), where('published', '==', true), limit(50));
    const pSnap = await getDocs(pq);
    const loaded: EssayPost[] = [];
    pSnap.docs.forEach((d, idx) => {
      loaded.push(mapDocToPost(d.id, d.data() as Record<string, unknown>, idx));
    });
    loaded.sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));
    cloudPosts = loaded;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, postsPath);
  }

  const mediaPath = 'media';
  try {
    const mq = authState.isAdmin
      ? query(collection(db, mediaPath), limit(50))
      : query(collection(db, mediaPath), where('published', '==', true), limit(50));
    const mSnap = await getDocs(mq);
    const loadedMedia: MediaPlate[] = [];
    mediaById.clear();
    mSnap.docs.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      const plate: MediaPlate = {
        id: d.id,
        source: 'cloud',
        title: String(data.title || 'Untitled Plate'),
        caption: String(data.caption || ''),
        category: String(data.category || 'clinical'),
        imageUrl: String(data.imageUrl || ''),
        published: Boolean(data.published),
        featuredOnHome: Boolean(data.featuredOnHome),
      };
      loadedMedia.push(plate);
      mediaById.set(plate.id, plate);
    });
    cloudMedia = loadedMedia;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, mediaPath);
  }
}

export function getMergedPosts(seedPosts: EssayPost[]): EssayPost[] {
  const cloudIds = new Set(cloudPosts.map((p) => p.id));
  const filteredSeed = seedPosts.filter((p) => !cloudIds.has(p.id));
  const visibleCloud = authState.isAdmin
    ? cloudPosts
    : cloudPosts.filter((p) => p.published);
  const all = [...visibleCloud, ...filteredSeed];
  all.sort((a, b) => {
    const cmp = b.publishedDate.localeCompare(a.publishedDate);
    if (cmp !== 0) return cmp;
    return b.numId - a.numId;
  });
  return all;
}

export async function saveCloudPost(input: PostInput, existingId?: string): Promise<string> {
  const user = auth.currentUser;
  if (!user || !authState.isAdmin) {
    throw new Error('Administrator sign-in is required to publish posts.');
  }
  const postId = sanitizeId(existingId || input.id || `essay-${Date.now()}`);
  const cleanBody = input.body
    .map((p) => p.trim().slice(0, 6000))
    .filter(Boolean)
    .slice(0, 40);
  if (!cleanBody.length) cleanBody.push(input.deck.trim().slice(0, 6000) || 'Essay text forthcoming.');

  const wordCount = Math.min(
    30000,
    Math.max(50, cleanBody.join(' ').split(/\s+/).filter(Boolean).length)
  );
  const readMin = Math.min(120, Math.max(1, Math.round(wordCount / 210)));

  const cleanGallery = input.galleryImages
    .map((g) => g.trim().slice(0, 1500))
    .filter(Boolean)
    .slice(0, 6);

  const payload = {
    title: input.title.trim().slice(0, 220),
    deck: (input.deck.trim() || cleanBody[0]).slice(0, 500),
    category: input.category,
    status: input.status,
    authorName: (input.authorName.trim() || user.displayName || 'Editorial Desk').slice(0, 100),
    authorRole: (input.authorRole.trim() || 'Psychoanalytic Contributor').slice(0, 140),
    journalContext: (input.journalContext.trim() || 'Dialog•nosis').slice(0, 120),
    publishedDate: /^\d{4}-\d{2}-\d{2}$/.test(input.publishedDate)
      ? input.publishedDate
      : new Date().toISOString().slice(0, 10),
    readMin,
    words: wordCount,
    published: Boolean(input.published),
    featuredOnHome: Boolean(input.featuredOnHome),
    heroImage: (input.heroImage.trim() || GENERATED_PLATES[0].imageUrl).slice(0, 1500),
    heroCaption: input.heroCaption.trim().slice(0, 300),
    galleryImages: cleanGallery,
    body: cleanBody,
    quote: input.quote.trim().slice(0, 600),
    quoteBy: input.quoteBy.trim().slice(0, 160),
    callout: input.callout.trim().slice(0, 500),
  };

  const docRef = doc(db, 'posts', postId);
  const existsInCloud = cloudPosts.some((p) => p.id === postId);
  try {
    if (existsInCloud) {
      await updateDoc(docRef, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ...payload,
        authorId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      `posts/${postId}`
    );
  }
  await refreshCloudContent();
  return postId;
}

export function postToInput(st: EssayPost): PostInput {
  const fullBody =
    st.source === 'seed'
      ? [...st.body, ...st.sec2Body, ...st.sec3Body].filter(Boolean)
      : [...st.body].filter(Boolean);
  return {
    id: st.id,
    title: st.headline,
    deck: st.deck,
    category: st.category,
    status: st.status,
    authorName: st.authorName,
    authorRole: st.authorRole,
    journalContext: st.journalContext,
    publishedDate: st.publishedDate,
    published: st.published,
    featuredOnHome: st.featuredOnHome,
    heroImage: st.heroImage,
    heroCaption: st.heroCaption,
    galleryImages: [...(st.galleryImages || [])],
    body: fullBody.length ? fullBody : [st.deck],
    quote: st.quote,
    quoteBy: st.quoteBy,
    callout: st.callout,
  };
}

export async function togglePostPublished(st: EssayPost, published: boolean): Promise<void> {
  await saveCloudPost({ ...postToInput(st), published }, st.id);
}

export async function togglePostFeatured(st: EssayPost, featuredOnHome: boolean): Promise<void> {
  await saveCloudPost({ ...postToInput(st), featuredOnHome }, st.id);
}

export async function deleteCloudPost(postId: string): Promise<void> {
  if (!authState.isAdmin) throw new Error('Administrator sign-in required.');
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `posts/${postId}`);
  }
  await refreshCloudContent();
}

export async function compressImageFile(file: File): Promise<{ blob: Blob; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxW = 1200;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        let quality = 0.82;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 360000 && quality > 0.35) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Could not encode image.'));
              return;
            }
            resolve({ blob, dataUrl });
          },
          'image/jpeg',
          quality
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadEditorialImage(opts: {
  existingMediaId?: string;
  file?: File;
  externalUrl?: string;
  title: string;
  caption: string;
  category: string;
  featuredOnHome: boolean;
}): Promise<{ mediaId: string; postRef: string; previewUrl: string }> {
  const user = auth.currentUser;
  if (!user || !authState.isAdmin) {
    throw new Error('Administrator sign-in is required to upload or edit images.');
  }
  const mediaId = sanitizeId(opts.existingMediaId || `plate-${Date.now()}`);
  const existingPlate = opts.existingMediaId
    ? getAllMediaPlates().find((m) => m.id === mediaId)
    : undefined;
  const existsInCloud = cloudMedia.some((m) => m.id === mediaId);

  let finalImageUrl = (opts.externalUrl || '').trim();
  let storageSuccess = false;

  if (opts.file) {
    const { blob, dataUrl } = await compressImageFile(opts.file);
    try {
      const storageRef = ref(storage, `editorial/${user.uid}/${mediaId}-${Date.now()}.jpg`);
      await Promise.race([
        uploadBytes(storageRef, blob, { contentType: 'image/jpeg' }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Storage timeout')), 4500)),
      ]);
      finalImageUrl = await getDownloadURL(storageRef);
      storageSuccess = true;
    } catch {
      // Fallback to compact compressed dataUrl stored strictly inside /media/{mediaId} (<400KB)
      finalImageUrl = dataUrl;
    }
  } else if (!finalImageUrl && existingPlate) {
    finalImageUrl = existingPlate.imageUrl;
  }

  if (!finalImageUrl) {
    throw new Error('Provide an image file or valid image URL.');
  }

  const boundedUrl = finalImageUrl.slice(0, 400000);
  const baseFields = {
    title: (opts.title.trim() || existingPlate?.title || 'Editorial Plate').slice(0, 180),
    caption: opts.caption.trim().slice(0, 320),
    category: (opts.category || existingPlate?.category || 'clinical').slice(0, 60),
    imageUrl: boundedUrl,
    published: true,
    featuredOnHome: Boolean(opts.featuredOnHome),
  };

  try {
    if (existsInCloud) {
      await updateDoc(doc(db, 'media', mediaId), baseFields);
    } else {
      await setDoc(doc(db, 'media', mediaId), {
        ...baseFields,
        uploaderId: user.uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      `media/${mediaId}`
    );
  }

  await refreshCloudContent();
  return {
    mediaId,
    postRef: storageSuccess || boundedUrl.length <= 1500 ? boundedUrl : `media:${mediaId}`,
    previewUrl: boundedUrl,
  };
}

export async function toggleMediaFeatured(mediaId: string, featuredOnHome: boolean): Promise<void> {
  if (!authState.isAdmin || !auth.currentUser) throw new Error('Administrator sign-in required.');
  const existing = getAllMediaPlates().find((m) => m.id === mediaId);
  if (!existing) return;
  const existsInCloud = cloudMedia.some((m) => m.id === mediaId);
  try {
    if (existsInCloud) {
      await updateDoc(doc(db, 'media', mediaId), {
        title: existing.title,
        caption: existing.caption,
        category: existing.category,
        imageUrl: existing.imageUrl,
        published: existing.published,
        featuredOnHome,
      });
    } else {
      await setDoc(doc(db, 'media', mediaId), {
        title: existing.title,
        caption: existing.caption,
        category: existing.category,
        imageUrl: existing.imageUrl,
        published: true,
        featuredOnHome,
        uploaderId: auth.currentUser.uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      `media/${mediaId}`
    );
  }
  await refreshCloudContent();
}

export async function deleteCloudMedia(mediaId: string): Promise<void> {
  if (!authState.isAdmin) throw new Error('Administrator sign-in required.');
  try {
    await deleteDoc(doc(db, 'media', mediaId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `media/${mediaId}`);
  }
  await refreshCloudContent();
}

export async function loadPostComments(postId: string): Promise<CommentItem[]> {
  const path = `posts/${postId}/comments`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        by: String(data.authorName || 'Reader'),
        at: new Date().toISOString(),
        text: String(data.text || ''),
        authorId: String(data.authorId || ''),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addCloudComment(postId: string, text: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Please sign in with Google to post a comment on a published essay.');
  }
  const commentId = sanitizeId(`cm-${Date.now()}`);
  const path = `posts/${postId}/comments/${commentId}`;
  try {
    await setDoc(doc(db, `posts/${postId}/comments`, commentId), {
      postId,
      authorId: user.uid,
      authorName: (user.displayName || user.email || 'Reader').slice(0, 100),
      text: text.trim().slice(0, 1500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncStarterEssaysToCloud(today: Date): Promise<number> {
  if (!authState.isAdmin || !auth.currentUser) {
    throw new Error('Administrator sign-in required.');
  }
  const seed = createSeedState(today);
  let count = 0;
  for (const st of seed.posts) {
    if (cloudPosts.some((cp) => cp.id === st.id)) continue;
    await saveCloudPost(postToInput(st), st.id);
    count++;
  }
  return count;
}
