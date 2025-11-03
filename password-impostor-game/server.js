const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.static('public'));

const WORD_LIST = ["jabłko", "banan", "komputer", "telefon", "samolot", "rower", "książka"];
const lobbies = {};

function generateRoomCode() {
  return Math.random().toString(36).substring(2, 6).toUpperCase();
}

wss.on('connection', ws => {
  ws.id = uuidv4();

  ws.on('message', msg => {
    const data = JSON.parse(msg);

    switch(data.type) {
      case 'createLobby':
        const roomCode = generateRoomCode();
        lobbies[roomCode] = { hostId: ws.id, players: {}, gameStarted: false };
        lobbies[roomCode].players[ws.id] = { nick: data.nick, ready: false, role: null };
        ws.send(JSON.stringify({ type: 'lobbyCreated', roomCode }));
        broadcastLobby(roomCode);
        break;

      case 'joinLobby':
        const lobby = lobbies[data.roomCode];
        if (!lobby) return ws.send(JSON.stringify({ type: 'error', message: 'Nie ma takiego lobby' }));
        for (const p of Object.values(lobby.players)) {
          if (p.nick === data.nick) return ws.send(JSON.stringify({ type: 'error', message: 'Nick zajęty' }));
        }
        lobby.players[ws.id] = { nick: data.nick, ready: false, role: null };
        broadcastLobby(data.roomCode);
        break;

      case 'setReady':
        for (const room in lobbies) {
          if (lobbies[room].players[ws.id]) {
            lobbies[room].players[ws.id].ready = data.ready;
            broadcastLobby(room);
            if (Object.values(lobbies[room].players).every(p => p.ready)) {
              startGame(room);
            }
          }
        }
        break;

      case 'resetGame':
        for (const room in lobbies) {
          if (lobbies[room].hostId === ws.id) {
            for (const p of Object.values(lobbies[room].players)) {
              p.ready = false;
              p.role = null;
            }
            lobbies[room].gameStarted = false;
            broadcastLobby(room);
          }
        }
        break;
    }
  });

  ws.on('close', () => {
    for (const room in lobbies) {
      if (lobbies[room].players[ws.id]) {
        delete lobbies[room].players[ws.id];
        broadcastLobby(room);
      }
    }
  });
});

function broadcastLobby(roomCode) {
  const lobby = lobbies[roomCode];
  const data = {
    type: 'updateLobby',
    players: Object.values(lobby.players).map(p => ({ nick: p.nick, ready: p.ready })),
    hostId: lobby.hostId
  };
  broadcast(roomCode, data);
}

function broadcast(roomCode, data) {
  for (const client of wss.clients) {
    if (lobbies[roomCode].players[client.id]) {
      client.send(JSON.stringify(data));
    }
  }
}

function startGame(roomCode) {
  const lobby = lobbies[roomCode];
  lobby.gameStarted = true;

  const playerIds = Object.keys(lobby.players);
  const impostorIndex = Math.floor(Math.random() * playerIds.length);
  const impostorId = playerIds[impostorIndex];

  playerIds.forEach(id => {
    const role = (id === impostorId) ? 'IMPOSTOR' : WORD_LIST[Math.floor(Math.random() * WORD_LIST.length)];
    lobby.players[id].role = role;
    const client = Array.from(wss.clients).find(c => c.id === id);
    if (client) client.send(JSON.stringify({ type: 'role', role }));
  });

  // 30 sekund timer do resetu
  setTimeout(() => {
    const hostClient = Array.from(wss.clients).find(c => c.id === lobby.hostId);
    if (hostClient) hostClient.send(JSON.stringify({ type: 'canReset' }));
  }, 30000);
}

server.listen(3000, () => console.log('Server running on http://localhost:3000 - Impostor'));
