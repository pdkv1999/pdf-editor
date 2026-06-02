import axios, { AxiosError } from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export const apiClient = axios.create({
  baseURL: `${API_URL}/api`,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

// Attach JWT from localStorage
apiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('accessToken');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auto-refresh on 401
let isRefreshing = false;
let failedQueue: Array<{ resolve: (v: string) => void; reject: (e: unknown) => void }> = [];

function processQueue(error: unknown, token?: string) {
  failedQueue.forEach(({ resolve, reject }) => (error ? reject(error) : resolve(token!)));
  failedQueue = [];
}

apiClient.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as typeof error.config & { _retry?: boolean };

    if (error.response?.status === 401 && !original._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          original.headers!.Authorization = `Bearer ${token}`;
          return apiClient(original);
        });
      }

      original._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = localStorage.getItem('refreshToken');
        const { data } = await axios.post(`${API_URL}/api/auth/refresh`, { refreshToken });
        localStorage.setItem('accessToken', data.data.accessToken);
        processQueue(null, data.data.accessToken);
        original.headers!.Authorization = `Bearer ${data.data.accessToken}`;
        return apiClient(original);
      } catch (err) {
        processQueue(err);
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        window.location.href = '/login';
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

// Typed API helpers
export const api = {
  auth: {
    register: (data: { email: string; name: string; password: string }) =>
      apiClient.post('/auth/register', data),
    login: (data: { email: string; password: string }) =>
      apiClient.post('/auth/login', data),
    me: () => apiClient.get('/auth/me'),
  },

  documents: {
    list: (params?: { page?: number; limit?: number }) =>
      apiClient.get('/documents', { params }),
    get: (id: string) => apiClient.get(`/documents/${id}`),
    upload: (file: File, onProgress?: (pct: number) => void) => {
      const form = new FormData();
      form.append('file', file);
      return apiClient.post('/documents', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) => onProgress && onProgress(Math.round((e.loaded * 100) / (e.total || 1))),
      });
    },
    delete: (id: string) => apiClient.delete(`/documents/${id}`),
    rename: (id: string, name: string) => apiClient.patch(`/documents/${id}`, { name }),
    fileUrl: (id: string) => `${API_URL}/api/documents/${id}/file`,
    addCollaborator: (id: string, data: { email: string; role: string }) =>
      apiClient.post(`/documents/${id}/collaborators`, data),
    removeCollaborator: (id: string, userId: string) =>
      apiClient.delete(`/documents/${id}/collaborators/${userId}`),
  },

  annotations: {
    list: (documentId: string, pageIndex?: number) =>
      apiClient.get(`/documents/${documentId}/annotations`, {
        params: pageIndex !== undefined ? { page: pageIndex } : {},
      }),
    create: (documentId: string, data: unknown) =>
      apiClient.post(`/documents/${documentId}/annotations`, data),
    update: (documentId: string, annotationId: string, data: unknown) =>
      apiClient.patch(`/documents/${documentId}/annotations/${annotationId}`, data),
    delete: (documentId: string, annotationId: string) =>
      apiClient.delete(`/documents/${documentId}/annotations/${annotationId}`),
    reply: (documentId: string, annotationId: string, content: string) =>
      apiClient.post(`/documents/${documentId}/annotations/${annotationId}/replies`, { content }),
    batch: (documentId: string, operations: unknown[]) =>
      apiClient.post(`/documents/${documentId}/annotations/batch`, { operations }),
  },

  ai: {
    process: (data: { text: string; action: string; language?: string }) =>
      apiClient.post('/ai/process', data),
    ocr: (imageBase64: string, mimeType: string) =>
      apiClient.post('/ai/ocr', { imageBase64, mimeType }),
  },

  export: {
    pdf: (documentId: string, includeAnnotations = true) =>
      apiClient.post(`/documents/${documentId}/export`, { includeAnnotations }, { responseType: 'blob' }),
    merge: (documentIds: string[]) =>
      apiClient.post('/documents/merge', { documentIds }, { responseType: 'blob' }),
    split: (documentId: string, pageRanges: Array<[number, number]>) =>
      apiClient.post(`/documents/${documentId}/split`, { pageRanges }),
  },
};
