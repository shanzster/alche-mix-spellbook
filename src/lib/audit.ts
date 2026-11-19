/**
 * Audit log — an append-only record of every privileged mutation a super admin
 * (or school admin) performs: school/user/verification/class/catalogue changes.
 * Read-only in the UI; written by the mutation helpers in admin.ts / schools.ts.
 *
 * Writes are BEST-EFFORT: a failed audit write (e.g. a permissions hiccup) must
 * never break the action that triggered it, so `logAudit` swallows its errors.
 *
 * Firestore (deploy rules): `auditLog/{autoId}` — create by admin/school-admin,
 * read by the super admin, or by a school admin for entries stamped with their
 * own schoolId; never updated or deleted (tamper-evident).
 */
import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  limit as fbLimit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { auth, db } from "./firebase";

export interface AuditTarget {
  type: "school" | "user" | "verification" | "class" | "card" | "item";
  id: string;
  label?: string;
}

export interface AuditEntry {
  id: string;
  at?: { seconds: number; nanoseconds: number } | null;
  actorUid: string;
  actorEmail: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  targetLabel?: string;
  details?: Record<string, unknown>;
  /** Tenant stamp — lets a school admin read their own school's trail. */
  schoolId?: string | null;
}

// The actor's schoolId, fetched once per session (audit writes are rare, but
// there's no need to re-read the profile on every one).
let actorSchoolId: Promise<string | null> | null = null;
let actorSchoolIdUid: string | null = null;
function getActorSchoolId(uid: string): Promise<string | null> {
  if (!actorSchoolId || actorSchoolIdUid !== uid) {
    actorSchoolIdUid = uid;
    actorSchoolId = getDoc(doc(db, "users", uid))
      .then((s) => (s.data()?.schoolId as string | undefined) ?? null)
      .catch(() => null);
  }
  return actorSchoolId;
}

/**
 * Record one privileged action. `action` is a dotted verb like "school.create"
 * or "user.delete". Never throws — callers can `await` it without a try/catch.
 */
export async function logAudit(
  action: string,
  target?: AuditTarget,
  details?: Record<string, unknown>,
): Promise<void> {
  try {
    const u = auth.currentUser;
    const schoolId = u ? await getActorSchoolId(u.uid) : null;
    await addDoc(collection(db, "auditLog"), {
      at: serverTimestamp(),
      actorUid: u?.uid ?? "unknown",
      actorEmail: u?.email ?? null,
      schoolId,
      action,
      ...(target
        ? { targetType: target.type, targetId: target.id, targetLabel: target.label ?? null }
        : {}),
      ...(details ? { details } : {}),
    });
  } catch (err) {
    console.warn("[audit] write failed (non-fatal):", action, err);
  }
}

/** Live, newest-first slice of the audit log. */
export function useAuditLog(max = 100) {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const q = query(collection(db, "auditLog"), orderBy("at", "desc"), fbLimit(max));
    return onSnapshot(
      q,
      (snap) => {
        setEntries(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditEntry, "id">) })));
        setLoading(false);
      },
      (err) => {
        console.error("useAuditLog:", err);
        setLoading(false);
      },
    );
  }, [max]);
  return { entries, loading };
}

/**
 * A school admin's own audit trail — entries stamped with their schoolId
 * (filtered in the database per R2; rules only admit matching docs). Sorted
 * client-side because an equality filter + orderBy would need a composite
 * index; the per-school slice is small. Entries from before schoolId
 * stamping existed (2026-11-16) are super-admin-visible only.
 */
// TODO: add a composite index (schoolId ASC, at DESC) so this can orderBy+limit
// in the database instead of over-fetching 500 docs and sorting client-side.
export function useSchoolAuditLog(schoolId: string | undefined, max = 100) {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!schoolId) {
      setLoading(false);
      return;
    }
    const q = query(collection(db, "auditLog"), where("schoolId", "==", schoolId), fbLimit(500));
    return onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditEntry, "id">) }));
        rows.sort((a, b) => (b.at?.seconds ?? 0) - (a.at?.seconds ?? 0));
        setEntries(rows.slice(0, max));
        setLoading(false);
      },
      (err) => {
        console.error("useSchoolAuditLog:", err);
        setLoading(false);
      },
    );
  }, [schoolId, max]);
  return { entries, loading };
}
