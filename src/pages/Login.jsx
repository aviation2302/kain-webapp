import React, { useState } from 'react';
import { Link } from 'react-router-dom'; // 🔥 useNavigate 삭제함 (사용 안함)
import { auth, db } from '../firebase'; 
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore'; 

import loginBg from '../assets/login.jpg'; 

// 🛠️ [대표님 전용 조종석] 여기서 숫자만 바꾸면 화면이 바로 바뀝니다!
const UI_SETTINGS = {
  // 1. 위아래 위치 (기본 65%. 숫자가 커지면 아래로, 작아지면 위로 올라갑니다)
  topPosition: "65%", 
  
  // 2. 전체 입력 박스의 가로 넓이 (기존 340px -> 300px로 줄였습니다)
  maxWidth: "300px",  
  
  // 3. 이메일, 비밀번호 칸의 높이 (기존 50px -> 45px로 줄였습니다)
  inputHeight: "45px", 
  
  // 4. 로그인 버튼 크기 (입력칸 2개 높이 + 중간 여백에 딱 맞춘 크기입니다)
  buttonWidth: "75px",
  buttonHeight: "98px", 
};

const Login = () => {
  // 🔥 const navigate = useNavigate(); 줄을 삭제했습니다.
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMsg("이메일과 비밀번호를 모두 입력해주세요.");
      return;
    }

    setIsLoading(true); 
    setErrorMsg('');

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      const customerDocRef = doc(db, "customers", user.uid);
      const customerDocSnap = await getDoc(customerDocRef);

      setShowSuccessPopup(true);

      let targetPath = '/inspector/search'; 

      if (customerDocSnap.exists()) {
        const userData = customerDocSnap.data();
        if (userData.role === 'admin' || userData.role === 'manager') {
          targetPath = '/admin';
        } else if (userData.role === 'customer') {
          targetPath = '/reserve'; 
        }
      }

      setTimeout(() => {
        window.location.href = targetPath; 
      }, 300);

    } catch (error) {
      console.error("로그인 에러:", error);
      setIsLoading(false);
      if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
        setErrorMsg("이메일 또는 비밀번호가 일치하지 않습니다.");
      } else {
        setErrorMsg("로그인 중 문제가 발생했습니다.");
      }
    }
  };

  return (
    <div className="min-h-screen flex justify-center bg-gray-950 font-sans">
      
      {/* 🔥 [핵심 수정] max-w-[430px]를 표준 클래스인 max-w-md로 변경하여 경고 제거 */}
      <div className="relative w-full max-w-md min-h-screen overflow-hidden shadow-2xl bg-black">

        <div 
          className="absolute inset-0 z-0 bg-center bg-cover bg-no-repeat"
          style={{ backgroundImage: `url(${loginBg})` }}
        ></div>

        {showSuccessPopup && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm transition-opacity">
            <div className="bg-white px-8 py-10 rounded-3xl shadow-2xl flex flex-col items-center transform scale-100 animate-bounce">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-4 shadow-inner">
                <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-xl font-black text-gray-800 tracking-tight">로그인 되었습니다!</h3>
            </div>
          </div>
        )}

        <div 
          className="absolute left-1/2 transform -translate-x-1/2 w-full z-10 px-4 flex flex-col items-center"
          style={{ top: UI_SETTINGS.topPosition, maxWidth: UI_SETTINGS.maxWidth }}
        >
          <form onSubmit={handleLogin} className="w-full flex gap-2">
            
            <div className="flex flex-col gap-2 flex-1">
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="이메일"
                className="w-full bg-white/20 backdrop-blur-md border border-white/40 rounded-xl text-white placeholder-white/90 text-sm font-bold outline-none px-4 transition-all focus:ring-2 focus:ring-blue-400 shadow-md"
                style={{ height: UI_SETTINGS.inputHeight }}
              />
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="비밀번호"
                className="w-full bg-white/20 backdrop-blur-md border border-white/40 rounded-xl text-white placeholder-white/90 text-sm font-bold outline-none px-4 transition-all focus:ring-2 focus:ring-blue-400 shadow-md"
                style={{ height: UI_SETTINGS.inputHeight }}
              />
            </div>

            <button 
              type="submit" 
              disabled={isLoading || showSuccessPopup} 
              className="bg-blue-600/80 backdrop-blur-md hover:bg-blue-500 text-white font-black rounded-xl shadow-lg active:scale-95 transition-all disabled:bg-gray-500/50 flex items-center justify-center border border-blue-400/50"
              style={{ width: UI_SETTINGS.buttonWidth, height: UI_SETTINGS.buttonHeight }}
            >
              {isLoading ? "확인중" : "로그인"}
            </button>
          </form>

          {errorMsg && (
            <p className="w-full mt-3 text-xs font-bold text-red-200 text-center bg-red-900/60 p-2.5 rounded-lg border border-red-500/40">
              {errorMsg}
            </p>
          )}

          <div className="mt-6 flex items-center justify-center gap-3 drop-shadow-md">
            <Link to="/register" className="text-xs font-black text-white hover:text-blue-300 transition-colors underline underline-offset-4 decoration-2">
              고객 회원가입
            </Link>
            <span className="text-white/50 font-bold text-xs">|</span>
            <Link to="/inspector-register" className="text-xs font-black text-white hover:text-blue-300 transition-colors underline underline-offset-4 decoration-2">
              진단평가사 가입
            </Link>
          </div>
          
        </div>
      </div>
    </div>
  );
};

export default Login;