// firebase.js
import { initializeApp } from 'https://www.gstatic.com/firebasejs/9.22.2/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/9.22.2/firebase-auth.js';
import { getDatabase } from 'https://www.gstatic.com/firebasejs/9.22.2/firebase-database.js';

// Firebase config (make sure this matches your Firebase project)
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
export const auth = getAuth(app);
export const db = getDatabase(app);
