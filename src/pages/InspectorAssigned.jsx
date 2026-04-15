import React, { useState, useEffect } from 'react';
import { auth, db } from '../firebase';
// 🔥 핵심 수정 3: 이 화면도 실시간 감지를 적용하여, 관리자가 배정하면 화면에 즉각 나타나도록 만듭니다.
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';

// 🎨 [스타일 통합 관리표]
// 여기서 글씨 크기와 굵기를 자유롭게 변경하세요!
// [크기] text-xs(아주작게) < text-sm(작게) < text-base(기본) < text-lg(크게) < text-xl(아주크게) < text-2xl(왕크게)
// [굵기] font-normal(기본) < font-medium(중간) < font-bold(굵게) < font-black(아주굵게)
const STYLE = {
  pageTitle: "text-2xl font-black text-gray-900",       // 1. 최상단 제목 (나의 배정 내역)
  pageSubtitle: "text-sm font-bold text-gray-500",      // 2. 제목 아래 설명문구
  realtimeBadge: "text-xs font-bold text-blue-600",     // 3. 실시간 연동 중 뱃지
  cardBadge: "text-xs font-black text-blue-700",        // 4. 리스트 안의 '내 배정건' 뱃지
  carModel: "text-lg font-black text-gray-900",         // 5. ⭐ 차종 (가장 눈에 띄게 큼직하게)
  carNumber: "text-base font-black text-blue-600",      // 6. ⭐ 차량번호 (파란색으로 뚜렷하게)
  infoLabel: "text-sm font-bold text-gray-500",         // 7. 정보 라벨 (예약일:, 지역:, 의뢰처:)
  infoValue: "text-sm font-black text-gray-800",        // 8. 정보 내용 (날짜, 지역명 등)
  memoText: "text-sm font-bold text-gray-700",          // 9. 특이사항(메모) 내용
  actionButton: "text-sm font-black",                   // 10. 하단 버튼 글씨 (고객연락, 진단평가 시작)
  emptyMessage: "text-lg font-black text-gray-800",     // 11. 배정 차량 없을 때 중앙 안내문구
};

const InspectorAssigned = () => {
  const [assignedList, setAssignedList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;
    setIsLoading(true);

    const q = query(
      collection(db, "reservations"),
      where("inspectorId", "==", user.uid),
      where("status", "in", ["assigned", "배정완료"])
    );

    // 🔥 실시간 감지 시작
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const data = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      data.sort((a, b) => {
        const timeB = b.assignedAt?.toMillis() || b.createdAt?.toMillis() || 0;
        const timeA = a.assignedAt?.toMillis() || a.createdAt?.toMillis() || 0;
        return timeB - timeA;
      });

      setAssignedList(data);
      setIsLoading(false);
    }, (error) => {
      console.error("배정 내역 실시간 불러오기 실패:", error);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleStartInspection = (item) => {
    navigate('/inspector/mark', { state: { job: item } });
  };

  return (
    <div className="p-4 pb-24 min-h-[calc(100vh-80px)] bg-gray-50/50">

      {/* 상단 헤더 */}
      <div className="mb-5 mt-1 flex justify-between items-end">
        <div>
          <h2 className={`${STYLE.pageTitle} tracking-tight`}>나의 배정 내역</h2>
          <p className={`${STYLE.pageSubtitle} mt-1`}>배정받은 차량을 확인하고 진단을 시작하세요.</p>
        </div>
        <div className={`${STYLE.realtimeBadge} bg-blue-50 px-2.5 py-1.5 rounded-lg border border-blue-100`}>
          ⚡ 실시간 연동 중
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mb-3"></div>
          <p className="text-sm font-bold text-gray-400">데이터를 불러오는 중...</p>
        </div>
      ) : assignedList.length === 0 ? (
        <div className="bg-white rounded-3xl shadow-sm border border-gray-200 p-10 flex flex-col items-center justify-center text-center">
          <span className="text-4xl mb-3">🚘</span>
          <h3 className={`${STYLE.emptyMessage} mb-2`}>배정받은 차량이 없습니다.</h3>
          <p className="text-sm font-bold text-gray-400">조회 탭에서 새로운 예약을 배정받아 보세요.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {assignedList.map((item) => (
            <div key={item.id} className="bg-white rounded-2xl shadow-sm border border-blue-200 p-4 flex flex-col gap-3 relative overflow-hidden">
              
              {/* 카드 상단 파란색 포인트 바 */}
              <div className="absolute top-0 left-0 w-full h-1.5 bg-blue-500"></div>

              {/* 차종 및 차량번호 헤더 */}
              <div className="flex items-center gap-2 mb-1 mt-1">
                <span className={`bg-blue-100 px-2 py-1 rounded shrink-0 ${STYLE.cardBadge}`}>
                  내 배정건
                </span>
                <h3 className={`${STYLE.carModel} truncate flex-1 leading-tight`}>
                  {item.vehicleModel}
                </h3>
                <span className={`${STYLE.carNumber} shrink-0`}>
                  {item.vehicleNo}
                </span>
              </div>

              {/* 상세 정보 박스 */}
              <div className="grid grid-cols-2 gap-y-2.5 gap-x-2 bg-gray-50/80 rounded-xl px-3 py-3 border border-gray-100">
                <div className="flex items-center overflow-hidden">
                  <span className={`${STYLE.infoLabel} w-14 shrink-0`}>예약일:</span>
                  <span className={`${STYLE.infoValue} truncate`}>{item.evalDate}</span>
                </div>
                <div className="flex items-center overflow-hidden">
                  <span className={`${STYLE.infoLabel} w-12 shrink-0`}>지역:</span>
                  <span className={`${STYLE.infoValue} truncate`}>{item.region}</span>
                </div>
                <div className="flex items-center overflow-hidden col-span-2">
                  <span className={`${STYLE.infoLabel} w-14 shrink-0`}>의뢰처:</span>
                  <span className={`${STYLE.infoValue} truncate`}>{item.companyName}</span>
                </div>
                
                {/* 메모(특이사항) */}
                {item.memo && (
                  <div className="flex items-start overflow-hidden col-span-2 bg-yellow-50/80 p-2.5 rounded-lg mt-1 border border-yellow-100">
                    <span className="text-sm mr-1.5 mt-0.5">📝</span>
                    <span className={`${STYLE.memoText} leading-relaxed break-all`}>{item.memo}</span>
                  </div>
                )}
              </div>

              {/* 액션 버튼 */}
              <div className="flex gap-2 mt-2">
                <a
                  href={`tel:${item.phone}`}
                  className={`flex-1 bg-gray-100 hover:bg-gray-200 text-gray-800 py-3.5 rounded-xl flex items-center justify-center gap-1.5 transition-colors ${STYLE.actionButton}`}
                >
                  <span>📞</span> 고객 연락
                </a>
                <button
                 onClick={() => handleStartInspection(item)}
                  className={`flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3.5 rounded-xl flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all ${STYLE.actionButton}`}
                >
                  <span>📋</span> 진단평가 시작
                </button>
              </div>

            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default InspectorAssigned;