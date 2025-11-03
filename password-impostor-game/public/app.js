const ws = new WebSocket(`ws://${window.location.host}`);

const nickInput = document.getElementById('nick');
const roomInput = document.getElementById('roomCode');
const createBtn = document.getElementById('createBtn');
const joinBtn = document.getElementById('joinBtn');
const lobbyDiv = document.getElementById('lobby');
const playersList = document.getElementById('playersList');
const readyBtn = document.getElementById('readyBtn');
const resetBtn = document.getElementById('resetBtn');
const roomDisplay = document.getElementById('roomDisplay');
const countdownDiv = document.getElementById('countdown');
const roleDisplay = document.getElementById('roleDisplay');

let roomCode = '';
let isHost = false;
let ready = false;

createBtn.onclick = () => {
  const nick = nickInput.value.trim();
  if (!nick) return alert('Wpisz nick');
  ws.send(JSON.stringify({ type: 'createLobby', nick }));
};

joinBtn.onclick = () => {
  const nick = nickInput.value.trim();
  const code = roomInput.value.trim().toUpperCase();
  if (!nick || !code) return alert('Wpisz nick i kod pokoju');
  ws.send(JSON.stringify({ type: 'joinLobby', nick, roomCode: code }));
};

readyBtn.onclick = () => {
  ready = !ready;
  ws.send(JSON.stringify({ type: 'setReady', ready }));
  readyBtn.textContent = ready ? 'Nie gotowy' : 'Gotowy';
};

resetBtn.onclick = () => {
  ws.send(JSON.stringify({ type: 'resetGame' }));
};

ws.onmessage = (msg) => {
  const data = JSON.parse(msg.data);

  switch(data.type) {
    case 'lobbyCreated':
      roomCode = data.roomCode;
      isHost = true;
      lobbyDiv.style.display = 'block';
      roomDisplay.textContent = roomCode;
      break;

    case 'updateLobby':
      playersList.innerHTML = '';
      data.players.forEach(p => {
        const li = document.createElement('li');
        li.textContent = p.nick;
        li.innerHTML += p.ready ? ' ✅' : ' ❌';
        playersList.appendChild(li);
      });
      resetBtn.style.display = isHost ? 'inline-block' : 'none';
      break;

    case 'role':
      countdownDiv.textContent = '';
      roleDisplay.textContent = `Twoja rola: ${data.role}`;
      roleDisplay.style.background = data.role === 'IMPOSTOR' ? 'rgba(255,0,0,0.5)' : 'rgba(0,0,255,0.5)';
      break;

    case 'canReset':
      if (isHost) resetBtn.style.display = 'inline-block';
      break;

    case 'error':
      alert(data.message);
      break;
  }
};
