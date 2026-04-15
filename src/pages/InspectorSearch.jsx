import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db } from '../firebase';
// 🔥 핵심 수정 2: onSnapshot을 추가하여 새로고침 없는 실시간 화면을 만듭니다.
import { collection, doc, serverTimestamp, runTransaction, onSnapshot } from 'firebase/firestore';

// 🎨 [스타일 통합 관리표]
// 여기서 글씨 크기와 굵기를 자유롭게 변경하세요!
// [크기] text-xs(아주작게) < text-sm(작게) < text-base(기본) < text-lg(크게) < text-xl(아주크게) < text-2xl(왕크게)
// [굵기] font-normal(기본) < font-medium(중간) < font-bold(굵게) < font-black(아주굵게)
const STYLE = {
  pageTitle: "text-2xl font-black text-gray-900",       // 1. 최상단 제목 (신규 예약 조회)
  pageSubtitle: "text-sm font-bold text-gray-500",      // 2. 제목 아래 설명문구
  realtimeBadge: "text-xs font-bold text-blue-600",     // 3. 실시간 연동 중 뱃지
  cardBadge: "text-xs font-black",                      // 4. 리스트 안의 '신규접수/공유배정' 뱃지 기본 굵기
  carModel: "text-lg font-black text-gray-900",         // 5. ⭐ 차종 (가장 눈에 띄게 큼직하게)
  carNumber: "text-base font-black text-blue-600",      // 6. ⭐ 차량번호 (파란색으로 뚜렷하게)
  assignButton: "text-sm font-black text-white",        // 7. 배정받기 버튼 글씨
  infoLabel: "text-sm font-bold text-gray-500",         // 8. 정보 라벨 (예약일:, 지역:, 의뢰처:)
  infoValue: "text-sm font-black text-gray-800",        // 9. 정보 내용 (날짜, 지역명 등)
  emptyMessage: "text-lg font-black text-gray-800",     // 10. 대기 중 예약 없을 때 중앙 안내문구
};

const InspectorSearch = () => {
  const navigate = useNavigate();
  const [pendingReservations, setPendingReservations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  useEffect(() => {
    setIsLoading(true);
    // 🔥 실시간 감지(onSnapshot) 시작! 카카오톡처럼 변동사항이 생기면 즉시 화면을 갱신합니다.
    const unsubscribe = onSnapshot(collection(db, "reservations"), (querySnapshot) => {
      const allData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      const pendingData = allData.filter(item => {
        const status = item.status || "";
        const assigned = item.assignedInspector || item.inspectorId || "";

        const isCompleted = ["배정완료", "진단완료", "완료"].includes(status);
        if (isCompleted) return false;

        const isWaitingStatus = ["pending", "접수", "예약대기", "배정대기"].includes(status);
        const isShared = ["공유", "shared", "공유배정"].includes(assigned);

        return isWaitingStatus || isShared;
      });

      const uniqueData = pendingData.filter((v, i, a) => a.findIndex(t => t.id === v.id) === i);
      uniqueData.sort((a, b) => {
        const timeB = b.createdAt?.toMillis() || 0;
        const timeA = a.createdAt?.toMillis() || 0;
        return timeB - timeA;
      });

      setPendingReservations(uniqueData);
      setIsLoading(false);
    }, (error) => {
      console.error("실시간 불러오기 실패:", error);
      setIsLoading(false);
    });

    // 화면을 나갈 때 실시간 감지를 종료합니다.
    return () => unsubscribe();
  }, []);

  const handleAssign = async (reservationId, vehicleNo) => {
    const confirmAssign = window.confirm(`차량 [${vehicleNo}]의 진단을 배정받으시겠습니까?`);
    if (!confirmAssign) return;

    const user = auth.currentUser;
    if (!user) {
      alert("로그인 정보가 없습니다.");
      return;
    }

    const reservationRef = doc(db, "reservations", reservationId);

    try {
      await runTransaction(db, async (transaction) => {
        const resSnap = await transaction.get(reservationRef);
        if (!resSnap.exists()) throw "존재하지 않는 예약입니다.";

        const resData = resSnap.data();
        const assigned = resData.assignedInspector || resData.inspectorId || "";
        const isShared = ["공유", "shared", "공유배정"].includes(assigned);

        if (resData.status === "배정완료" || (assigned && !isShared)) {
          throw "이미 다른 평가사에게 배정이 완료된 건입니다.";
        }

        transaction.update(reservationRef, {
          status: '배정완료', 
          inspectorId: user.uid,
          inspectorName: user.displayName || user.email?.split('@')[0] || '담당 평가사',
          assignedInspector: user.uid, 
          assignedAt: serverTimestamp()
        });
      });

      alert("성공적으로 배정되었습니다! [배정] 탭으로 이동합니다.");
      navigate('/inspector/assigned');

    } catch (error) {
      console.error("배정 처리 중 에러 발생:", error);
      alert(typeof error === 'string' ? error : "배정 처리 중 문제가 발생했습니다. 이미 마감되었을 수 있습니다.");
    }
  };

  return (
    <div className="p-4 pb-24 min-h-[calc(100vh-80px)] bg-gray-50/50">
      
      {/* 상단 헤더 */}
      <div className="mb-5 mt-1 flex justify-between items-end">
        <div>
          <h2 className={`${STYLE.pageTitle} tracking-tight`}>신규 예약 조회</h2>
          <p className={`${STYLE.pageSubtitle} mt-1`}>대기 중인 차량을 선택하여 배정받으세요.</p>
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
      ) : pendingReservations.length === 0 ? (
        <div className="bg-white rounded-3xl shadow-sm border border-gray-200 p-10 flex flex-col items-center justify-center text-center">
          <span className="text-4xl mb-3">🔍</span>
          <h3 className={`${STYLE.emptyMessage} mb-2`}>대기 중인 신규 예약이 없습니다.</h3>
        </div>
      ) : (
        <div className="space-y-4">
          {pendingReservations.map((item) => {
            const assigned = item.assignedInspector || item.inspectorId || "";
            const isSharedBadge = ["공유", "shared", "공유배정"].includes(assigned);

            return (
              <div key={item.id} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-4 flex flex-col gap-3">
                <div className="flex justify-between items-start">
                  
                  {/* 차종, 차량번호, 뱃지 영역 */}
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`px-2 py-1 rounded tracking-tight shrink-0 ${STYLE.cardBadge} ${
                        isSharedBadge 
                        ? 'bg-purple-100 text-purple-700' 
                        : 'bg-yellow-100 text-yellow-700'
                      }`}>
                        {isSharedBadge ? '공유배정' : '신규접수'}
                      </span>
                      <h3 className={`${STYLE.carModel} truncate leading-tight flex-1`}>
                        {item.vehicleModel}
                      </h3>
                      {item.memo && <span className="text-sm text-yellow-500 shrink-0" title={item.memo}>📝</span>}
                    </div>
                    <div className="mb-1">
                      <span className={`${STYLE.carNumber} leading-none block`}>
                        {item.vehicleNo}
                      </span>
                    </div>
                  </div>

                  {/* 배정받기 버튼 */}
                  <button 
                    onClick={() => handleAssign(item.id, item.vehicleNo)}
                    className={`bg-blue-600 hover:bg-blue-700 px-4 py-3 rounded-xl shadow-sm active:scale-95 shrink-0 transition-all ml-2 ${STYLE.assignButton}`}
                  >
                    배정받기
                  </button>
                </div>

                {/* 상세 정보 박스 */}
                <div className="grid grid-cols-2 gap-y-2 gap-x-2 bg-gray-50/80 rounded-xl px-3 py-3 border border-gray-100 mt-1">
                  <div className="flex items-center overflow-hidden">
                    <span className={`${STYLE.infoLabel} w-14 shrink-0`}>예약일:</span>
                    <span className={`${STYLE.infoValue} truncate`}>{item.evalDate || item.date}</span>
                  </div>
                  <div className="flex items-center overflow-hidden">
                    <span className={`${STYLE.infoLabel} w-12 shrink-0`}>지역:</span>
                    <span className={`${STYLE.infoValue} truncate`}>{item.region || item.location}</span>
                  </div>
                  <div className="flex items-center overflow-hidden">
                    <span className={`${STYLE.infoLabel} w-14 shrink-0`}>의뢰처:</span>
                    <span className={`${STYLE.infoValue} truncate`}>{item.companyName || item.customerName}</span>
                  </div>
                  <div className="flex items-center overflow-hidden">
                    <span className={`${STYLE.infoLabel} w-12 shrink-0`}>연락:</span>
                    <span className={`${STYLE.infoValue} truncate`}>{item.phone}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default InspectorSearch;