import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { auth, db } from '../firebase'; 
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore'; 
import Layout from '../components/Layout'; 

import customerBmLogo from '../assets/customer-bg.jpg'; 

// 📞 연락처 자동 하이픈(-) 포맷 함수 추가
const formatPhoneNumber = (value) => {
  if (!value) return '';
  const cleaned = value.replace(/[^\d]/g, ''); // 숫자만 남기기
  
  if (cleaned.startsWith('02')) { // 서울 지역번호 처리
    if (cleaned.length <= 2) return cleaned;
    if (cleaned.length <= 5) return `${cleaned.slice(0, 2)}-${cleaned.slice(2)}`;
    if (cleaned.length <= 9) return `${cleaned.slice(0, 2)}-${cleaned.slice(2, 5)}-${cleaned.slice(5)}`;
    return `${cleaned.slice(0, 2)}-${cleaned.slice(2, 6)}-${cleaned.slice(6, 10)}`;
  }
  
  // 일반 모바일 및 그 외 지역번호 처리 (3-4-4 형태)
  if (cleaned.length <= 3) return cleaned;
  if (cleaned.length <= 7) return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`;
  return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 7)}-${cleaned.slice(7, 11)}`;
};

const CustomerRegister = () => {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState(''); 
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  // 🔥 팝업 표시 여부를 관리하는 상태 변수 추가
  const [showPopup, setShowPopup] = useState(false);

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!name || !email || !phone || !password || !confirmPassword) {
      setErrorMsg("모든 필드를 입력해주세요.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("비밀번호가 일치하지 않습니다.");
      return;
    }
    if (password.length < 6) {
      setErrorMsg("비밀번호는 최소 6자 이상이어야 합니다.");
      return;
    }

    setIsLoading(true);
    setErrorMsg('');

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      await updateProfile(user, { displayName: name });

      await setDoc(doc(db, "customers", user.uid), {
        uid: user.uid,
        name: name,
        email: email,
        phone: phone, // 하이픈이 포함된 상태로 저장됨
        role: "customer", 
        createdAt: serverTimestamp() 
      });

      // 🔥 가입 성공 시 팝업을 띄우고, 1초(1000ms) 뒤에 로그인 화면으로 자동 이동합니다!
      setShowPopup(true);
      setTimeout(() => {
        navigate('/login');
      }, 1000);

    } catch (error) {
      console.error("회원가입 에러:", error);
      if (error.code === 'auth/email-already-in-use') {
        setErrorMsg("이미 사용 중인 이메일입니다.");
      } else if (error.code === 'auth/invalid-email') {
        setErrorMsg("유효한 이메일 형식이 아닙니다.");
      } else if (error.code === 'auth/weak-password') {
        setErrorMsg("비밀번호가 너무 취약합니다."); 
      } else {
        setErrorMsg("회원가입 중 문제가 발생했습니다. 다시 시도해주세요.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const inputStyle = "w-full p-4 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-all";

  return (
    <Layout>
      <div className="max-w-md mx-auto p-4 flex-1 flex flex-col relative">
        
        {/* 🔥 1초 성공 팝업 오버레이 */}
        {showPopup && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm transition-opacity duration-300">
            <div className="bg-white px-10 py-8 rounded-3xl shadow-2xl flex flex-col items-center transform scale-100 animate-bounce">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-5 shadow-inner">
                {/* 성공 체크마크 아이콘 */}
                <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-xl font-black text-gray-800">회원가입되었습니다.</h3>
            </div>
          </div>
        )}

        <div className="bg-white rounded-3xl shadow-lg flex-1 flex flex-col overflow-hidden border border-gray-100">
          
          <div className="p-10 pb-6 flex flex-col items-center justify-center">
            <img 
              src={customerBmLogo} 
              alt="KAIN Logo" 
              className="w-48 h-auto mb-6 mx-auto block" 
            />
            <h2 className="text-2xl font-black text-gray-800 tracking-wider">새 고객 등록</h2>
          </div>

          <div className="p-8 flex-1">
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-gray-500 ml-1">이름</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="홍길동" className={inputStyle} />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-gray-500 ml-1">이메일</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="customer@email.com" className={inputStyle} />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-gray-500 ml-1">휴대전화</label>
                {/* 🔥 전화번호 입력창에 onChange를 통한 자동 포맷 적용 및 최대 길이 설정 */}
                <input 
                  type="tel" 
                  maxLength={13}
                  value={phone} 
                  onChange={(e) => setPhone(formatPhoneNumber(e.target.value))} 
                  placeholder="010-0000-0000" 
                  className={inputStyle} 
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-gray-500 ml-1">비밀번호</label>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="최소 6자 이상 입력" className={inputStyle} />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-gray-500 ml-1">비밀번호 확인</label>
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="비밀번호 재입력" className={inputStyle} />
              </div>

              {errorMsg && (
                <p className="text-xs font-bold text-red-500 text-center mt-2 bg-red-50 p-2 rounded-lg">
                  {errorMsg}
                </p>
              )}

              <button 
                type="submit" 
                disabled={isLoading}
                className="w-full py-4 mt-6 bg-blue-600 text-white font-black rounded-xl shadow-md active:scale-95 transition-all disabled:bg-blue-300"
              >
                {isLoading ? "가입 중..." : "가입 완료 및 로그인"}
              </button>
            </form>
            
            <div className="text-center mt-6">
              <span className="text-xs text-gray-500">이미 계정이 있으신가요? </span>
              <Link to="/login" className="text-xs font-bold text-blue-600 hover:text-blue-700">로그인</Link>
            </div>
            
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default CustomerRegister;