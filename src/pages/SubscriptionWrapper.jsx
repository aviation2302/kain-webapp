import React, { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { db } from '../firebase';
// ✅ 결제 완료 후 DB를 수정하기 위해 updateDoc을 추가로 가져옵니다.
import { doc, getDoc, updateDoc } from 'firebase/firestore'; 
import { getAuth, onAuthStateChanged } from 'firebase/auth';

const SubscriptionWrapper = ({ children }) => {
  const [hasAccess, setHasAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [daysLeft, setDaysLeft] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  
  // ✅ 결제 함수에서 유저 정보를 쓰기 위해 상태로 저장해둡니다.
  const [currentUser, setCurrentUser] = useState(null); 
  // 🔥 관리자 여부를 체크하기 위한 상태 추가
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const auth = getAuth();
    
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setIsAuthenticated(false);
        setLoading(false);
        return;
      }

      setIsAuthenticated(true);
      setCurrentUser(user); // 현재 로그인한 유저 정보 저장
      const currentUserId = user.uid;

      try {
        // 🔥 수정: "users" 폴더 대신 "customers" 폴더에서 유저 정보를 찾습니다!
        const userRef = doc(db, "customers", currentUserId);
        const userSnap = await getDoc(userRef);
        
        if (userSnap.exists()) {
          const userData = userSnap.data();
          
          // 👑 최고 관리자(admin) VIP 프리패스 로직!
          if (userData.role === 'admin') {
            setIsAdmin(true);
            setHasAccess(true); // 무조건 통과!
            setLoading(false);
            return; 
          }

          // 평가사의 경우 시스템 결제 설정 확인
          const systemRef = doc(db, "settings", "system");
          const systemSnap = await getDoc(systemRef);
          const isPaymentRequired = systemSnap.exists() ? systemSnap.data().requirePayment : false;

          if (!isPaymentRequired) {
            setHasAccess(true);
            setLoading(false);
            return;
          }

          const endDate = userData.subscriptionEndDate?.toDate() || new Date(0); 
          const today = new Date();
          
          const timeDiff = endDate.getTime() - today.getTime();
          const diffDays = Math.ceil(timeDiff / (1000 * 3600 * 24));
          
          setDaysLeft(diffDays);

          if (diffDays > 0) {
            setHasAccess(true);
          } else {
            setHasAccess(false);
          }
        } else {
          setHasAccess(false);
        }
      } catch (error) {
        console.error("구독 확인 중 에러:", error);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // 🔥 포트원 결제창을 띄우는 핵심 함수!
  const handlePayment = () => {
    if (!currentUser) return;

    // 1. 포트원 객체 초기화 (알려주신 식별코드 입력)
    const IMP = window.IMP;
    IMP.init('imp36538435'); 

    // 2. 결제 요청 데이터 세팅
    const data = {
      pg: "kakaopay", // 포트원 콘솔에 추가한 카카오페이 채널
      pay_method: "card",
      merchant_uid: `mid_${new Date().getTime()}`, // 고유 주문번호 생성
      name: "KAIN 1개월 이용권",
      amount: 100, // 테스트 결제 금액
      buyer_email: currentUser.email,
      buyer_name: "KAIN 평가사",
    };

    // 3. 결제창 호출 및 결과 처리
    IMP.request_pay(data, async (response) => {
      if (response.success) {
        // ✅ 결제가 성공하면 DB의 구독 만료일을 30일 뒤로 늘려줍니다.
        try {
          // 🔥 수정: 결제 완료 업데이트도 "customers" 폴더에 저장합니다!
          const userRef = doc(db, "customers", currentUser.uid);
          const newEndDate = new Date();
          newEndDate.setDate(newEndDate.getDate() + 30); // 오늘 날짜 + 30일

          await updateDoc(userRef, {
            subscriptionEndDate: newEndDate
          });

          alert("결제가 완료되었습니다! 1개월 이용권이 등록되었습니다.");
          setHasAccess(true); // 자물쇠 화면을 없애고 바로 통과시킵니다!
          setDaysLeft(30);

        } catch (error) {
          console.error("DB 업데이트 실패:", error);
          alert("결제는 완료되었으나 시스템 반영에 실패했습니다. 관리자에게 문의하세요.");
        }
      } else {
        // 결제 실패 또는 사용자가 창을 닫은 경우
        alert(`결제에 실패하였습니다. 에러 내용: ${response.error_msg}`);
      }
    });
  };

  if (loading) {
    return <div className="text-center p-10 font-bold text-blue-500 animate-pulse">이용 권한을 확인 중입니다...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  // 차단된 사용자에게 결제 유도
  if (!hasAccess) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] bg-gray-50 p-4 text-center">
        <p className="text-5xl mb-4">🔒</p>
        <h1 className="text-2xl font-black text-gray-800 mb-2">이용권이 만료되었습니다</h1>
        <p className="text-gray-500 mb-6 font-medium">진단 평가 시스템을 계속 사용하시려면<br/>1개월 이용권을 결제해 주세요.</p>
        
        {/* ✅ 버튼에 방금 만든 handlePayment 함수 연결 */}
        <button 
          onClick={handlePayment}
          className="px-8 py-4 bg-blue-600 text-white font-black rounded-xl shadow-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
        >
          💳 이용권 결제하기 (테스트 100원)
        </button>
      </div>
    );
  }

  return (
    <div>
      {/* 관리자가 아니고(프리패스가 아님), 만료일이 7일 이하일 때만 경고 표시 */}
      {!isAdmin && daysLeft !== null && daysLeft <= 7 && daysLeft > 0 && (
        <div className="bg-orange-100 text-orange-700 p-2 text-center text-xs font-bold border-b border-orange-200">
          ⚠️ 이용권 만료가 {daysLeft}일 남았습니다. 미리 결제하여 서비스 이용에 불편이 없게 해주세요.
        </div>
      )}
      {children}
    </div>
  );
};

export default SubscriptionWrapper;