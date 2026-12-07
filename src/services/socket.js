import { io } from 'socket.io-client';

const DEFAULT_SOCKET_URL = import.meta.env.DEV
  ? window.location.origin
  : `${window.location.protocol}//${window.location.hostname}:3000`;
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || DEFAULT_SOCKET_URL;

export function createSocket() {
  return io(SOCKET_URL, {
    transports: ['websocket', 'polling'],
    withCredentials: true,
  });
}
