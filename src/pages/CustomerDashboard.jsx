import React from 'react';
import { auth } from '../firebase';
import { useNavigate } from 'react-router-dom';

const CustomerDashboard = () => {
  const navigate = useNavigate();
  const user = auth.currentUser;

  const handleLogout = async () => {
    await auth.signOut();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8 font-sans">
      <div className="bg-white rounded-3xl p-10 shadow-xl max-w-2xl mx-auto border border-gray-100">
        <div className="flex justify-between items-center mb-10">
          <div>
            <h1 className="text-3xl font-black text-gray-900 mb-2">반갑습니다, {user?.displayName || "고객"}님!</h1>
            <p className="text-sm text-gray-500 font-bold bg-blue-50 px-3 py-1 rounded-full inline-block">고객 전용 대시보드</p>
          </div>
          <button onClick={handleLogout} className="text-sm font-bold text-gray-500 hover:text-gray-700">로그아웃</button>
        </div>
        
        <div className="bg-gray-50 rounded-2xl p-6 text-center text-gray-500 font-bold border border-gray-100">
          여기에 고객님의 예약 내역이나 진단 완료 리포트 목록이 표시될 예정입니다.
        </div>
      </div>
    </div>
  );
};

export default CustomerDashboard;