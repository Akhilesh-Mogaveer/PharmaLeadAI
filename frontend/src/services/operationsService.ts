import {
  ActivityApiRecord,
  ApiEnvelope,
  AuditLogApiRecord,
  NotificationApiRecord,
} from '@/types/api';
import { apiClient } from './apiClient';

export async function listConsentsApi(params?: { contact_id?: string; page?: number; page_size?: number }) {
  const res = await apiClient.get<ApiEnvelope<any[]>>('/compliance/consents', {
    params: { page: 1, page_size: 100, ...params },
  });
  return { items: res.data.data || [], meta: res.data.meta || {} };
}

export async function recordConsentApi(payload: {
  contact_id: string;
  purpose: string;
  channel: string;
  consent_status: string;
  source_method: string;
}) {
  const res = await apiClient.post<ApiEnvelope<any>>('/compliance/consents', payload);
  return res.data.data;
}

export async function listApprovedContentApi(params?: {
  status_filter?: string;
  lead_id?: string;
  page?: number;
  page_size?: number;
}) {
  const res = await apiClient.get<ApiEnvelope<any[]>>('/compliance/approved-content', {
    params: { page: 1, page_size: 100, ...params },
  });
  return { items: res.data.data || [], meta: res.data.meta || {} };
}

export async function submitApprovedContentApi(payload: {
  lead_id?: string;
  content_type?: string;
  subject: string;
  body: string;
  compliance_flags?: Record<string, unknown>;
}) {
  const res = await apiClient.post<ApiEnvelope<any>>('/compliance/approved-content', {
    content_type: 'Email Draft',
    compliance_flags: {},
    ...payload,
  });
  return res.data.data;
}

export async function reviewApprovedContentApi(
  contentId: string,
  payload: {
    status: 'Approved' | 'Rejected' | 'Blocked';
    body?: string;
    review_notes?: string;
  }
) {
  const res = await apiClient.patch<ApiEnvelope<any>>(
    `/compliance/approved-content/${contentId}/review`,
    payload
  );
  return res.data.data;
}

export async function listAuditLogsApi(params?: {
  action?: string;
  entity_type?: string;
  entity_id?: string;
  limit?: number;
}): Promise<AuditLogApiRecord[]> {
  const res = await apiClient.get<ApiEnvelope<AuditLogApiRecord[]>>('/audit/logs', {
    params: { limit: 150, ...params },
  });
  return res.data.data || [];
}

export async function listNotificationsApi(unreadOnly = false): Promise<{
  items: NotificationApiRecord[];
  unreadCount: number;
}> {
  const res = await apiClient.get<ApiEnvelope<NotificationApiRecord[]>>('/notifications', {
    params: { unread_only: unreadOnly },
  });
  return {
    items: res.data.data || [],
    unreadCount: Number(res.data.meta?.unread_count ?? 0),
  };
}

export async function markNotificationReadApi(notificationId: string): Promise<NotificationApiRecord> {
  const res = await apiClient.patch<ApiEnvelope<NotificationApiRecord>>(
    `/notifications/${notificationId}/read`
  );
  return res.data.data;
}

export async function markAllNotificationsReadApi(): Promise<void> {
  await apiClient.post('/notifications/read-all');
}

export async function listActivitiesApi(params?: {
  lead_id?: string;
  opportunity_id?: string;
  activity_type?: string;
}): Promise<ActivityApiRecord[]> {
  const res = await apiClient.get<ApiEnvelope<ActivityApiRecord[]>>('/activities', { params });
  return res.data.data || [];
}

export async function createActivityApi(payload: {
  lead_id?: string;
  opportunity_id?: string;
  activity_type: string;
  subject: string;
  notes?: string;
}): Promise<ActivityApiRecord> {
  const res = await apiClient.post<ApiEnvelope<ActivityApiRecord>>('/activities', payload);
  return res.data.data;
}

export async function createOpportunityApi(payload: {
  lead_id: string;
  title: string;
  therapeutic_area: string;
  product_interest?: string;
  estimated_value_lakhs: string | number;
  assigned_rep_id?: string;
  stage?: string;
  next_followup_date?: string;
  notes?: string;
}) {
  const res = await apiClient.post<ApiEnvelope<any>>('/opportunities', payload);
  return res.data.data;
}

export async function transitionOpportunityStageApi(
  opportunityId: string,
  newStage: string,
  note?: string
) {
  const res = await apiClient.post<ApiEnvelope<any>>(`/opportunities/${opportunityId}/stage`, {
    new_stage: newStage,
    note,
  });
  return res.data.data;
}

export async function createTaskApi(payload: {
  title: string;
  task_type: string;
  priority: string;
  due_date: string;
  lead_id?: string;
  opportunity_id?: string;
  assigned_rep_id?: string;
  notes?: string;
}) {
  const res = await apiClient.post<ApiEnvelope<any>>('/tasks', payload);
  return res.data.data;
}

export async function updateTaskApi(
  taskId: string,
  payload: {
    title?: string;
    task_type?: string;
    priority?: string;
    due_date?: string;
    status?: string;
    notes?: string;
  }
) {
  const res = await apiClient.patch<ApiEnvelope<any>>(`/tasks/${taskId}`, payload);
  return res.data.data;
}

export async function listRepresentativesApi() {
  const res = await apiClient.get<ApiEnvelope<any[]>>('/representatives');
  return res.data.data || [];
}

export async function listTerritoriesApi() {
  const res = await apiClient.get<ApiEnvelope<any[]>>('/territories');
  return res.data.data || [];
}

export async function listProductsApi() {
  const res = await apiClient.get<ApiEnvelope<any[]>>('/products');
  return res.data.data || [];
}
