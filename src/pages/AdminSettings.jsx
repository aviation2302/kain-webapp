import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';

const AdminSettings = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // 💳 결제 시스템 상태
  const [requirePayment, setRequirePayment] = useState(false);

  // ⏰ 운영 시간 상태
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');

  // 🌴 휴무일 상태
  const [holidays, setHolidays] = useState([]);
  const [newHoliday, setNewHoliday] = useState('');

  // 1. 기존 설정값 불러오기
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const docRef = doc(db, "settings", "system");
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.requirePayment !== undefined) setRequirePayment(data.requirePayment);
          if (data.operatingHours) {
            setStartTime(data.operatingHours.start || '09:00');
            setEndTime(data.operatingHours.end || '18:00');
          }
          if (data.holidays) setHolidays(data.holidays);
        } else {
          await setDoc(docRef, { requirePayment: false });
        }
      } catch (error) {
        console.error("설정 불러오기 실패:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchSettings();
  }, []);

  // 2. 결제 시스템 스위치 핸들러 (즉시 저장)
  const togglePaymentSystem = async () => {
    const newValue = !requirePayment;
    try {
      await updateDoc(doc(db, "settings", "system"), { requirePayment: newValue });
      setRequirePayment(newValue);
      alert(`결제 시스템이 ${newValue ? '활성화(ON)' : '비활성화(OFF)'} 되었습니다.`);
    } catch (error) {
      console.error("설정 변경 실패:", error);
      alert("설정 변경에 실패했습니다.");
    }
  };

  // 3. 휴무일 추가 핸들러
  const handleAddHoliday = () => {
    if (!newHoliday) {
      alert("날짜를 선택해주세요.");
      return;
    }
    if (holidays.includes(newHoliday)) {
      alert("이미 등록된 휴무일입니다.");
      return;
    }
    const updatedHolidays = [...holidays, newHoliday].sort();
    setHolidays(updatedHolidays);
    setNewHoliday('');
  };

  // 4. 휴무일 삭제 핸들러
  const handleRemoveHoliday = (dateToRemove) => {
    setHolidays(holidays.filter(date => date !== dateToRemove));
  };

  // 5. 시간 및 휴무일 일괄 저장 핸들러
  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      const docRef = doc(db, "settings", "system");
      await setDoc(docRef, {
        operatingHours: {
          start: startTime,
          end: endTime
        },
        holidays: holidays,
        updatedAt: new Date()
      }, { merge: true });

      alert("운영 설정이 성공적으로 저장되었습니다!");
    } catch (error) {
      console.error("설정 저장 실패:", error);
      alert("저장 중 오류가 발생했습니다.");
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-gray-500 font-bold">설정 정보를 불러오는 중...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6 flex justify-center">
      {/* 바깥쪽 컨테이너 크기에 상관없이 안쪽이 100% 꽉 차게 반응하도록 w-full 설정 */}
      <div className="w-full max-w-4xl flex flex-col gap-5">
        
        {/* 🔥 헤더: 세로로 차곡차곡 쌓이게 변경 */}
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-200 flex flex-col gap-4">
          <div className="border-b border-gray-100 pb-4 text-center sm:text-left">
            <h1 className="text-xl md:text-2xl font-black text-gray-900 tracking-tight">⚙️ 시스템 전역 설정</h1>
            <p className="text-xs font-bold text-gray-500 mt-1 break-keep">예약, 결제, 휴무일 등 플랫폼의 핵심 규칙을 제어합니다.</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 w-full">
            <button onClick={() => navigate('/admin/notices')} className="flex-1 bg-rose-50 text-rose-600 border border-rose-200 px-4 py-3 rounded-xl text-sm font-black hover:bg-rose-100 transition-all">
              📢 공지사항 관리
            </button>
            <button onClick={() => navigate('/admin')} className="flex-1 bg-gray-800 text-white px-4 py-3 rounded-xl text-sm font-bold shadow-md hover:bg-gray-900 transition-all">
              📊 대시보드로 돌아가기
            </button>
          </div>
        </div>

        {/* 🔥 세팅 카드 영역: 강제로 무조건 1줄로만 쌓이게 (flex-col) 적용 */}
        <div className="flex flex-col gap-5">
          
          {/* 💳 1. 결제 시스템 설정 카드 */}
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-200 flex items-center justify-between gap-4">
            <div className="flex-1 break-keep">
              <h2 className="text-base font-black text-gray-800 mb-1 flex items-center gap-1.5">
                <span>💳</span> 1개월 구독 제한
              </h2>
              <p className="text-[11px] sm:text-xs font-bold text-gray-500 leading-snug">
                {requirePayment 
                  ? '🟢 현재 켜져 있습니다. 만료 평가사 차단.' 
                  : '⚪ 현재 꺼져 있습니다. 누구나 무료 사용 가능.'}
              </p>
            </div>
            <button 
              onClick={togglePaymentSystem}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${requirePayment ? 'bg-blue-600' : 'bg-gray-300'}`}
            >
              <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${requirePayment ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>

          {/* ⏰ 2. 예약 운영 시간 설정 카드 */}
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-200 flex flex-col gap-4">
            <div className="border-b border-gray-100 pb-3">
              <h2 className="text-base font-black text-gray-800 mb-1 flex items-center gap-1.5">
                <span>⏰</span> 예약 가능 시간 설정
              </h2>
              <p className="text-[11px] sm:text-xs font-bold text-gray-500">고객이 예약을 신청할 수 있는 하루 영업시간</p>
            </div>
            
            {/* 인풋을 옆으로 나열하지 않고 위아래로 안전하게 배치 */}
            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 flex flex-col gap-4">
              <div className="w-full">
                <label className="block text-[11px] font-bold text-gray-500 mb-1.5 pl-1">오픈 시간 (시작)</label>
                <input 
                  type="time" 
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl p-3 text-sm font-black outline-none focus:border-blue-500 bg-white"
                />
              </div>
              <div className="w-full">
                <label className="block text-[11px] font-bold text-gray-500 mb-1.5 pl-1">마감 시간 (종료)</label>
                <input 
                  type="time" 
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl p-3 text-sm font-black outline-none focus:border-blue-500 bg-white"
                />
              </div>
            </div>
          </div>

          {/* 🌴 3. 휴무일 설정 카드 */}
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-200 flex flex-col gap-4">
            <div className="border-b border-gray-100 pb-3">
              <h2 className="text-base font-black text-red-600 mb-1 flex items-center gap-1.5">
                <span>🌴</span> 휴무일 (예약 불가일) 설정
              </h2>
              <p className="text-[11px] sm:text-xs font-bold text-gray-500 break-keep">공휴일이나 시스템 점검일 등 예약을 막아둘 날짜를 추가하세요.</p>
            </div>

            <div className="flex gap-2">
              <input 
                type="date" 
                value={newHoliday}
                onChange={(e) => setNewHoliday(e.target.value)}
                className="flex-1 border border-gray-200 rounded-xl p-3 text-sm font-black outline-none focus:border-red-500 bg-gray-50 text-gray-700"
              />
              <button 
                onClick={handleAddHoliday}
                className="bg-gray-800 text-white px-5 py-3 rounded-xl text-sm font-black hover:bg-gray-900 transition-colors shadow-sm shrink-0"
              >
                추가
              </button>
            </div>

            <div className="bg-gray-50 rounded-xl border border-gray-100 min-h-[160px] max-h-[240px] overflow-y-auto p-3">
              {holidays.length === 0 ? (
                <div className="h-full min-h-[120px] flex items-center justify-center text-xs font-bold text-gray-400">
                  등록된 휴무일이 없습니다.
                </div>
              ) : (
                <ul className="space-y-2">
                  {holidays.map((date) => (
                    <li key={date} className="flex justify-between items-center bg-white p-3 rounded-xl border border-gray-200 shadow-sm">
                      <span className="text-sm font-black text-gray-800 pl-1">📅 {date}</span>
                      <button 
                        onClick={() => handleRemoveHoliday(date)}
                        className="text-xs font-black text-red-500 hover:text-white bg-red-50 hover:bg-red-500 px-3 py-1.5 rounded-lg transition-colors"
                      >
                        삭제
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* 일괄 저장 버튼 */}
        <div className="mt-4 flex">
          <button 
            onClick={handleSaveSettings}
            disabled={isSaving}
            className="w-full bg-blue-600 text-white py-4.5 rounded-xl text-sm sm:text-base font-black shadow-lg hover:bg-blue-700 active:scale-95 transition-all disabled:bg-blue-300"
          >
            {isSaving ? '저장 중...' : '💾 시간 및 휴무일 설정 저장'}
          </button>
        </div>

      </div>
    </div>
  );
};

export default AdminSettings;