import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import type { Summary } from '../../shared/model.ts';
export const endpoint = '/api/v1/analyses';
export type History = {
  data: Summary[];
  meta: { page: number; size: number; total: number; expiresAt: string };
};
export async function request<T>(path = '', method = 'GET', body?: FormData): Promise<T> {
  const response = await fetch(endpoint + path, { method, body });
  if (response.headers.has('X-Workspace-Renewed')) window.dispatchEvent(new Event('renewed'));
  if (response.status === 204) return undefined as T;
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message ?? 'Service unavailable. Please retry.');
  return result;
}
export function useCreate() {
  const cache = useQueryClient(),
    navigate = useNavigate();
  return useMutation({
    mutationFn: (form?: FormData) =>
      request<{ data: { _id: string } }>(form ? '' : '/demo', 'POST', form),
    onSuccess: ({ data }) => {
      cache.invalidateQueries({ queryKey: ['history'] });
      navigate('/analyses/' + data._id);
    },
  });
}
export const date = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
export const base = (file: string) => file.split('/').at(-1)!;
export const fileUrl = (id: string, view: string, file: string, types = false) =>
  '/analyses/' +
  id +
  '/' +
  view +
  '?' +
  new URLSearchParams({ file, ...(types ? { types: '1' } : {}) });
