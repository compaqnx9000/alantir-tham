import { ref, onUnmounted } from 'vue';
import { getWsUrl } from '@/runtimeConfig';

export function useWebSocket() {
  const socket = ref<WebSocket | null>(null);
  const connected = ref(false);
  const lastMessage = ref<{ type: string; payload: any } | null>(null);

  function connect() {
    if (socket.value) return;
    const url = getWsUrl();
    const ws = new WebSocket(url);

    ws.onopen = () => {
      connected.value = true;
    };
    ws.onclose = () => {
      connected.value = false;
      socket.value = null;
    };
    ws.onerror = () => {
      connected.value = false;
    };
    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        lastMessage.value = msg;
      } catch {
        // ignore non-JSON messages
      }
    };

    socket.value = ws;
  }

  function disconnect() {
    if (socket.value) {
      socket.value.close();
      socket.value = null;
    }
  }

  onUnmounted(disconnect);

  return { socket, connected, lastMessage, connect, disconnect };
}
