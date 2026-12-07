const DEFAULT_API_URL = import.meta.env.DEV
  ? ''
  : `${window.location.protocol}//${window.location.hostname}:3000`;
const API_URL = import.meta.env.VITE_API_URL || DEFAULT_API_URL;

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });
  } catch {
    const error = new Error(
      `Serveur inaccessible sur ${API_URL}. Démarrez le backend dans un autre terminal avec « npm run dev:backend ».`,
    );
    error.status = 0;
    throw error;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Une erreur est survenue.');
    error.status = response.status;
    throw error;
  }
  return data;
}

export const api = {
  register: (body) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  me: () => request('/api/auth/me'),
  changePassword: (currentPassword, newPassword) => request('/api/auth/password', {
    method: 'PATCH',
    body: JSON.stringify({ currentPassword, newPassword }),
  }),
  users: (search = '') => request(`/api/users${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  updateProfile: (profile) => request('/api/users/me', {
    method: 'PATCH',
    body: JSON.stringify(profile),
  }),
  deleteAccount: (password) => request('/api/users/me', {
    method: 'DELETE',
    body: JSON.stringify({ password }),
  }),
  conversations: () => request('/api/conversations'),
  conversationWith: (userId) => request(`/api/conversations/with/${userId}`, { method: 'POST' }),
  messages: (conversationId, beforeId) => request(
    `/api/conversations/${conversationId}/messages${beforeId ? `?beforeId=${beforeId}` : '?limit=30'}`,
  ),
  uploadAttachment: (conversationId, file) => request(`/api/conversations/${conversationId}/files`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name),
      'X-File-Type': file.type || 'application/octet-stream',
    },
    body: file,
  }),
  downloadAttachment: async (conversationId, attachmentId, preview = false) => {
    let response;
    try {
      response = await fetch(`${API_URL}/api/conversations/${conversationId}/files/${attachmentId}${preview ? '?preview=1' : ''}`, {
        credentials: 'include',
      });
    } catch {
      const error = new Error(`Serveur inaccessible sur ${API_URL}.`);
      error.status = 0;
      throw error;
    }
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      const error = new Error(data.error || 'Impossible de télécharger le fichier.');
      error.status = response.status;
      throw error;
    }
    return response.blob();
  },
};
