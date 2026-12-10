"use client";

import { useEffect, useState } from "react";
import * as tus from "tus-js-client";
import { httpsCallable } from "firebase/functions";
import { collection, doc, updateDoc, getDocs, query, orderBy } from "firebase/firestore";
import { functions, db } from "@/lib/firebase";
import { useRequireAuth } from "@/lib/useRequireAuth";
import { isAdmin } from "@/lib/admin";

const SUBJECT_LABEL: Record<string, string> = { music: "Music", art: "Art" };

const createBunnyUpload = httpsCallable(functions, "createBunnyUpload");
const createLessonFn = httpsCallable(functions, "createLesson");
const deleteLessonFn = httpsCallable(functions, "deleteLesson");

type QueueItem = {
  id: string;
  file: File;
  title: string;
  state: "ready" | "uploading" | "saving" | "done" | "error";
  progress: number;
  error?: string;
};

// "03_Mixing the vocals.MP4" -> "Mixing the vocals"
function titleFromFilename(name: string): string {
  return name
    .replace(/\.[^.]+$/, "")
    .replace(/^\s*\d+\s*[-_.)]\s*/, "")
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export default function LessonUploadPage() {
  const { user, loading: authLoading } = useRequireAuth();
  const [subjectId, setSubjectId] = useState("music");
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const [running, setRunning] = useState(false);
  const [existingLessons, setExistingLessons] = useState<any[] | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [subjectOptions, setSubjectOptions] = useState<{ id: string; name: string }[]>([
    { id: "music", name: "Music" },
    { id: "art", name: "Art" },
  ]);

  const isAdminUser = !authLoading && isAdmin(user?.email);

  async function loadExisting() {
    // Subjects added in the Firebase console show up here straight away.
    const subjSnap = await getDocs(query(collection(db, "subjects"), orderBy("order", "asc")));
    if (!subjSnap.empty) setSubjectOptions(subjSnap.docs.map((d) => ({ id: d.id, name: d.data().name ?? d.id })));
    const snap = await getDocs(query(collection(db, "lessons"), orderBy("createdAt", "desc")));
    setExistingLessons(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  }

  useEffect(() => {
    if (isAdminUser) loadExisting();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdminUser]);

  async function togglePin(lessonId: string, current: boolean) {
    try {
      await updateDoc(doc(db, "lessons", lessonId), { pinned: !current });
      setExistingLessons((prev) => (prev ?? []).map((l) => (l.id === lessonId ? { ...l, pinned: !current } : l)));
    } catch (err: any) {
      // Admin-only tool, but same silent-failure pattern as everywhere else fixed tonight — no
      // error meant a failed pin toggle just looked like the click did nothing.
      alert(err.message ?? "Couldn't update that lesson — please try again.");
    }
  }

  async function updateOrder(lessonId: string, newOrder: number) {
    if (!Number.isFinite(newOrder)) return;
    try {
      await updateDoc(doc(db, "lessons", lessonId), { order: newOrder });
      setExistingLessons((prev) => (prev ?? []).map((l) => (l.id === lessonId ? { ...l, order: newOrder } : l)));
    } catch (err: any) {
      alert(err.message ?? "Couldn't update that lesson's order — please try again.");
    }
  }

  async function handleDeleteLesson(lessonId: string, title: string) {
    if (!confirm(`Delete "${title}"? This removes its video and everyone's progress on it. This can't be undone.`)) return;
    setDeletingId(lessonId);
    try {
      await deleteLessonFn({ lessonId });
      setExistingLessons((prev) => (prev ?? []).filter((l) => l.id !== lessonId));
    } catch (err: any) {
      alert(err.message ?? "Couldn't delete this lesson.");
    } finally {
      setDeletingId(null);
    }
  }

  if (authLoading || !user) return <p className="text-ink/50 text-center py-16">Loading…</p>;

  if (!isAdminUser) {
    return <p className="text-center py-16 text-ink/60">This page is for the Astryks team only.</p>;
  }

  function addFiles(list: FileList | File[]) {
    const videos = Array.from(list).filter((f) => f.type.startsWith("video/") || /\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name));
    if (videos.length === 0) return;
    // Natural filename order (lesson 2 before lesson 10) so a whole folder drops in the right sequence.
    videos.sort((x, y) => x.name.localeCompare(y.name, undefined, { numeric: true }));
    setQueue((q) => [
      ...q,
      ...videos.map((file, i) => ({ id: `${Date.now()}-${i}-${file.name}`, file, title: titleFromFilename(file.name), state: "ready" as const, progress: 0 })),
    ]);
  }

  const patch = (id: string, p: Partial<QueueItem>) => setQueue((q) => q.map((it) => (it.id === id ? { ...it, ...p } : it)));

  async function uploadOne(item: QueueItem, order: number) {
    patch(item.id, { state: "uploading", progress: 0, error: undefined });
    try {
      const result = await createBunnyUpload({ title: item.title });
      const { videoId, libraryId, signature, expirationTime } = result.data as {
        videoId: string;
        libraryId: string;
        signature: string;
        expirationTime: number;
      };
      await new Promise<void>((resolve, reject) => {
        const upload = new tus.Upload(item.file, {
          endpoint: "https://video.bunnycdn.com/tusupload",
          retryDelays: [0, 3000, 5000, 10000, 20000],
          headers: { AuthorizationSignature: signature, AuthorizationExpire: String(expirationTime), VideoId: videoId, LibraryId: libraryId },
          metadata: { filetype: item.file.type, title: item.title },
          onError: reject,
          onProgress: (up, total) => patch(item.id, { progress: Math.round((up / total) * 100) }),
          onSuccess: () => resolve(),
        });
        upload.start();
      });
      patch(item.id, { state: "saving", progress: 100 });
      // Playback credentials are written server-side into the gated lessonPlayback doc, never onto
      // the public lessons doc — see createLesson in functions/index.js.
      await createLessonFn({ subjectId, title: item.title, order, pinned: false, bunnyVideoId: videoId, bunnyLibraryId: libraryId });
      patch(item.id, { state: "done" });
    } catch (err: any) {
      patch(item.id, { state: "error", error: err?.message ?? "Upload failed" });
    }
  }

  async function startUploads() {
    if (running) return;
    setRunning(true);
    // New lessons continue after the highest order already in this subject.
    let next = Math.max(0, ...(existingLessons ?? []).filter((l) => l.subjectId === subjectId).map((l) => l.order ?? 0)) + 1;
    for (const item of queue.filter((it) => it.state === "ready" || it.state === "error")) {
      await uploadOne(item, next);
      next += 1;
    }
    setRunning(false);
    loadExisting();
  }

  const pending = queue.filter((it) => it.state === "ready" || it.state === "error").length;

  return (
    <div className="max-w-2xl mx-auto py-8 pb-24">
      <h1 className="font-display text-2xl font-semibold mb-1">Add lessons</h1>
      <p className="text-sm text-ink/50 mb-5">Drag in one video or a whole folder. Each file becomes a lesson, in filename order.</p>

      <label className="block text-xs font-semibold uppercase tracking-wide text-ink/50 mb-1">Subject</label>
      <select className="input mb-4" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} disabled={running}>
        {subjectOptions.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>

      <label
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}
        className={`flex flex-col items-center justify-center text-center gap-2 rounded-3xl border-2 border-dashed px-6 py-12 cursor-pointer transition-colors ${dragging ? "border-brand bg-brandLight" : "border-ink/20 bg-white hover:bg-ink/5"}`}
      >
        <span className="text-4xl">🎬</span>
        <span className="font-display font-semibold">{dragging ? "Drop to add" : "Drag videos here"}</span>
        <span className="text-xs text-ink/50">or click to choose files · mp4, mov, webm</span>
        <input type="file" accept="video/*" multiple className="hidden" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
      </label>

      {queue.length > 0 && (
        <div className="mt-4 space-y-2">
          {queue.map((it) => (
            <div key={it.id} className="rounded-xl border border-ink/10 bg-white p-3">
              <div className="flex items-center gap-2">
                <input
                  className="input py-1.5 text-sm flex-1 min-w-0"
                  value={it.title}
                  onChange={(e) => patch(it.id, { title: e.target.value })}
                  disabled={it.state !== "ready" && it.state !== "error"}
                  aria-label="Lesson title"
                />
                <span className="text-xs w-20 text-right flex-shrink-0 text-ink/50">
                  {it.state === "ready" && `${(it.file.size / 1048576).toFixed(0)} MB`}
                  {it.state === "uploading" && `${it.progress}%`}
                  {it.state === "saving" && "Saving…"}
                  {it.state === "done" && "✓ Added"}
                  {it.state === "error" && <span className="text-red-600">Failed</span>}
                </span>
                {(it.state === "ready" || it.state === "error") && !running && (
                  <button onClick={() => setQueue((q) => q.filter((x) => x.id !== it.id))} className="text-ink/40 hover:text-ink px-1" aria-label="Remove">✕</button>
                )}
              </div>
              {(it.state === "uploading" || it.state === "saving") && (
                <div className="h-1.5 rounded-full bg-ink/10 mt-2 overflow-hidden">
                  <div className="h-full bg-brand transition-all" style={{ width: `${it.progress}%` }} />
                </div>
              )}
              {it.error && <p className="text-xs text-red-600 mt-1">{it.error}</p>}
            </div>
          ))}
          <div className="flex gap-2 pt-1">
            <button onClick={startUploads} disabled={running || pending === 0} className="btn-primary flex-1">
              {running ? "Uploading…" : pending === 0 ? "All done" : `Upload ${pending} lesson${pending === 1 ? "" : "s"}`}
            </button>
            {!running && queue.some((q) => q.state === "done") && (
              <button onClick={() => setQueue((q) => q.filter((x) => x.state !== "done"))} className="btn-secondary px-4">Clear done</button>
            )}
          </div>
          {running && <p className="text-xs text-ink/50">Keep this tab open until every upload finishes.</p>}
        </div>
      )}

      <div className="mt-10">
        <h2 className="font-display text-lg font-semibold mb-3">Manage lessons</h2>
        {existingLessons === null ? (
          <p className="text-sm text-ink/40">Loading…</p>
        ) : existingLessons.length === 0 ? (
          <p className="text-sm text-ink/40">No lessons yet.</p>
        ) : (
          <div className="space-y-2">
            {[...existingLessons]
              .sort((a, b) => (a.subjectId ?? "").localeCompare(b.subjectId ?? "") || (a.order ?? 0) - (b.order ?? 0))
              .map((l) => (
              <div key={l.id} className="flex items-center gap-3 p-3 rounded-xl border border-ink/10 bg-white">
                <input
                  type="number"
                  defaultValue={l.order ?? 1}
                  onBlur={(e) => {
                    const next = parseInt(e.target.value, 10);
                    if (next !== l.order) updateOrder(l.id, next);
                  }}
                  title="Order within this subject — lower numbers come first"
                  className="w-14 text-sm text-center rounded-lg border border-ink/10 py-1.5 flex-shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{l.title}</p>
                  <p className="text-xs text-ink/40">{SUBJECT_LABEL[l.subjectId] ?? l.subjectId}</p>
                </div>
                <button
                  onClick={() => togglePin(l.id, !!l.pinned)}
                  className={l.pinned ? "btn-primary text-xs px-3 py-1.5" : "btn-secondary text-xs px-3 py-1.5"}
                >
                  {l.pinned ? "📌 Pinned" : "Pin"}
                </button>
                <button
                  onClick={() => handleDeleteLesson(l.id, l.title)}
                  disabled={deletingId === l.id}
                  className="text-xs text-red-600 hover:underline px-2"
                >
                  {deletingId === l.id ? "Deleting…" : "Delete"}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
