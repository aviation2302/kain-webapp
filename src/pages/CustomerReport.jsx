import React, { useState, useEffect } from 'react';
import { auth, db } from '../firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';

const CustomerReport = () => {
  const [reports, setReports] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchReports = async () => {
      try {
        const user = auth.currentUser;
        if (!user) return;

        // 현재 로그인한 고객의 전체 내역을 불러옵니다.
        const q = query(
          collection(db, "reservations"),
          where("customerId", "==", user.uid)
        );

        const querySnapshot = await getDocs(q);
        
        // 평가사가 저장하는 상태값인 '진단완료'와 일치하는 것만 필터링
        const data = querySnapshot.docs
          .map(doc => ({
            id: doc.id,
            ...doc.data()
          }))
          .filter(item => item.status === '진단완료');

        // 최신 완료일(또는 신청일) 기준으로 정렬
        data.sort((a, b) => {
          const timeB = b.completedAt?.toMillis() || b.createdAt?.toMillis() || 0;
          const timeA = a.completedAt?.toMillis() || a.createdAt?.toMillis() || 0;
          return timeB - timeA;
        });

        setReports(data);
      } catch (error) {
        console.error("레포트 내역 불러오기 실패:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchReports();
  }, []);

  return (
    <div className="p-4 pb-24 min-h-[calc(100vh-80px)] bg-gray-50/50">
      
      <div className="mb-4 mt-1">
        <h2 className="text-xl font-black text-gray-900 tracking-tight">평가레포트</h2>
        <p className="text-[11px] font-bold text-gray-400 mt-0.5">진단이 완료된 차량의 상세 레포트를 확인하세요.</p>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mb-3"></div>
          <p className="text-xs font-bold text-gray-400">레포트를 불러오는 중...</p>
        </div>
      ) : reports.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 flex flex-col items-center justify-center text-center">
          <span className="text-2xl mb-2">📄</span>
          <h3 className="text-sm font-black text-gray-800 mb-1">완료된 진단 레포트가 없습니다.</h3>
          <p className="text-[11px] font-bold text-gray-400">평가사가 진단을 마치면 이곳에 표시됩니다.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {reports.map((item) => (
            <div key={item.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-3 relative transition-all flex items-center justify-between">
              
              {/* 왼쪽: 차량 및 기본 정보 */}
              <div className="flex-1 min-w-0 pr-3">
                <div className="mb-1.5 flex items-center gap-1.5">
                  <span className="bg-green-100 text-green-700 px-1.5 py-0.5 rounded text-[10px] font-black tracking-tighter inline-block">진단완료</span>
                  <span className="text-[10px] font-bold text-gray-400 truncate tracking-tight">{item.vehicleInfo?.evalDate || item.evalDate} 평가 완료</span>
                </div>

                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-[13px] font-black text-gray-900 truncate leading-none pt-0.5">
                    {item.vehicleInfo?.model || item.vehicleModel}
                  </h3>
                </div>

                <div className="flex items-center text-[11px] tracking-tight overflow-hidden">
                  {/* 🔥 수정된 부분: w-12 shrink-0 적용 */}
                  <span className="text-gray-400 font-bold w-12 shrink-0">차량번호:</span>
                  <span className="font-black text-blue-600 truncate">{item.vehicleInfo?.carNumber || item.vehicleNo}</span>
                </div>
              </div>

              {/* 오른쪽: 리포트 보기 버튼 (복구됨) */}
              <button 
                onClick={() => navigate(`/customer/report/${item.id}`)}
                /* 🔥 수정된 부분: shrink-0 적용 */
                className="shrink-0 bg-blue-50 hover:bg-blue-100 text-blue-600 border border-blue-200 font-black text-[11px] px-3 py-4 rounded-lg flex flex-col items-center justify-center transition-colors active:bg-blue-200 shadow-sm"
              >
                <span className="text-lg mb-0.5">📄</span>
                <span>리포트 보기</span>
              </button>
              
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CustomerReport;