import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

// 📂 스크린샷에 확인된 src/assets/ 폴더 경로로 정확히 수정했습니다.
import serchIcon from '../assets/serch.png';
import assignIcon from '../assets/assign.png';
import evalIcon from '../assets/eval2.png';
import doneIcon from '../assets/done.png';

const InspectorNav = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // 탭 정보 정의
  const tabs = [
    { id: 'search', name: '조회', path: '/inspector/search', icon: serchIcon },
    { id: 'assigned', name: '배정', path: '/inspector/assigned', icon: assignIcon },
    { id: 'mark', name: '진단평가', path: '/inspector/mark', icon: evalIcon },
    { id: 'completed', name: '완료', path: '/inspector/completed', icon: doneIcon },
  ];

  return (
    <div className="flex w-full bg-white border-b border-gray-100 sticky top-0 z-40 shadow-sm px-2 overflow-hidden">
      {tabs.map((tab) => {
        // 현재 경로에 따라 활성화 여부 확인
        const isActive = location.pathname.includes(tab.path);
        
        return (
          <button
            key={tab.id}
            onClick={() => navigate(tab.path)}
            className="flex-1 flex flex-col items-center justify-center py-2 transition-all duration-200 outline-none"
          >
            {/* 탭 이미지 아이콘: 활성화 시 opacity 100%, 비활성화 시 30% */}
            <div className={`flex flex-col items-center justify-center transition-all ${isActive ? 'scale-105 opacity-100' : 'opacity-30 grayscale-'}`}>
              <img 
                src={tab.icon} 
                alt={tab.name} 
                className="h-9 w-auto object-contain mb-0.5" 
              />
              
              {/* 탭 텍스트 */}
              <span className={`text-[10px] font-black ${isActive ? 'text-gray-900' : 'text-gray-400'}`}>
                {tab.name}
              </span>

              {/* 활성화 시 하단 파란색 바 */}
              {isActive && (
                <div className="w-full h bg-blue-600 rounded-full mt-1" />
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
};

export default InspectorNav;