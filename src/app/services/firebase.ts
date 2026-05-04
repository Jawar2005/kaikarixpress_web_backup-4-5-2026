import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: 'AIzaSyDDvEfE0y1j5NONqNp3m0ZwdghnxP41YIo',
  authDomain: 'kaikarixpress-otp-1811e.firebaseapp.com',
  projectId: 'kaikarixpress-otp-1811e',
  storageBucket: 'kaikarixpress-otp-1811e.firebasestorage.app',
  messagingSenderId: '686530928807',
  appId: '1:686530928807:web:94dc21fb812b1cc61f3b82',
  measurementId: 'G-YP2SXGPC0M',
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
