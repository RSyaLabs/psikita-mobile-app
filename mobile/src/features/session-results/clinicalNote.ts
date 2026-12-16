import { ApiError } from "@/api/client";
import type { CreateSoapNoteDto, NoteResponseDto } from "@/types/api";

type Note = NoteResponseDto;
type Soap = CreateSoapNoteDto;
type Operations = {
  create: () => Promise<Note>;
  update: (id: string, version: number) => Promise<Note>;
  finalize: (id: string, version: number) => Promise<Note>;
  remember: (note: Note) => void;
  reload?: () => Promise<Note[]>;
};

function sameContent(note: Note, dto: Soap) {
  return note.soap?.subjective === dto.subjective &&
    note.soap.objective === dto.objective &&
    note.soap.assessment === dto.assessment && note.soap.plan === dto.plan;
}

function checked(note: Note | undefined, consultationId: string, expectedId?: string) {
  if (!note?.id || (expectedId && note.id !== expectedId) ||
      note.consultationId !== consultationId || !note.soap ||
      !note.version || !Number.isSafeInteger(note.version) || note.version < 1 ||
      (note.status !== "COMPLETED" && note.status !== "DRAFT")) {
    throw new Error("Catatan sesi belum dapat diverifikasi.");
  }
  return { ...note, version: note.version };
}

export async function reconcileClinicalNote(
  consultationId: string,
  dto: Soap,
  notes: Note[],
  previous: Note | undefined,
  operations: Operations,
) {
  const candidates = notes.filter(n => n.consultationId === consultationId && n.soap);
  const matches = candidates.filter(n => sameContent(n, dto));
  if (!previous && matches.length > 1) throw new Error("Ada beberapa catatan yang sama.");
  const existing = previous ? candidates.find(n => n.id === previous.id) : matches[0];
  if (previous && !existing) throw new Error("Catatan sebelumnya belum ditemukan.");

  let note = checked(existing ?? await operations.create(), consultationId, previous?.id);
  if (!sameContent(note, dto)) {
    // Only edit the draft saved by this submission, never a different clinical record.
    if (!previous?.soap || previous.consultationId !== consultationId ||
        previous.status !== "DRAFT" || note.status !== "DRAFT" ||
        previous.version !== note.version || !sameContent(note, previous.soap)) {
      throw new Error("Catatan klinis telah berubah atau sudah final.");
    }
    const updated = checked(await operations.update(note.id, note.version), consultationId, note.id);
    if (updated.version <= note.version || !sameContent(updated, dto)) {
      throw new Error("Perubahan catatan belum terkonfirmasi.");
    }
    note = updated;
  }
  operations.remember(note);
  if (note.status === "COMPLETED") return;
  try {
    const final = checked(await operations.finalize(note.id, note.version), consultationId, note.id);
    if (final.status !== "COMPLETED" || final.version < note.version || !sameContent(final, dto)) {
      throw new Error("Finalisasi belum terkonfirmasi.");
    }
    operations.remember(final);
  } catch (err) {
    if (!(err instanceof ApiError && err.statusCode >= 500) || !operations.reload) {
      throw err;
    }
    const latestNotes = await operations.reload();
    const matches = latestNotes.filter(n => n.id === note.id);
    if (matches.length !== 1) throw err;
    const fresh = checked(matches[0], consultationId, note.id);
    if (fresh.version < note.version || !sameContent(fresh, dto)) {
      throw err;
    }
    if (fresh.status === "COMPLETED") {
      operations.remember(fresh);
      return;
    }
    if (fresh.status === "DRAFT") {
      operations.remember(fresh);
      const retried = checked(await operations.finalize(fresh.id, fresh.version), consultationId, fresh.id);
      if (retried.status !== "COMPLETED" || retried.version < fresh.version || !sameContent(retried, dto)) {
        throw new Error("Finalisasi belum terkonfirmasi.");
      }
      operations.remember(retried);
      return;
    }
    throw err;
  }
}
