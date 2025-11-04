import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-app.js";
import { getAuth, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-auth.js";
import { getDatabase, ref, set, push, onValue, off } from "https://www.gstatic.com/firebasejs/9.22.2/firebase-database.js";

// 🔹 Replace with your Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyDGsrMnNQExMZeGFIjaSkPLQT5roavoA_I",
  authDomain: "webchat-abb4b.firebaseapp.com",
  databaseURL: "https://webchat-abb4b-default-rtdb.firebaseio.com",
  projectId: "webchat-abb4b",
  storageBucket: "webchat-abb4b.firebasestorage.app",
  messagingSenderId: "43273133975",
  appId: "1:43273133975:web:a87126ce0c458b4990aed2",
  measurementId: "G-J60G9CJJLF"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

// DOM elements
const usersList = document.getElementById('users-list');
const myName = document.getElementById('my-name');
const myEmail = document.getElementById('my-email');
const myAvatar = document.getElementById('my-avatar');
const searchUsers = document.getElementById('search-users');
const chatWith = document.getElementById('chat-with');
const chatSub = document.getElementById('chat-sub');
const typingInd = document.getElementById('typing-ind');
const messagesEl = document.getElementById('messages');
const messageInput = document.getElementById('message-input');
const logoutBtn = document.getElementById('btn-logout');
const btnCreateGroup = document.getElementById('btn-create-group');
const groupsList = document.getElementById('groups-list');
const groupMembersEl = document.getElementById('group-members');
const btnInvite = document.getElementById('btn-invite-member');
const inviteModal = document.getElementById('invite-modal');
const inviteList = document.getElementById('invite-list');
const inviteSearch = document.getElementById('invite-search');
const btnCloseInvite = document.getElementById('btn-close-invite');
const btnLeave = document.getElementById('btn-leave-group');
const btnAudio = document.getElementById('btn-audio-call');
const btnVideo = document.getElementById('btn-video-call');
const btnSend = document.getElementById('btn-send');
const btnEmoji = document.getElementById('btn-emoji');
const emojiPicker = document.getElementById('emoji-picker');
const btnUpload = document.getElementById('btn-upload');
const uploadOptions = document.getElementById('upload-options');
const uploadImage = document.getElementById('upload-image');
const uploadFile = document.getElementById('upload-file');

let me = null, users = {}, activePeer = null, activeConvId = null, messagesRef = null, activeGroup = null;

// 🔹 Logout
logoutBtn.onclick = () => signOut(auth).then(() => location.href = 'login.html');

// ---------------- USERS ----------------
function renderUsers(filter = '') {
    usersList.innerHTML = '';
    Object.keys(users).forEach(uid => {
        if (uid === me.uid) return;
        const u = users[uid];
        if (filter && !u.displayName.toLowerCase().includes(filter.toLowerCase())) return;
        const div = document.createElement('div');
        div.className = 'user';
        div.innerHTML = `<div class="avatar">${u.displayName.charAt(0).toUpperCase()}</div>
                         <div><div class="name">${u.displayName}</div>
                         <div class="muted">${u.email}</div></div>`;
        div.onclick = () => openConversation(uid, u);
        usersList.appendChild(div);
    });
}

// ---------------- GROUPS ----------------
function renderGroups() {
    groupsList.innerHTML = '';
    if (!me.groups) return;
    Object.keys(me.groups).forEach(gid => {
        const g = me.groups[gid];
        const div = document.createElement('div');
        div.className = 'user';
        div.innerHTML = `<div class="avatar">G</div>
                         <div><div class="name">${g.name}</div>
                         <div class="muted">${Object.keys(g.members || {}).length} members</div></div>`;
        div.onclick = () => openGroup(gid, g);
        groupsList.appendChild(div);
    });
}

// ---------------- CREATE GROUP ----------------
btnCreateGroup.onclick = async () => {
    const groupName = prompt("Enter group name");
    if (!groupName) return;
    const gid = push(ref(db, 'groups')).key;
    const groupData = { name: groupName, members: { [me.uid]: true } };
    await set(ref(db, 'groups/' + gid), groupData);
    me.groups = me.groups || {};
    me.groups[gid] = groupData;
    renderGroups();
};

// ---------------- OPEN 1-ON-1 ----------------
function openConversation(uid, userObj) {
    activePeer = userObj; activeGroup = null;
    chatWith.textContent = userObj.displayName;
    chatSub.textContent = userObj.email;
    messageInput.disabled = false; messageInput.focus();

    activeConvId = [me.uid, uid].sort().join('_');
    messagesEl.innerHTML = ''; groupMembersEl.innerHTML = '';
    if (messagesRef) off(messagesRef);
    messagesRef = ref(db, 'conversations/' + activeConvId + '/messages');

    const typingRef = ref(db, 'typing/' + activeConvId + '/' + uid);
    onValue(typingRef, snap => {
        if (snap.exists()) {
            typingInd.textContent = activePeer.displayName + ' is typing…';
            typingInd.style.display = 'block';
        } else typingInd.style.display = 'none';
    });

    onValue(messagesRef, snap => {
        messagesEl.innerHTML = '';
        snap.forEach(child => appendMessage(child.val(), child.key));
        messagesEl.scrollTop = messagesEl.scrollHeight;
    });
}

// ---------------- OPEN GROUP ----------------
function openGroup(gid, g) {
    activeGroup = g; activePeer = null;
    activeConvId = 'group_' + gid;
    chatWith.textContent = g.name;
    chatSub.textContent = Object.keys(g.members || {}).length + ' members';
    messageInput.disabled = false; messageInput.focus();
    messagesEl.innerHTML = ''; groupMembersEl.innerHTML = '';

    groupMembersEl.innerHTML = '';
    Object.keys(g.members || {}).forEach(uid => {
        const u = users[uid] || { displayName: 'Unknown' };
        const div = document.createElement('div');
        div.className = 'avatar';
        div.textContent = u.displayName.charAt(0).toUpperCase();
        groupMembersEl.appendChild(div);
    });

    if (messagesRef) off(messagesRef);
    messagesRef = ref(db, 'conversations/' + activeConvId + '/messages');
    onValue(messagesRef, snap => {
        messagesEl.innerHTML = '';
        snap.forEach(child => appendMessage(child.val(), child.key));
        messagesEl.scrollTop = messagesEl.scrollHeight;
    });
}

// ---------------- APPEND MESSAGE ----------------
function appendMessage(m, msgKey) {
    const d = document.createElement('div');
    d.className = (m.uid === me.uid) ? 'bubble me' : 'bubble them';
    d.style.position = 'relative';

    const who = document.createElement('div'); who.style.fontSize = '12px'; who.style.marginBottom = '6px'; who.style.opacity = '.8';
    who.textContent = (m.uid === me.uid) ? 'You' : (activePeer ? activePeer.displayName : m.senderName || '');
    const text = document.createElement('div'); text.textContent = m.text;
    const time = document.createElement('div'); time.style.fontSize = '11px'; time.style.opacity = '.6'; time.style.marginTop = '6px';
    time.textContent = new Date(m.ts).toLocaleTimeString();

    d.appendChild(who); d.appendChild(text); d.appendChild(time);
    messagesEl.appendChild(d);
}

// ---------------- TYPING ----------------
let typingTimer;
messageInput.addEventListener('input', () => {
    if (!activeConvId) return;
    set(ref(db, 'typing/' + activeConvId + '/' + me.uid), Date.now());
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => { set(ref(db, 'typing/' + activeConvId + '/' + me.uid), null); }, 2000);
});

// ---------------- SEND MESSAGE ----------------
btnSend.onclick = sendMessage;
messageInput.addEventListener('keypress', e => { if (e.key === 'Enter') sendMessage(); });
function sendMessage() {
    const text = messageInput.value.trim();
    if (!text || !activeConvId) return;
    push(ref(db, 'conversations/' + activeConvId + '/messages'), { uid: me.uid, senderName: me.displayName, text, ts: Date.now() });
    messageInput.value = '';
}

// ---------------- EMOJI PICKER ----------------
const emojis = ["😀", "😂", "😍", "😎", "😢", "👍", "❤️", "🎉", "😡", "🤔", "🙌", "🥳"];
btnEmoji.onclick = () => emojiPicker.style.display = (emojiPicker.style.display === 'grid') ? 'none' : 'grid';
emojiPicker.innerHTML = '';
emojis.forEach(e => {
    const span = document.createElement('span'); span.textContent = e;
    span.onclick = () => { messageInput.value += e; emojiPicker.style.display = 'none'; messageInput.focus(); };
    emojiPicker.appendChild(span);
});

// ---------------- UPLOAD DROPUP ----------------
btnUpload.onclick = () => uploadOptions.style.display = (uploadOptions.style.display === 'flex') ? 'none' : 'flex';
uploadImage.onchange = () => alert('Send image: ' + uploadImage.files[0].name);
uploadFile.onchange = () => alert('Send file: ' + uploadFile.files[0].name);

// ---------------- SEARCH USERS ----------------
searchUsers.addEventListener('input', () => renderUsers(searchUsers.value));

// ---------------- INVITE MEMBERS ----------------
btnInvite.onclick = () => {
    if (!activeGroup) return alert('Select a group first');
    inviteModal.style.display = 'flex';
    renderInviteList('');
};
btnCloseInvite.onclick = () => inviteModal.style.display = 'none';
inviteModal.onclick = e => { if (e.target === inviteModal) inviteModal.style.display = 'none'; };
inviteSearch.addEventListener('input', () => renderInviteList(inviteSearch.value));

function renderInviteList(filter = '') {
    inviteList.innerHTML = '';
    Object.keys(users).forEach(uid => {
        if (uid === me.uid) return;
        if (activeGroup.members && activeGroup.members[uid]) return;
        const u = users[uid];
        if (filter && !u.displayName.toLowerCase().includes(filter.toLowerCase())) return;
        const div = document.createElement('div');
        div.className = 'user';
        div.innerHTML = `<div class="avatar">${u.displayName.charAt(0).toUpperCase()}</div>
                         <div><div class="name">${u.displayName}</div>
                         <div class="muted">${u.email}</div></div>`;
        div.onclick = async () => {
            await set(ref(db, 'groups/' + getGroupId(activeGroup) + '/members/' + uid), true);
            activeGroup.members[uid] = true;
            openGroup(getGroupId(activeGroup), activeGroup);
            renderInviteList(inviteSearch.value);
        };
        inviteList.appendChild(div);
    });
}

function getGroupId(group) {
    for (const gid in me.groups) {
        if (me.groups[gid] === group || me.groups[gid].name === group.name) return gid;
    }
    return null;
}

// ---------------- LEAVE GROUP ----------------
btnLeave.onclick = async () => {
    if (!activeGroup) return;
    const gid = getGroupId(activeGroup);
    await set(ref(db, 'groups/' + gid + '/members/' + me.uid), null);
    delete me.groups[gid];
    renderGroups();
    messagesEl.innerHTML = ''; groupMembersEl.innerHTML = ''; chatWith.textContent = 'Select a user'; chatSub.textContent = 'Start a conversation';
    activeGroup = null;
};

// ---------------- AUDIO/VIDEO ----------------
btnAudio.onclick = () => { if (!activeGroup && !activePeer) return; alert('Starting audio call with ' + (activeGroup ? activeGroup.name : activePeer.displayName)); };
btnVideo.onclick = () => { if (!activeGroup && !activePeer) return; alert('Starting video call with ' + (activeGroup ? activeGroup.name : activePeer.displayName)); };

// ---------------- AUTH ----------------
onAuthStateChanged(auth, user => {
    if (!user) { location.href = 'login.html'; return; }
    me = { uid: user.uid, displayName: user.displayName || user.email.split('@')[0], email: user.email };
    myName.textContent = me.displayName;
    myEmail.textContent = me.email;
    myAvatar.textContent = me.displayName.charAt(0).toUpperCase();
    set(ref(db, 'users/' + me.uid), { displayName: me.displayName, email: me.email, lastSeen: Date.now() });

    const usersRef = ref(db, 'users');
    onValue(usersRef, snap => { users = snap.val() || {}; renderUsers(); renderGroups(); });

    const groupsRef = ref(db, 'groups');
    onValue(groupsRef, snap => {
        const g = snap.val() || {};
        me.groups = {};
        Object.keys(g).forEach(gid => { if (g[gid].members && g[gid].members[me.uid]) me.groups[gid] = g[gid]; });
        renderGroups();
    });
});
