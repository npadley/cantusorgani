/**
 * The corrections table (workers/corrections, migration 0002) as the admin
 * screen reads and changes it. Every statement is parameterised; every status
 * change names the status it expects, so two editors acting on one row at once
 * cannot both succeed.
 */

/** The part of Cloudflare's D1 binding the admin code uses. */
export interface D1Like {
  prepare(sql: string): D1StatementLike;
  batch<T = unknown>(statements: D1StatementLike[]): Promise<{ results?: T[]; meta?: { changes?: number } }[]>;
}
export interface D1StatementLike {
  bind(...values: unknown[]): D1StatementLike;
  all<T>(): Promise<{ results?: T[] }>;
  first<T>(): Promise<T | null>;
  run(): Promise<{ meta?: { changes?: number } }>;
}

export const ROW_STATUSES = ["pending", "approved", "queued", "accepted", "rejected", "duplicate"] as const;
export type RowStatus = (typeof ROW_STATUSES)[number];

export interface Row {
  readonly id: number;
  readonly piece_id: string;
  readonly target: string | null;
  readonly field: string;
  readonly proposed: string;
  readonly note: string;
  readonly status: RowStatus;
  readonly source: "reader" | "editor";
  readonly commit_sha: string | null;
  readonly editor_email: string | null;
  readonly reason: string | null;
  readonly batch_id: string | null;
  readonly pr_number: number | null;
  /** A review's: what the editor was shown (a fingerprint, or a part's start and length). */
  readonly seen: string | null;
  readonly resolved_by: number | null;
  readonly duplicate_of: number | null;
  readonly created_at: string;
  readonly updated_at: string | null;
}

/** Marks a reader's report closed by naming the change that fixed it. Only
 * markFixed leaves this reason on an accepted row; the public Worker reads it
 * too (PUBLIC_ROWS, workers/corrections/src/status.ts). */
const ALREADY_FIXED = "already fixed";
export function isAlreadyFixed(row: Row): boolean {
  return row.source === "reader" && row.status === "accepted" && row.batch_id === null && row.resolved_by === null &&
    row.commit_sha !== null && row.reason === ALREADY_FIXED;
}

const COLUMNS = "id, piece_id, target, field, proposed, note, status, source, commit_sha, editor_email, " +
  "reason, batch_id, pr_number, seen, created_at, updated_at, resolved_by, duplicate_of";

/** The only columns move() may set: identifiers are never taken from input. */
const SETTABLE = new Set(["target", "field", "proposed", "editor_email", "reason"]);

export interface Store {
  list(statuses: readonly RowStatus[], limit: number): Promise<readonly Row[]>;
  get(id: number): Promise<Row | null>;
  /** Moves a row from one status to another, and sets the given columns; false
   * when the row was no longer in `from` (someone else acted first). */
  move(id: number, from: RowStatus, to: RowStatus, set: Partial<Pick<Row, "target" | "field" | "proposed" |
    "editor_email" | "reason">>): Promise<boolean>;
  withdraw(id: number): Promise<boolean>;
  decide(id: number, verb: "reject" | "duplicate", reason: string, email: string):
    Promise<{ decidedAt: string; decisionId: number } | null>;
  undoDecision(id: number, decidedAt: string, decisionId: number): Promise<boolean>;
  resolveReport(id: number, fix: number, email: string): Promise<boolean>;
  /** Closes a reader's pending report as fixed by a commit already on main;
   * when it was closed (UTC), or null when it is no longer pending, or has changed since `row` was read. */
  markFixed(row: Row, fix: { commitSha: string; pr: number | null; email: string }): Promise<string | null>;
  /** Undoes the markFixed made at that time; false when the row has been decided again since, or the same report is pending again. */
  unmarkFixed(id: number, closedAt: string): Promise<boolean>;
  insertEdit(edit: { target: string; pieceId: string; field: string; proposed: string; note: string; email: string;
                     seen?: string }): Promise<number>;
  queueBatch(batchId: string, ids: readonly number[]): Promise<number>;
  unqueueBatch(batchId: string, to: RowStatus, reason: string | null): Promise<number>;
  setPullRequest(batchId: string, pr: number): Promise<number>;
  acceptBatch(batchId: string, commitSha: string): Promise<number>;
  log(email: string, action: string, correctionId: number | null, detail: string): Promise<void>;
  lastActor(id: number): Promise<{ email: string; action: string; at: string } | null>;
  actionsSince(email: string, seconds: number): Promise<number>;
  lastReviewed(): Promise<string | null>;
  /** Items an editor looked at and left a note on, unsettled. */
  skips(): Promise<readonly Skip[]>;
  skip(target: string, note: string, email: string): Promise<void>;
  unskip(target: string): Promise<boolean>;
}

export interface Skip { readonly target: string; readonly note: string; readonly editor_email: string; readonly at: string }

// Approval canonicalises field names. Compare their meaning and exact target/value.
// Choosing the pending survivor inside the UPDATE avoids a read/write race.
const canonicalField = (column: string) => `CASE ${column} WHEN 'printedPages' THEN 'printed_pages' WHEN 'startSystem' THEN 'start_system' WHEN 'gregobaseId' THEN 'chant' ELSE ${column} END`;
const pendingTwin = `(SELECT p.id FROM corrections p WHERE p.status = 'pending' AND p.id <> corrections.id
  AND COALESCE(p.target, 'piece:' || p.piece_id) = COALESCE(corrections.target, 'piece:' || corrections.piece_id)
  AND ${canonicalField("p.field")} = ${canonicalField("corrections.field")} AND p.proposed = corrections.proposed AND (corrections.field <> 'issue' OR COALESCE(p.seen,'') = COALESCE(corrections.seen,'')) ORDER BY p.id LIMIT 1)`;
const returnToReview = `status = CASE WHEN source = 'editor' THEN 'approved' WHEN ${pendingTwin} IS NOT NULL THEN 'duplicate' ELSE 'pending' END,
  duplicate_of = CASE WHEN source = 'reader' THEN ${pendingTwin} ELSE NULL END`;
const withdrawToReview = returnToReview.replace("THEN 'approved'", "THEN 'rejected'");

export function d1Store(db: D1Like): Store {
  return {
    async list(statuses, limit) {
      const marks = statuses.map((_, i) => `?${i + 1}`).join(", ");
      const { results } = await db.prepare(
        `SELECT ${COLUMNS} FROM corrections WHERE status IN (${marks}) ORDER BY created_at DESC, id DESC LIMIT ?${statuses.length + 1}`,
      ).bind(...statuses, limit).all<Row>();
      return results ?? [];
    },
    async get(id) {
      return db.prepare(`SELECT ${COLUMNS} FROM corrections WHERE id = ?1`).bind(id).first<Row>();
    },
    async move(id, from, to, set) {
      const names = Object.keys(set) as (keyof typeof set)[];
      if (names.some((n) => !SETTABLE.has(n))) throw new Error("move: not a settable column");
      const assignments = names.map((n, i) => `${n} = ?${i + 4}`);
      const sql = `UPDATE corrections SET status = ?1, updated_at = datetime('now')` +
        (assignments.length ? `, ${assignments.join(", ")}` : "") + " WHERE id = ?2 AND status = ?3 AND (status <> 'pending' OR resolved_by IS NULL)";
      const result = await db.prepare(sql).bind(to, id, from, ...names.map((n) => set[n] ?? null)).run();
      return (result.meta?.changes ?? 0) === 1;
    },
    async decide(id, verb, reason, email) {
      // Keep the decision and its audit ID together. Two decisions can share a timestamp.
      const [closed, logged] = await db.batch<{ decidedAt: string; decisionId: number }>([
        db.prepare(
          "UPDATE corrections SET status = ?1, reason = ?2, editor_email = ?3, updated_at = datetime('now') " +
          "WHERE id = ?4 AND status = 'pending' AND resolved_by IS NULL RETURNING updated_at AS decidedAt",
        ).bind(verb === "reject" ? "rejected" : "duplicate", reason || null, email, id),
        db.prepare(
          "INSERT INTO admin_log (email, action, correction_id, detail) " +
          "SELECT ?1, ?2, ?3, ?4 WHERE changes() = 1 RETURNING id AS decisionId",
        ).bind(email, verb, id, reason),
      ]);
      const decision = closed?.results?.[0];
      if (!decision) return null;
      const log = logged?.results?.[0];
      if (!log) throw new Error("Missing decision log entry");
      return { decidedAt: decision.decidedAt, decisionId: log.decisionId };
    },
    async undoDecision(id, decidedAt, decisionId) {
      const result = await db.prepare(
        "UPDATE corrections SET status = 'pending', reason = NULL, updated_at = datetime('now') " +
        "WHERE id = ?1 AND source = 'reader' AND status IN ('rejected', 'duplicate') AND updated_at = ?2 " +
        "AND ?3 = (SELECT MAX(id) FROM admin_log WHERE correction_id = ?1 AND action IN ('reject', 'duplicate'))",
      ).bind(id, decidedAt, decisionId).run();
      return (result.meta?.changes ?? 0) === 1;
    },
    async withdraw(id) {
      const result = await db.prepare(
        `UPDATE corrections SET ${withdrawToReview}, reason = CASE WHEN source = 'editor' THEN 'withdrawn before publishing' ELSE reason END,
          updated_at = datetime('now') WHERE id = ?1 AND status = 'approved'`,
      ).bind(id).run();
      return (result.meta?.changes ?? 0) === 1;
    },
    async resolveReport(id, fix, email) {
      const result = await db.prepare(
        "UPDATE corrections SET resolved_by = ?2, editor_email = ?3, updated_at = datetime('now') " +
        "WHERE id = ?1 AND status = 'pending' AND source = 'reader' AND resolved_by IS NULL " +
        "AND EXISTS (SELECT 1 FROM corrections f WHERE f.id = ?2 " +
        "AND f.source = 'editor' AND f.status IN ('approved', 'queued') AND (" +
        "(corrections.field='sections' AND f.field='sections' AND f.target='sections:' || corrections.piece_id) OR " +
        "(corrections.field='issue' AND f.field='source' AND f.target=corrections.target " +
        "AND EXISTS(SELECT 1 FROM typeset_snapshots s WHERE s.correction_id=f.id))))",
      ).bind(id, fix, email).run();
      return (result.meta?.changes ?? 0) === 1;
    },
    async markFixed(row, fix) {
      const closed = await db.prepare(
        "UPDATE corrections SET status = 'accepted', commit_sha = ?2, pr_number = ?3, editor_email = ?4, reason = ?5, " +
        "updated_at = datetime('now') WHERE id = ?1 AND status = 'pending' AND source = 'reader' AND resolved_by IS NULL AND batch_id IS NULL " +
        "AND field = ?6 AND proposed = ?7 AND target IS ?8 AND updated_at IS ?9 RETURNING updated_at",
      ).bind(row.id, fix.commitSha, fix.pr, fix.email, ALREADY_FIXED, row.field, row.proposed, row.target, row.updated_at)
        .first<{ updated_at: string }>();
      return closed?.updated_at ?? null;
    },
    async unmarkFixed(id, closedAt) {
      const result = await db.prepare(
        "UPDATE corrections SET status = 'pending', commit_sha = NULL, pr_number = NULL, editor_email = NULL, reason = NULL, " +
        "updated_at = datetime('now') WHERE id = ?1 AND status = 'accepted' AND source = 'reader' AND resolved_by IS NULL " +
        `AND batch_id IS NULL AND updated_at = ?2 AND reason = ?3 AND ${pendingTwin} IS NULL`,
      ).bind(id, closedAt, ALREADY_FIXED).run();
      return (result.meta?.changes ?? 0) === 1;
    },
    async insertEdit(edit) {
      const row = await db.prepare(
        "INSERT INTO corrections (piece_id, target, field, proposed, note, status, source, editor_email, seen, updated_at) " +
        "VALUES (?1, ?2, ?3, ?4, ?5, 'approved', 'editor', ?6, ?7, datetime('now')) RETURNING id",
      ).bind(edit.pieceId, edit.target, edit.field, edit.proposed, edit.note, edit.email, edit.seen ?? null)
        .first<{ id: number }>();
      return row?.id ?? 0;
    },
    async queueBatch(batchId, ids) {
      const marks = ids.map((_, i) => `?${i + 2}`).join(", ");
      const result = await db.prepare(
        `UPDATE corrections SET status = 'queued', batch_id = ?1, updated_at = datetime('now') ` +
        `WHERE status = 'approved' AND id IN (${marks})`,
      ).bind(batchId, ...ids).run();
      return result.meta?.changes ?? 0;
    },
    async unqueueBatch(batchId, to, reason) {
      const result = await db.prepare(
        `UPDATE corrections SET ${to === "pending" ? returnToReview : "status = ?2"}, reason = ?3, batch_id = NULL, pr_number = NULL, ` +
        "updated_at = datetime('now') WHERE batch_id = ?1 AND status = 'queued'",
      ).bind(batchId, to, reason).run();
      return result.meta?.changes ?? 0;
    },
    async setPullRequest(batchId, pr) {
      const result = await db.prepare(
        "UPDATE corrections SET pr_number = ?2, updated_at = datetime('now') WHERE batch_id = ?1 AND status = 'queued'",
      ).bind(batchId, pr).run();
      return result.meta?.changes ?? 0;
    },
    async acceptBatch(batchId, commitSha) {
      const result = await db.prepare(
        "UPDATE corrections SET status = 'accepted', commit_sha = ?2, updated_at = datetime('now') " +
        "WHERE batch_id = ?1 AND status = 'queued'",
      ).bind(batchId, commitSha).run();
      return result.meta?.changes ?? 0;
    },
    async log(email, action, correctionId, detail) {
      await db.prepare("INSERT INTO admin_log (email, action, correction_id, detail) VALUES (?1, ?2, ?3, ?4)")
        .bind(email, action, correctionId, detail.slice(0, 500)).run();
    },
    async lastActor(id) {
      return db.prepare("SELECT email, action, at FROM admin_log WHERE correction_id = ?1 ORDER BY id DESC LIMIT 1")
        .bind(id).first<{ email: string; action: string; at: string }>();
    },
    async actionsSince(email, seconds) {
      const row = await db.prepare("SELECT COUNT(*) AS n FROM admin_log WHERE email = ?1 AND at > datetime('now', ?2)")
        .bind(email, `-${seconds} seconds`).first<{ n: number }>();
      return row?.n ?? 0;
    },
    async lastReviewed() {
      const row = await db.prepare("SELECT MAX(at) AS at FROM admin_log").first<{ at: string | null }>();
      return row?.at ?? null;
    },
    async skips() {
      const { results } = await db.prepare("SELECT target, note, editor_email, at FROM review_skips ORDER BY at DESC")
        .all<Skip>();
      return results ?? [];
    },
    async skip(target, note, email) {
      await db.prepare(
        "INSERT INTO review_skips (target, note, editor_email) VALUES (?1, ?2, ?3) " +
        "ON CONFLICT(target) DO UPDATE SET note = excluded.note, editor_email = excluded.editor_email, at = datetime('now')",
      ).bind(target, note, email).run();
    },
    async unskip(target) {
      const result = await db.prepare("DELETE FROM review_skips WHERE target = ?1").bind(target).run();
      return (result.meta?.changes ?? 0) === 1;
    },
  };
}
