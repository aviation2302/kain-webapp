import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { auth, db } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';

import InspectorNav from './InspectorNav'; 
import bookIcon from '../assets/book.png';
import manageIcon from '../assets/manage.png';
import evalIcon from '../assets/eval.png';
import kainLogo from '../assets/cus-bg.png'; 

const Layout = ({ role, children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [userName, setUserName] = useState('');

  useEffect(() => {
    const fetchUserName = async () => {
      const user = auth.currentUser;
      if (user) {
        if (user.displayName) {
          setUserName(user.displayName);
        } else {
          try {
            const userRef = doc(db, 'customers', user.uid);
            const userSnap = await getDoc(userRef);
            if (userSnap.exists() && userSnap.data().name) {
              setUserName(userSnap.data().name);
            } else {
              setUserName(user.email.split('@')[0]);
            }
          } catch (error) {
            console.error("사용자 이름 찾기 실패:", error);
            setUserName(user.email.split('@')[0]);
          }
        }
      }
    };
    fetchUserName();
  }, [role, location.pathname]);

  // ✅ 로그아웃 함수: 확실한 초기화를 위해 window.location 사용
  const handleLogout = async () => {
    if (window.confirm("로그아웃 하시겠습니까?")) {
      try {
        await auth.signOut();
        window.location.href = "/login"; 
      } catch (error) {
        console.error("로그아웃 오류:", error);
      }
    }
  };

  const hideHeaderRoutes = ['/', '/login', '/register'];
  const shouldHideHeader = hideHeaderRoutes.includes(location.pathname);
  const isAdminPage = location.pathname.includes('/admin');
  const isActive = (path) => location.pathname.includes(path);

  // 🔥 핵심 수정: 관리자나 운영관리자일 경우 넓은 화면을 쓰도록 분기 처리
  const isWideScreenRole = role === 'admin' || role === 'manager';
  const containerClass = isWideScreenRole ? "w-full max-w-full px-4 md:px-8 mx-auto" : "max-w-md mx-auto w-full p-4 pb-2";
  const mainClass = isWideScreenRole ? "flex-1 w-full max-w-full relative" : "flex-1 w-full max-w-md mx-auto relative";

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      {!shouldHideHeader && (
        <header className="bg-white shadow-sm border-b border-gray-200 z-50 sticky top-0">
          {/* 🔥 관리자는 넓게, 일반 유저는 좁게 감싸는 틀 적용 */}
          <div className={`flex flex-col ${containerClass}`}>
            <div className="flex items-center justify-between w-full">
              
              <Link to={role === 'customer' ? "/customer/dashboard" : (role === 'admin' || role === 'manager') ? "/admin" : "/inspector/search"}>
                <img src={kainLogo} alt="KAIN logo" className="h-12 w-auto block transition-transform active:scale-95" />
              </Link>
              
              <div className="flex flex-col items-end gap-1">
                <div className="flex items-center gap-2">
                  
                  {/* 🔴 1. 로그아웃 버튼 */}
                  <button 
                    onClick={handleLogout}
                    className="text-[10px] font-bold px-2 py-1 rounded bg-white text-gray-500 border border-gray-300 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-all active:scale-95"
                  >
                    로그아웃
                  </button>

                  {/* 🟢 2. 권한 뱃지 */}
                  {role === 'admin' ? (
                    <span className="bg-purple-600 text-white text-[10px] px-2 py-1 rounded font-bold shadow-sm">👑 관리자</span>
                  ) : role === 'manager' ? (
                    <span className="bg-teal-600 text-white text-[10px] px-2 py-1 rounded font-bold shadow-sm">🛠 운영관리자</span>
                  ) : role === 'inspector' ? (
                    <span className="bg-[#1a2b4b] text-white text-[10px] px-2 py-1 rounded font-bold shadow-sm">평가사 모드</span>
                  ) : (
                    <span className="bg-blue-100 text-blue-700 text-[10px] px-2 py-1 rounded font-bold shadow-sm">고객 모드</span>
                  )}
                </div>

                {/* 🆔 사용자 이름 표시 */}
                {userName && (
                  <div className="text-[10px] font-bold text-gray-500 mr-1 mt-0.5">
                    Login-ID, <span className="text-gray-800 font-black">{userName}</span>님
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 하단 탭 바 (고객/평가사별) */}
          {!isAdminPage && role === 'customer' && (
            <div className="max-w-md mx-auto w-full flex border-t border-gray-100 bg-white px-2 py-3 mb-1">
              {[{ path: '/reserve', icon: bookIcon, name: '예약' }, { path: '/manage', icon: manageIcon, name: '진단관리' }, { path: '/report', icon: evalIcon, name: '평가레포트' }].map((tab) => {
                const active = isActive(tab.path);
                return (
                  <Link key={tab.path} to={tab.path} className={`relative flex-1 flex flex-col items-center justify-center transition-all duration-300 outline-none ${active ? 'opacity-100 scale-110 drop-shadow-lg z-10' : 'opacity-50 scale-90 hover:opacity-75 hover:scale-95'}`}>
                    <img src={tab.icon} alt={tab.name} className="h-10 w-auto object-contain transition-transform duration-300" />
                    {active && <span className="absolute -bottom-3 w-10 h-1 bg-blue-600 rounded-full shadow-sm"></span>}
                  </Link>
                );
              })}
            </div>
          )}

          {!isAdminPage && role === 'inspector' && (
            <div className="max-w-md mx-auto w-full">
              <InspectorNav />
            </div>
          )}
        </header>
      )}
      
      {/* 🔥 메인 컨텐츠 영역도 관리자일 때는 좌우 100% 확장되도록 설정 */}
      <main className={mainClass}>
        {children}
      </main>
    </div>
  );
};

export default Layout;