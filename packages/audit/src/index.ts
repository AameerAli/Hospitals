import type { DatabaseExecutor } from '@hospitalos/database';
import {
  generateId,
  utcNow,
  type ApprovalStatus,
  type AuditActionType,
  type AuditEvent,
  type RequestContext,
  type Role,
} from '@hospitalos/domain';

const REDACTED_KEYS = new Set([
  'password',
  'passwordHash',
  'password_hash',
  'token',
  'secret',
  'apiKey',
  'api_key',
  'authorization',
  'cookie',
  'jwtSecret',
]);

export function redactSensitiveFields(obj: Record<string, unknown> | null | undefined): Record<string, unknown> | null {
  if (!obj) return null;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (REDACTED_KEYS.has(k)) {
      out[k] = '[REDACTED]';
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      out[k] = redactSensitiveFields(v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export interface DiffEntry {
  field: string;
  previousValue: unknown;
  newValue: unknown;
  changeType: 'added' | 'removed' | 'changed' | 'unchanged';
}

export function computeDiff(
  prev: Record<string, unknown> | null | undefined,
  next: Record<string, unknown> | null | undefined
): { changedFields: string[]; entries: DiffEntry[] } {
  const p = prev ?? {};
  const n = next ?? {};
  const keys = Array.from(new Set([...Object.keys(p), ...Object.keys(n)]));
  const changedFields: string[] = [];
  const entries: DiffEntry[] = [];

  for (const field of keys) {
    if (field === 'updatedAt' || field === 'updated_at') continue;
    const pv = p[field];
    const nv = n[field];
    const pMissing = pv === undefined || pv === null;
    const nMissing = nv === undefined || nv === null;
    const equal = JSON.stringify(pv) === JSON.stringify(nv);

    if (equal) {
      entries.push({ field, previousValue: pv ?? null, newValue: nv ?? null, changeType: 'unchanged' });
    } else if (pMissing && !nMissing) {
      changedFields.push(field);
      entries.push({ field, previousValue: null, newValue: nv, changeType: 'added' });
    } else if (!pMissing && nMissing) {
      changedFields.push(field);
      entries.push({ field, previousValue: pv, newValue: null, changeType: 'removed' });
    } else {
      changedFields.push(field);
      entries.push({ field, previousValue: pv, newValue: nv, changeType: 'changed' });
    }
  }

  return { changedFields, entries };
}

async function computeEventHash(payload: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface RecordAuditInput {
  ctx: RequestContext;
  actionType: AuditActionType;
  entityType: string;
  entityId: string;
  entityDisplayName: string;
  previousValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  changeReason?: string;
  approvalStatus?: ApprovalStatus;
}

export class AuditEngine {
  async record(db: DatabaseExecutor, input: RecordAuditInput): Promise<AuditEvent> {
    const prevClean = redactSensitiveFields(input.previousValues);
    const nextClean = redactSensitiveFields(input.newValues);
    const { changedFields } = computeDiff(prevClean, nextClean);

    const lastRow = await db.queryOne<{ event_hash: string }>(
      'SELECT event_hash FROM audit_events WHERE tenant_id = ? ORDER BY timestamp_utc DESC, rowid DESC LIMIT 1',
      [input.ctx.tenantId]
    );
    const versionRow = await db.queryOne<{ max_v: number | null }>(
      'SELECT MAX(version_number) as max_v FROM audit_events WHERE tenant_id = ? AND entity_type = ? AND entity_id = ?',
      [input.ctx.tenantId, input.entityType, input.entityId]
    );

    const eventId = generateId();
    const timestampUtc = utcNow();
    const prevHash = lastRow?.event_hash ?? null;
    const versionNumber = (versionRow?.max_v ?? 0) + 1;
    const approvalStatus: ApprovalStatus = input.approvalStatus ?? 'published';

    const hashInput = JSON.stringify({
      eventId,
      tenantId: input.ctx.tenantId,
      actorUserId: input.ctx.userId,
      actionType: input.actionType,
      entityType: input.entityType,
      entityId: input.entityId,
      changedFields,
      prevClean,
      nextClean,
      timestampUtc,
      prevHash,
    });
    const eventHash = await computeEventHash(hashInput);

    await db.execute(
      `INSERT INTO audit_events (
        event_id, tenant_id, actor_user_id, actor_role, actor_name_snapshot,
        action_type, entity_type, entity_id, entity_display_name,
        previous_values_json, new_values_json, changed_fields_json,
        change_reason, timestamp_utc, request_id, session_id,
        ip_address, user_agent, approval_status, version_number,
        prev_hash, event_hash
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        eventId,
        input.ctx.tenantId,
        input.ctx.userId,
        input.ctx.userRole,
        input.ctx.userName,
        input.actionType,
        input.entityType,
        input.entityId,
        input.entityDisplayName,
        prevClean ? JSON.stringify(prevClean) : null,
        nextClean ? JSON.stringify(nextClean) : null,
        JSON.stringify(changedFields),
        input.changeReason ?? '',
        timestampUtc,
        input.ctx.requestId,
        input.ctx.sessionId ?? null,
        input.ctx.ipAddress ?? null,
        input.ctx.userAgent ?? null,
        approvalStatus,
        versionNumber,
        prevHash,
        eventHash,
      ]
    );

    return {
      eventId,
      tenantId: input.ctx.tenantId,
      actorUserId: input.ctx.userId,
      actorRole: input.ctx.userRole,
      actorNameSnapshot: input.ctx.userName,
      actionType: input.actionType,
      entityType: input.entityType,
      entityId: input.entityId,
      entityDisplayName: input.entityDisplayName,
      previousValues: prevClean,
      newValues: nextClean,
      changedFields,
      changeReason: input.changeReason ?? '',
      timestampUtc,
      requestId: input.ctx.requestId,
      sessionId: input.ctx.sessionId ?? null,
      ipAddress: input.ctx.ipAddress ?? null,
      userAgent: input.ctx.userAgent ?? null,
      approvalStatus,
      versionNumber,
      prevHash,
      eventHash,
    };
  }

  private mapRow(row: Record<string, unknown>): AuditEvent {
    return {
      eventId: String(row.event_id),
      tenantId: String(row.tenant_id),
      actorUserId: String(row.actor_user_id),
      actorRole: row.actor_role as Role,
      actorNameSnapshot: String(row.actor_name_snapshot),
      actionType: row.action_type as AuditActionType,
      entityType: String(row.entity_type),
      entityId: String(row.entity_id),
      entityDisplayName: String(row.entity_display_name),
      previousValues: row.previous_values_json ? JSON.parse(String(row.previous_values_json)) : null,
      newValues: row.new_values_json ? JSON.parse(String(row.new_values_json)) : null,
      changedFields: row.changed_fields_json ? JSON.parse(String(row.changed_fields_json)) : [],
      changeReason: String(row.change_reason ?? ''),
      timestampUtc: String(row.timestamp_utc),
      requestId: String(row.request_id),
      sessionId: row.session_id ? String(row.session_id) : null,
      ipAddress: row.ip_address ? String(row.ip_address) : null,
      userAgent: row.user_agent ? String(row.user_agent) : null,
      approvalStatus: row.approval_status as ApprovalStatus,
      versionNumber: Number(row.version_number ?? 1),
      prevHash: row.prev_hash ? String(row.prev_hash) : null,
      eventHash: String(row.event_hash),
    };
  }

  async list(
    db: DatabaseExecutor,
    tenantId: string,
    filters: {
      entityType?: string;
      entityId?: string;
      actorUserId?: string;
      actorRole?: string;
      actionType?: string;
      approvalStatus?: string;
      dateFrom?: string;
      dateTo?: string;
      limit?: number;
      offset?: number;
    } = {}
  ): Promise<{ events: AuditEvent[]; total: number }> {
    const clauses: string[] = ['tenant_id = ?'];
    const params: unknown[] = [tenantId];

    if (filters.entityType) {
      clauses.push('entity_type = ?');
      params.push(filters.entityType);
    }
    if (filters.entityId) {
      clauses.push('entity_id = ?');
      params.push(filters.entityId);
    }
    if (filters.actorUserId) {
      clauses.push('actor_user_id = ?');
      params.push(filters.actorUserId);
    }
    if (filters.actorRole) {
      clauses.push('actor_role = ?');
      params.push(filters.actorRole);
    }
    if (filters.actionType) {
      clauses.push('action_type = ?');
      params.push(filters.actionType);
    }
    if (filters.approvalStatus) {
      clauses.push('approval_status = ?');
      params.push(filters.approvalStatus);
    }
    if (filters.dateFrom) {
      clauses.push('timestamp_utc >= ?');
      params.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      clauses.push('timestamp_utc <= ?');
      params.push(filters.dateTo);
    }

    const where = clauses.join(' AND ');
    const countRow = await db.queryOne<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM audit_events WHERE ${where}`, params);
    const limit = Math.min(filters.limit ?? 50, 200);
    const offset = Math.max(filters.offset ?? 0, 0);

    const rows = await db.query<Record<string, unknown>>(
      `SELECT * FROM audit_events WHERE ${where} ORDER BY timestamp_utc DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return { events: rows.map((r) => this.mapRow(r)), total: Number(countRow?.cnt ?? 0) };
  }

  async getById(db: DatabaseExecutor, tenantId: string, eventId: string): Promise<AuditEvent | null> {
    const row = await db.queryOne<Record<string, unknown>>(
      'SELECT * FROM audit_events WHERE tenant_id = ? AND event_id = ?',
      [tenantId, eventId]
    );
    return row ? this.mapRow(row) : null;
  }
}
