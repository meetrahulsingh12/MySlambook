import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyA0KjVSsVQJ30NE82QzFAdOzskW2OPG9h4",
  authDomain: "myslambook-1.firebaseapp.com",
  projectId: "myslambook-1",
  storageBucket: "myslambook-1.firebasestorage.app",
  messagingSenderId: "337645180713",
  appId: "1:337645180713:web:5af99634988aabbdf30938"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();