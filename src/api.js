export const api = (path) => (import.meta.env.VITE_API_URL || '') + path;
