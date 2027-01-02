"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { styles, useAction } from "../auth/ui";

type Photo = { name: string; url: string };

// Everyone sees the photos. Only the admin page passes "admin", which adds upload and delete.
export default function Gallery({ admin = false }: { admin?: boolean }) {
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const { busy, error, run } = useAction();
  const bucket = () => supabase().storage.from("gallery");

  async function load() {
    const { data, error } = await bucket().list("", { limit: 100, sortBy: { column: "created_at", order: "desc" } });
    if (error) throw new Error(error.message);
    setPhotos(data.filter((f) => !f.name.startsWith(".")).map((f) => ({ name: f.name, url: bucket().getPublicUrl(f.name).data.publicUrl })));
  }
  useEffect(() => { run(load); }, []);

  const upload = (input: HTMLInputElement) =>
    run(async () => {
      const file = input.files?.[0];
      input.value = "";
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) throw new Error("Choose a photo smaller than 5 MB.");
      const ext = file.name.split(".").pop()?.toLowerCase();
      const { error } = await bucket().upload(`${Date.now()}.${ext}`, file);
      if (error) throw new Error(error.message);
      await load();
    });

  const remove = (name: string) =>
    run(async () => {
      const { error } = await bucket().remove([name]);
      if (error) throw new Error(error.message);
      await load();
    });

  return (
    <>
      {admin && (
        <p><label>Add a photo (JPG, PNG or WebP, up to 5 MB) <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => upload(e.target)} /></label></p>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {!photos && !error && <p>Loading…</p>}
      {photos && !photos.length && <p>No photos yet.</p>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 12 }}>
        {photos?.map((p) => (
          <figure key={p.name} style={{ margin: 0 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt="Club event" style={{ width: "100%", aspectRatio: "4 / 3", objectFit: "cover", borderRadius: 8 }} />
            {admin && <button className="auth-ghost" disabled={busy} onClick={() => remove(p.name)}>Delete</button>}
          </figure>
        ))}
      </div>
    </>
  );
}