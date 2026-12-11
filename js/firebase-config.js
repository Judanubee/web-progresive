// js/firebase-config.js - Inicialización de Firebase en la PWA

const firebaseConfig = {
  apiKey: "AIzaSyCFfU4A9rZWKIFJLoprxX1D8Aed7Tbv2us",
  authDomain: "informativepwa.firebaseapp.com",
  projectId: "informativepwa",
  storageBucket: "informativepwa.firebasestorage.app",
  messagingSenderId: "90863616531",
  appId: "1:90863616531:web:4bea0b349fd0ba04b235e6",
  measurementId: "G-2E652ZGYYV"
};

firebase.initializeApp(firebaseConfig);

const dbFirestore = firebase.firestore();

console.log('[Firebase] SDK conectado e inicializado correctamente.');