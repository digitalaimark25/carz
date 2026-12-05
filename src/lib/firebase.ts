import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAKjB150uZLLQMjvmsSaZvhIcwiFKB6tZA',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'carz-wash.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'carz-wash',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'carz-wash.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '727970952667',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:727970952667:web:80ce353ca545685e9fe3fe',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
