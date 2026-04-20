import { api } from './client';
import { Submission } from '../types';

export const submissionsApi = {
  list: () => api.get<Submission[]>('/submissions').then(r => r.data),
  get: (id: string) => api.get<Submission>(`/submissions/${id}`).then(r => r.data),
  create: (data: Partial<Submission>) => api.post<Submission>('/submissions', data).then(r => r.data),
  update: (id: string, data: Partial<Submission>) => api.put<Submission>(`/submissions/${id}`, data).then(r => r.data),
  validate: (id: string) => api.post<{ message: string; instanceId: string; submission: Submission }>(`/submissions/${id}/validate`).then(r => r.data),
  uploadDiagram: (id: string, blob: Blob) => {
    const fd = new FormData();
    fd.append('diagram', blob, 'diagram.png');
    return api.post(`/submissions/${id}/diagram`, fd).then(r => r.data);
  },
};
