import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyBb_0gA_y31F6zmaCRWGuieb5Jo2c2esq0',
  authDomain: 'local-supply-tracker.firebaseapp.com',
  projectId: 'local-supply-tracker',
  storageBucket: 'local-supply-tracker.firebasestorage.app',
  messagingSenderId: '242267429038',
  appId: '1:242267429038:web:fc5884cfd58a9e45e5f3f',
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
