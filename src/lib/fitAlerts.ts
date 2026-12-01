import { supabase } from '@/integrations/supabase/client';
import type { Sport } from '@/types';

export interface FitAlert {
  id: string;
  sport: Sport | null;
  minSeatWidthCm: number | null;
  maxSeatWidthCm: number | null;
  camberAngle: number | null;
  createdAt: string;
}

interface FitAlertRow {
  id: string;
  sport_category: string | null;
  min_seat_width_cm: number | null;
  max_seat_width_cm: number | null;
  camber_angle: number | null;
  created_at: string;
}

export interface NewFitAlert {
  sport: Sport | null;
  minSeatWidthCm: number | null;
  maxSeatWidthCm: number | null;
  camberAngle: number | null;
}

export async function createFitAlert(userId: string, input: NewFitAlert): Promise<void> {
  const { error } = await supabase.from('saved_fit_alerts').insert({
    user_id: userId,
    sport_category: input.sport,
    min_seat_width_cm: input.minSeatWidthCm,
    max_seat_width_cm: input.maxSeatWidthCm,
    camber_angle: input.camberAngle,
  });
  if (error) throw error;
}

export async function fetchFitAlerts(userId: string): Promise<FitAlert[]> {
  const { data, error } = await supabase
    .from('saved_fit_alerts')
    .select('id, sport_category, min_seat_width_cm, max_seat_width_cm, camber_angle, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as FitAlertRow[]).map((r) => ({
    id: r.id,
    sport: r.sport_category as Sport | null,
    minSeatWidthCm: r.min_seat_width_cm === null ? null : Number(r.min_seat_width_cm),
    maxSeatWidthCm: r.max_seat_width_cm === null ? null : Number(r.max_seat_width_cm),
    camberAngle: r.camber_angle === null ? null : Number(r.camber_angle),
    createdAt: r.created_at,
  }));
}

export async function deleteFitAlert(id: string): Promise<void> {
  const { error } = await supabase.from('saved_fit_alerts').delete().eq('id', id);
  if (error) throw error;
}

export function summarizeFitAlert(alert: FitAlert, sportLabel: (s: Sport) => string): string {
  const parts: string[] = [alert.sport ? sportLabel(alert.sport) : 'Any sport'];
  const { minSeatWidthCm: min, maxSeatWidthCm: max } = alert;
  if (min !== null && max !== null) parts.push(`seat ${min}–${max} cm`);
  else if (min !== null) parts.push(`seat ${min} cm or wider`);
  else if (max !== null) parts.push(`seat up to ${max} cm`);
  if (alert.camberAngle !== null) parts.push(`camber ${alert.camberAngle}°`);
  return parts.join(' · ');
}
