import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  
  // ✅ 임시 개발용 상태: 'customer' (고객) 또는 'inspector' (평가사)
  const [devMode, setDevMode] = useState('inspector'); 

  // 로그인 화면에서는 상단 메뉴바를 숨깁니다
  if (location.pathname === '/') return null;

  // 스위치 클릭 시 모드 변경 및 페이지 자동 이동 로직
  const toggleMode = () => {
    if (devMode === 'inspector') {
      setDevMode('customer');
      navigate('/report'); // 고객 모드로 바꾸면 레포트 화면으로 이동
    } else {
      setDevMode('inspector');
      navigate('/inspector/search'); // 평가사 모드로 바꾸면 조회 화면으로 이동
    }
  };

  return (
    <nav className="bg-white border-b sticky top-0 z-50">
      
      {/* 1. 최상단 헤더 영역 (기존 코드 그대로 유지!) */}
      <div className="max-w-md mx-auto px-4 h-14 flex items-center justify-between">
        {/* 왼쪽: 로고 */}
        <div 
          className="font-black text-blue-600 text-xl cursor-pointer" 
          onClick={() => navigate('/')}
        >
          KAIN
        </div>

        {/* 오른쪽: 개발용 스위치 & 로그아웃 */}
        <div className="flex items-center gap-3">
          {/* 🔄 마법의 개발용 스위치 */}
          <button
            onClick={toggleMode}
            className="flex items-center gap-1 text-[10px] font-bold px-3 py-1.5 rounded-full bg-gray-900 text-yellow-300 shadow-md active:scale-95 transition-all"
          >
            <span className="animate-spin-slow">🔄</span>
            {devMode === 'inspector' ? '평가사 모드' : '고객 모드'}
          </button>

          <button 
            onClick={() => navigate('/')}
            className="text-xs font-bold text-gray-400 hover:text-red-500 transition-colors"
          >
            로그아웃
          </button>
        </div>
      </div>
      
      {/* 2. 탭 메뉴 영역 (✅ 4단 탭으로 교체된 부분) */}
      <div className="flex w-full bg-gray-50 border-b text-sm font-bold text-gray-400 shadow-sm">
        {devMode === 'customer' ? (
          // 고객 모드 탭 (기존 유지)
          <>
            <button 
              onClick={() => navigate('/reserve')} 
              className={`py-3 flex-1 text-center transition-all ${location.pathname.includes('/reserve') ? 'text-blue-600 border-b-[3px] border-blue-600 bg-white' : 'hover:bg-gray-100'}`}
            >
              예약하기
            </button>
            <button 
              onClick={() => navigate('/report')} 
              className={`py-3 flex-1 text-center transition-all ${location.pathname.includes('/report') ? 'text-blue-600 border-b-[3px] border-blue-600 bg-white' : 'hover:bg-gray-100'}`}
            >
              평가레포트
            </button>
          </>
        ) : (
          // 🔥 평가사 모드 탭 (4단으로 확장!)
          <>
            <button 
              onClick={() => navigate('/inspector/search')} 
              className={`py-3 flex-1 text-center transition-all ${location.pathname.includes('/inspector/search') ? 'text-blue-600 border-b-[3px] border-blue-600 bg-white' : 'hover:bg-gray-100'}`}
            >
              조회
            </button>
            <button 
              onClick={() => navigate('/inspector/assigned')} 
              className={`py-3 flex-1 text-center transition-all ${location.pathname.includes('/inspector/assigned') ? 'text-blue-600 border-b-[3px] border-blue-600 bg-white' : 'hover:bg-gray-100'}`}
            >
              배정
            </button>
            <button 
              onClick={() => navigate('/inspector/mark')} 
              className={`py-3 flex-1 text-center transition-all ${location.pathname.includes('/inspector/mark') ? 'text-blue-600 border-b-[3px] border-blue-600 bg-white' : 'hover:bg-gray-100'}`}
            >
              진단평가
            </button>
            <button 
              onClick={() => navigate('/inspector/completed')} 
              className={`py-3 flex-1 text-center transition-all ${location.pathname.includes('/inspector/completed') ? 'text-blue-600 border-b-[3px] border-blue-600 bg-white' : 'hover:bg-gray-100'}`}
            >
              완료
            </button>
          </>
        )}
      </div>
    </nav>
  );
};

export default Navbar;