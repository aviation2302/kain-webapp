import React, { useState, useEffect } from 'react';
import { auth, db } from '../firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';

const CustomerManage = () => {
  const [reservations, setReservations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchReservations = async () => {
      try {
        const user = auth.currentUser;
        if (!user) return;

        const q = query(
          collection(db, "reservations"),
          where("customerId", "==", user.uid)
        );

        const querySnapshot = await getDocs(q);
        const data = querySnapshot.docs
          .map(doc => ({
            id: doc.id,
            ...doc.data()
          }))
          // 🔥 수정 포인트 1: '진단완료' 상태인 항목은 관리 목록에서 제외합니다.
          .filter(item => item.status !== '진단완료');

        data.sort((a, b) => {
          const timeB = b.createdAt?.toMillis() || 0;
          const timeA = a.createdAt?.toMillis() || 0;
          return timeB - timeA;
        });

        setReservations(data);
      } catch (error) {
        console.error("예약 내역 불러오기 실패:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchReservations();
  }, []);

  // 🏷️ 뱃지 여백 최소화 및 상태값 매칭 수정
  const getStatusBadge = (status) => {
    // 🔥 수정 포인트 2: DB에 저장된 실제 상태값(한글)과 매칭되도록 케이스를 수정했습니다.
    switch (status) {
      case '접수':
      case 'pending':
        return <span className="bg-yellow-100 text-yellow-700 px-1.5 py-0.5 rounded text-[10px] font-black tracking-tighter inline-block">배정대기</span>;
      case '배정완료':
      case '진단중':
      case 'assigned':
        return <span className="bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded text-[10px] font-black tracking-tighter inline-block">진단중</span>;
      case '진단완료':
      case 'completed':
        return <span className="bg-green-100 text-green-700 px-1.5 py-0.5 rounded text-[10px] font-black tracking-tighter inline-block">진단완료</span>;
      default:
        // 상태값이 비어있거나 '접수'인 경우 기본적으로 배정대기로 표시
        return <span className="bg-yellow-100 text-yellow-700 px-1.5 py-0.5 rounded text-[10px] font-black tracking-tighter inline-block">배정대기</span>;
    }
  };

  return (
    <div className="p-4 pb-24 min-h-[calc(100vh-80px)] bg-gray-50/50">
      
      <div className="mb-4 mt-1">
        <h2 className="text-xl font-black text-gray-900 tracking-tight">진단관리</h2>
        <p className="text-[11px] font-bold text-gray-400 mt-0.5">현재 진행 중인 진단 내역을 확인하세요.</p>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mb-3"></div>
          <p className="text-xs font-bold text-gray-400">불러오는 중...</p>
        </div>
      ) : reservations.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 flex flex-col items-center justify-center text-center">
          <span className="text-2xl mb-2">⚙️</span>
          <h3 className="text-sm font-black text-gray-800 mb-1">진행 중인 진단 내역이 없습니다.</h3>
          <p className="text-[11px] font-bold text-gray-400">완료된 내역은 평가레포트 탭에서 확인하세요.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {reservations.map((item) => (
            <div key={item.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-3 relative transition-all">
              
              {/* 1. 상단: 상태 뱃지 */}
              <div className="mb-1.5 flex items-center gap-1.5">
                {getStatusBadge(item.status)}
                {item.memo && <span className="text-[10px] text-yellow-500" title={item.memo}>📝</span>}
              </div>

              {/* 2. 하단: 정보 */}
              <div className="grid grid-cols-2 gap-y-1 gap-x-2 text-[11px] tracking-tight">
                
                {/* 예약일 */}
                <div className="flex items-center overflow-hidden">
                  <span className="text-gray-400 font-bold w- flex-shrink-0">예약일:</span>
                  <span className="font-black text-gray-800 truncate">{item.evalDate}</span>
                </div>

                {/* 차량번호 */}
                <div className="flex items-center overflow-hidden">
                  <span className="text-gray-400 font-bold flex-shrink-">차량번호:</span>
                  <span className="font-black text-blue-600 truncate">{item.vehicleNo}</span>
                </div>

                {/* 지역 */}
                <div className="flex items-center overflow-hidden">
                  <span className="text-gray-400 font-bold w- flex-shrink-">지역:</span>
                  <span className="font-bold text-gray-700 truncate">{item.region}</span>
                </div>

                {/* 차종 */}
                <div className="flex items-center overflow-hidden">
                  <span className="text-gray-400 font-bold w- flex-shrink-">차종:</span>
                  <span className="font-bold text-gray-700 truncate">{item.vehicleModel}</span>
                </div>

              </div>
              
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CustomerManage;