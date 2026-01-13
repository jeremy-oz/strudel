import { WebSocketServer } from 'ws';

const MESSAGES = {
  CONTENT: 'STRUDEL_CONTENT:',
  QUIT: 'STRUDEL_QUIT',
  TOGGLE: 'STRUDEL_TOGGLE',
  UPDATE: 'STRUDEL_UPDATE',
  STOP: 'STRUDEL_STOP',
  REFRESH: 'STRUDEL_REFRESH',
  READY: 'STRUDEL_READY',
  CURSOR: 'STRUDEL_CURSOR:',
  EVAL_ERROR: 'STRUDEL_EVAL_ERROR:',
};

const MESSAGE_CONFIG = {
  [MESSAGES.TOGGLE]: { log: '🔄 STRUDEL_TOGGLE' },
  [MESSAGES.UPDATE]: { log: '▶️  STRUDEL_UPDATE' },
  [MESSAGES.STOP]: { log: '⏹️  STRUDEL_STOP' },
  [MESSAGES.REFRESH]: { log: '🔄 STRUDEL_REFRESH' },
  [MESSAGES.QUIT]: { log: '🚪 STRUDEL_QUIT' },
};

const PREFIX_MESSAGE_CONFIG = {
  [MESSAGES.CONTENT]: { log: '📝 STRUDEL_CONTENT' },
  [MESSAGES.CURSOR]: { log: '👆 STRUDEL_CURSOR' },
};

function isStructuredMessage(data) {
  // Check exact matches
  if (MESSAGE_CONFIG[data]) return true;

  // Check prefix matches
  for (const prefix in PREFIX_MESSAGE_CONFIG) {
    if (data.startsWith(prefix)) return true;
  }

  return false;
}

function isSignalData(data) {
  try {
    const parsed = JSON.parse(data);
    return Array.isArray(parsed) && parsed.every(v => typeof v === 'number');
  } catch {
    return false;
  }
}

function processMessage(data) {
  // Path 1: Structured messages (STRUDEL_* protocol) - pass through as-is
  if (isStructuredMessage(data)) {
    // Log exact match messages
    if (MESSAGE_CONFIG[data]) {
      console.log(MESSAGE_CONFIG[data].log);
    } else {
      // Log prefix match messages
      for (const prefix in PREFIX_MESSAGE_CONFIG) {
        if (data.startsWith(prefix)) {
          console.log(PREFIX_MESSAGE_CONFIG[prefix].log);
          break;
        }
      }
    }
    return data;
  }

  // Path 2: Signal data (JSON array of numbers)
  if (isSignalData(data)) {
    const parsed = JSON.parse(data);
    console.log('📊 Signal data:', parsed.length, 'values');
    return JSON.stringify({ type: 'signals', data: parsed });
  }

  // Unknown message format
  console.warn('⚠️  Unknown message format, ignoring:', data.substring(0, 50));
  return null;
}

export function websocketPlugin(options = {}) {
  const { port = 1232, host = 'localhost' } = options;

  return {
    name: 'websocket-plugin',
    configureServer(server) {
      const wss = new WebSocketServer({ port, host });

      console.log(`🔌 Strudel WebSocket server running on ws://${host}:${port}`);
      console.log('📝 Ready for editor integration and signal streaming!');

      let connectedClients = [];

      wss.on('connection', function connection(ws) {
        console.log('🔗 Client connected to WebSocket');
        connectedClients.push(ws);

        ws.on('message', function incoming(message) {
          const data = message.toString();

          try {
            const messageToSend = processMessage(data);

            // Only broadcast if message was successfully processed
            if (messageToSend !== null) {
              // Broadcast to all connected browser clients
              connectedClients.forEach(client => {
                if (client !== ws && client.readyState === 1) {
                  client.send(messageToSend);
                }
              });
            }
          } catch (error) {
            console.error('❌ Error processing WebSocket message:', error);
          }
        });

        ws.on('close', function() {
          console.log('🔌 Client disconnected');
          connectedClients = connectedClients.filter(client => client !== ws);
        });

        ws.on('error', function(error) {
          console.error('❌ WebSocket error:', error);
        });

        // Send welcome message
        ws.send(JSON.stringify({
          command: 'welcome',
          message: 'Connected to Strudel WebSocket server!'
        }));
      });

      // Cleanup on server close
      server.ws.on('close', () => {
        wss.close();
      });
    }
  };
}
