import axios from 'axios';

export const http = axios.create({
  baseURL: '/api',
  withCredentials: true
});

export function getErrorMessage(err, fallback = 'Request failed') {
  if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || err?.name === 'AbortError') {
    return null;
  }
  return err?.response?.data?.error?.message || err?.message || fallback;
}
