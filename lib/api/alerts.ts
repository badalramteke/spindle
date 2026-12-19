import {
  isEdgeFunctionMarkedUnavailable,
  isEdgeUnavailableError,
  markEdgeFunctionUnavailable,
} from '@/lib/api/inventoryEdge';
import type { AlertChannel, AlertType } from '@/lib/constants';
import { getSupabaseClient } from '@/lib/supabaseClient';

export interface AlertRecord {
  id: string;
  user_id: string;
  request_id: string | null;
  order_id: string | null;
  type: AlertType;
  title: string;
  message: string;
  channel: AlertChannel;
  is_read: boolean;
  created_at: string;
}

export async function listUserAlerts(userId: string): Promise<AlertRecord[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  if (!isEdgeFunctionMarkedUnavailable('alerts')) {
    const { data, error } = await client.functions.invoke('alerts', { method: 'GET' });
    if (!error && Array.isArray(data?.alerts)) {
      return data.alerts as AlertRecord[];
    }
    if (error && !isEdgeUnavailableError(error)) {
      throw new Error(error.message || 'Unable to load alerts.');
    }
    if (error) markEdgeFunctionUnavailable('alerts');
  }

  const { data, error } = await client
    .from('alerts')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(30);

  if (error) throw new Error(error.message);
  return (data ?? []) as AlertRecord[];
}

export async function markAlertRead(userId: string, alertId: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  if (!isEdgeFunctionMarkedUnavailable('alerts')) {
    const { error } = await client.functions.invoke(`alerts/${alertId}/read`, { method: 'PATCH' });
    if (!error) return;
    if (isEdgeUnavailableError(error)) markEdgeFunctionUnavailable('alerts');
  }

  const { error } = await client
    .from('alerts')
    .update({ is_read: true })
    .eq('id', alertId)
    .eq('user_id', userId);

  if (error) throw new Error(error.message);
}

export function subscribeToUserAlerts(
  userId: string,
  onNewAlert: (alert: AlertRecord) => void
): () => void {
  const client = getSupabaseClient();
  if (!client) return () => undefined;

  const channel = client
    .channel(`spindle-alerts-${userId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'alerts',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        if (payload.new) {
          onNewAlert(payload.new as AlertRecord);
        }
      }
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
