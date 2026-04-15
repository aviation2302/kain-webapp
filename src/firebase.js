import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
// 🔥 1. 인증(로그인) 기능을 쓰기 위해 getAuth를 불러옵니다.
import { getAuth } from "firebase/auth"; 

// 발급받으신 KAIN 프로젝트 마스터키
const firebaseConfig = {
  apiKey: "AIzaSyDfhkC0DHO2nDdyHmSDnxMG8Klp2UxB2Ao",
  authDomain: "kain-net.firebaseapp.com",
  projectId: "kain-net",
  storageBucket: "kain-net.firebasestorage.app",
  messagingSenderId: "648307244281",
  appId: "1:648307244281:web:02c552f2bb287adff7f628"
};

// Firebase 초기화 (앱에 열쇠 꽂기)
const app = initializeApp(firebaseConfig);

// Firestore 데이터베이스 연결 (바구니 준비)
export const db = getFirestore(app);

// 🔥 2. 로그인 인증 객체를 만들고 다른 파일에서 쓸 수 있게 내보냅니다.
export const auth = getAuth(app);