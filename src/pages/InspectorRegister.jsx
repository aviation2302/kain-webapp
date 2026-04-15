import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db } from '../firebase'; 
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, setDoc, serverTimestamp, getDoc } from 'firebase/firestore'; 

const InspectorRegister = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    passwordConfirm: '',
    phone: '',
    affiliation: '' // 소속 (선택사항)
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    // 1. 필수 항목 검사
    if (!formData.name || !formData.email || !formData.password || !formData.passwordConfirm || !formData.phone) {
      setErrorMsg('모든 필수 항목을 입력해주세요.');
      return;
    }

    // 2. 비밀번호 확인
    if (formData.password !== formData.passwordConfirm) {
      setErrorMsg('비밀번호가 일치하지 않습니다.');
      return;
    }

    // 3. 비밀번호 길이 검사
    if (formData.password.length < 6) {
      setErrorMsg('비밀번호는 6자리 이상이어야 합니다.');
      return;
    }

    setIsLoading(true);

    try {
      // 🛠️ [추가] 관리자 설정(자동 승인 여부) 가져오기
      const configDoc = await getDoc(doc(db, "settings", "system_config"));
      const isAutoApprove = configDoc.exists() ? (configDoc.data().autoApprove || false) : false;

      // 4. Firebase Authentication(로그인 서버)에 계정 생성
      const userCredential = await createUserWithEmailAndPassword(auth, formData.email, formData.password);
      const user = userCredential.user;

      // 5. Auth 프로필에 이름 업데이트
      await updateProfile(user, { displayName: formData.name });

      // 6. Firestore(데이터베이스)에 평가사 정보 저장
      await setDoc(doc(db, "customers", user.uid), {
        uid: user.uid,
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        affiliation: formData.affiliation,
        role: 'inspector',
        // 🔥 관리자 설정에 따라 승인 여부 결정 (AdminUsers.jsx와 필드명 isApproved로 통일)
        isApproved: isAutoApprove, 
        createdAt: serverTimestamp(),
      });

      // 📢 승인 정책에 따른 알림 메시지 차별화
      if (isAutoApprove) {
        alert("진단평가사 가입이 완료되었습니다! 즉시 활동이 가능합니다.");
      } else {
        alert("진단평가사 가입 신청이 완료되었습니다! 관리자 승인 후 활동이 가능합니다.");
      }
      
      navigate('/login');

    } catch (error) {
      console.error("회원가입 에러:", error);
      if (error.code === 'auth/email-already-in-use') {
        setErrorMsg('이미 사용 중인 이메일입니다.');
      } else if (error.code === 'auth/invalid-email') {
        setErrorMsg('유효하지 않은 이메일 형식입니다.');
      } else {
        setErrorMsg(`가입 중 오류가 발생했습니다: ${error.message}`);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <h2 className="mt-6 text-center text-2xl md:text-3xl font-black text-gray-900 tracking-tight">
          진단평가사 가입
        </h2>
        <p className="mt-2 text-center text-sm font-bold text-gray-500">
          KAIN 파트너 평가사로 활동하기 위한 계정 생성
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow-xl sm:rounded-3xl sm:px-10 border border-gray-100">
          <form className="space-y-5" onSubmit={handleSubmit}>
            
            {/* 이름 입력 */}
            <div>
              <label className="block text-sm font-black text-gray-700 mb-1">이름 (실명) *</label>
              <input type="text" name="name" value={formData.name} onChange={handleChange} required
                className="appearance-none block w-full px-4 py-3 border border-gray-300 rounded-xl shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-bold transition-all"
                placeholder="홍길동"
              />
            </div>

            
            {/* 연락처 입력 */}
            <div>
              <label className="block text-sm font-black text-gray-700 mb-1">휴대폰 번호 *</label>
              <input type="tel" name="phone" value={formData.phone} onChange={handleChange} required
                className="appearance-none block w-full px-4 py-3 border border-gray-300 rounded-xl shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-bold transition-all"
                placeholder="010-0000-0000"
              />
            </div>

            {/* 이메일 입력 */}
            <div>
              <label className="block text-sm font-black text-gray-700 mb-1">이메일 (로그인 아이디) *</label>
              <input type="email" name="email" value={formData.email} onChange={handleChange} required
                className="appearance-none block w-full px-4 py-3 border border-gray-300 rounded-xl shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-bold transition-all"
                placeholder="example@gmail.com"
              />
            </div>

            {/* 비밀번호 입력 */}
            <div>
              <label className="block text-sm font-black text-gray-700 mb-1">비밀번호 *</label>
              <input type="password" name="password" value={formData.password} onChange={handleChange} required
                className="appearance-none block w-full px-4 py-3 border border-gray-300 rounded-xl shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-bold transition-all"
                placeholder="6자리 이상 입력"
              />
            </div>

            {/* 비밀번호 확인 */}
            <div>
              <label className="block text-sm font-black text-gray-700 mb-1">비밀번호 확인 *</label>
              <input type="password" name="passwordConfirm" value={formData.passwordConfirm} onChange={handleChange} required
                className="appearance-none block w-full px-4 py-3 border border-gray-300 rounded-xl shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-bold transition-all"
                placeholder="비밀번호 다시 입력"
              />
            </div>

            {/* 소속 입력 */}
            <div>
              <label className="block text-sm font-black text-gray-700 mb-1">보유 자격증</label>
              <input type="text" name="affiliation" value={formData.affiliation} onChange={handleChange}
                className="appearance-none block w-full px-4 py-3 border border-gray-300 rounded-xl shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-bold transition-all"
                placeholder="예: 진단평가사, 정비기능사"
              />
            </div>

            {/* 에러 메시지 출력 */}
            {errorMsg && (
              <div className="text-sm font-bold text-red-500 bg-red-50 p-3 rounded-lg border border-red-100 text-center">
                {errorMsg}
              </div>
            )}

            {/* 가입 버튼 */}
            <div className="pt-2">
              <button type="submit" disabled={isLoading}
                className="w-full flex justify-center py-4 px-4 border border-transparent rounded-xl shadow-md text-base font-black text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-300 active:scale-95 transition-all"
              >
                {isLoading ? '처리 중...' : '진단평가사 가입하기'}
              </button>
            </div>
            
            <div className="text-center mt-4">
              <button type="button" onClick={() => navigate('/login')} className="text-sm font-bold text-gray-500 hover:text-blue-600 underline underline-offset-4 transition-colors">
                이미 계정이 있으신가요? 로그인하기
              </button>
            </div>

          </form>
        </div>
      </div>
    </div>
  );
};

export default InspectorRegister;