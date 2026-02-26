const WebSocket = require('ws');
const http = require('http');

const server = http.createServer();
const wss = new WebSocket.Server({ server });

// Store latest vitals
let latestVitals = {
  heartRate: 0,
  spO2: 0,
  batteryLevel: 0,
  fingerDetected: false,
  emergencyPressed: false,
  medicinePressed: false,
  espTime: '--:--:--',
  lastUpdate: null
};

const clients = new Set();

wss.on('connection', (ws, req) => {
  const ip = req.socket.remoteAddress;
  console.log(`[${new Date().toLocaleTimeString()}] New connection from: ${ip}`);
  clients.add(ws);
  
  // Send current vitals immediately
  ws.send(JSON.stringify({
    type: 'vitals',
    data: latestVitals
  }));

  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      console.log(`[${new Date().toLocaleTimeString()}] Received:`, message);
      
      // If it's vitals data from ESP32, store and broadcast
      if (message.heartRate !== undefined) {
        latestVitals = {
          ...message,
          lastUpdate: new Date().toISOString()
        };
        
        // Broadcast to all web clients (exclude sender)
        clients.forEach(client => {
          if (client !== ws && client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify({
              type: 'vitals',
              data: latestVitals
            }));
          }
        });
      }
    } catch (e) {
      console.log('Raw message:', data.toString());
    }
  });

  ws.on('close', () => {
    console.log(`[${new Date().toLocaleTimeString()}] Client disconnected`);
    clients.delete(ws);
  });
  
  ws.on('error', (err) => {
    console.error('WebSocket error:', err);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 WebSocket server running on port ${PORT}`);
});