const log = document.getElementById('log');
const joinBtn = document.getElementById('joinBtn');
const sendBtn = document.getElementById('sendBtn');
const usernameEl = document.getElementById('username');
const roomEl = document.getElementById('room');
const textEl = document.getElementById('text');

const socket = io('https://secure-chat-xvhx.onrender.com', { withCredentials: true });

let currentRoom = null;

function addLine(html, cls='msg') {
  const div = document.createElement('div');
  div.className = cls;
  div.innerHTML = html;
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

joinBtn.onclick = () => {
  const username = usernameEl.value.trim();
  const room = roomEl.value.trim();
  if (!username || !room) return;

  socket.emit('join', { username, room }, (ack) => {
    if (ack?.ok) {
      currentRoom = room;
      addLine(`Room: <b>${room}</b>`, 'sys');
    } else {
      addLine('Join alınmadı.', 'sys');
    }
  });
};

sendBtn.onclick = () => {
  const text = textEl.value.trim();
  if (!text || !currentRoom) return;

  socket.emit('message', { room: currentRoom, text }, (ack) => {
    if (ack?.ok) textEl.value = '';
    else addLine('Mesaj göndərilmədi.', 'sys');
  });
};

socket.on('system', (m) => {
  addLine(m.text, 'sys');
});

socket.on('message', (m) => {
  const ts = new Date(m.ts).toLocaleTimeString();
  addLine(`<span class="from">${escapeHtml(m.from)}</span>: ${escapeHtml(m.text)} <span class="ts">${ts}</span>`);
});

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}