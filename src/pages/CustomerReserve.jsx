import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

const CustomerReserve = () => {
  const navigate = useNavigate();
  const formRef = useRef(null); // 엔터키 제어를 위한 폼 참조

  const [evalDate, setEvalDate] = useState('');           
  const [region, setRegion] = useState('');               
  const [companyName, setCompanyName] = useState('');     
  const [phone, setPhone] = useState('');                 
  const [manufacturer, setManufacturer] = useState('');   
  const [vehicleModel, setVehicleModel] = useState('');   
  const [vehicleNo, setVehicleNo] = useState('');         
  const [initialRegDate, setInitialRegDate] = useState('');
  const [memo, setMemo] = useState('');                   
  
  const [isLoading, setIsLoading] = useState(false);
  const [showPopup, setShowPopup] = useState(false); 

  // 🔥 [추가된 로직] 전화번호 형식 자동 변환 함수
  const formatPhoneNumber = (value) => {
    if (!value) return value;
    const phoneNumber = value.replace(/[^\d]/g, '');
    const len = phoneNumber.length;

    if (len < 4) return phoneNumber;
    if (len < 8) return `${phoneNumber.slice(0, 3)}-${phoneNumber.slice(3)}`;
    if (len < 11) return `${phoneNumber.slice(0, 3)}-${phoneNumber.slice(3, 6)}-${phoneNumber.slice(6)}`;
    return `${phoneNumber.slice(0, 3)}-${phoneNumber.slice(3, 7)}-${phoneNumber.slice(7, 11)}`;
  };

  // 🔥 [수정된 로직] 전화번호 입력 시 포맷팅 적용
  const handlePhoneChange = (e) => {
    const formattedValue = formatPhoneNumber(e.target.value);
    setPhone(formattedValue);
  };

  // 🔥 엔터키 입력 시 다음 필드로 이동하는 함수 (기존 로직 보존)
  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      if (e.target.tagName === 'TEXTAREA' && e.shiftKey) {
        return; 
      }
      e.preventDefault(); 

      const inputs = Array.from(formRef.current.querySelectorAll('input:not([readonly]), textarea'));
      const index = inputs.indexOf(e.target);

      if (index > -1 && index < inputs.length - 1) {
        inputs[index + 1].focus();
      } else if (index === inputs.length - 1) {
        document.querySelector('#submitButton')?.focus();
      }
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    
    if (!evalDate || !region || !companyName || !phone || !manufacturer || !vehicleModel || !vehicleNo || !initialRegDate) {
      alert("메모를 제외한 모든 필수 항목을 입력해주세요.");
      return;
    }

    setIsLoading(true);

    try {
      const user = auth.currentUser;
      if (!user) throw new Error("로그인 정보가 없습니다.");

      await addDoc(collection(db, "reservations"), {
        customerId: user.uid,
        customerName: user.displayName || '고객',
        evalDate,        
        region,          
        companyName,     
        phone,           
        manufacturer,    
        vehicleModel,    
        vehicleNo,       
        initialRegDate,  
        memo,            
        status: '접수', // 'pending' 대신 한글 상태값으로 일관성 유지
        createdAt: serverTimestamp()
      });

      setShowPopup(true);
      setTimeout(() => {
        navigate('/manage'); 
      }, 1500);

    } catch (error) {
      console.error("예약 접수 에러:", error);
      alert("예약 접수 중 문제가 발생했습니다. 다시 시도해주세요.");
    } finally {
      setIsLoading(false);
    }
  };

  const inputStyle = "w-full p-3.5 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-all focus:bg-white text-gray-800 font-bold";
  const labelStyle = "text-[11px] font-extrabold text-gray-500 ml-1 mb-1 block";

  return (
    <div className="p-5 pb-24 relative min-h-[calc(100vh-80px)] bg-gray-50/50">
      
      {showPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm transition-opacity">
          <div className="bg-white px-8 py-10 rounded-3xl shadow-2xl flex flex-col items-center transform scale-100 animate-bounce">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-4 shadow-inner">
              <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-xl font-black text-gray-800 mb-2">예약이 접수되었습니다!</h3>
            <p className="text-sm text-gray-500 font-bold">진단관리 화면으로 이동합니다...</p>
          </div>
        </div>
      )}

      <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 relative">
        <div className="absolute top-0 left-0 w-full h-1.5 bg-blue-600 rounded-t-3xl"></div>
        
        <div className="mb-6 mt-2">
          <h2 className="text-2xl font-black text-gray-900 tracking-tight">진단평가 예약</h2>
          <p className="text-xs font-bold text-gray-400 mt-1">차량 및 예약 정보를 정확하게 입력해 주세요.</p>
        </div>

        <form ref={formRef} onSubmit={handleSubmit} onKeyDown={handleKeyDown} className="space-y-4">
          
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelStyle}>평가일 <span className="text-blue-500">*</span></label>
              <input type="date" value={evalDate} onChange={(e) => setEvalDate(e.target.value)} className={inputStyle} />
            </div>
            <div>
              <label className={labelStyle}>지역 <span className="text-blue-500">*</span></label>
              <input type="text" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="예) 서울 강남구" className={inputStyle} />
            </div>
          </div>

          <div>
            <label className={labelStyle}>회사명(개인) <span className="text-blue-500">*</span></label>
            <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="회사명 또는 개인 이름" className={inputStyle} />
          </div>

          <div>
            <label className={labelStyle}>전화번호 <span className="text-blue-500">*</span></label>
            {/* 🔥 onChange에 포맷팅 함수 연결, maxLength 추가 */}
            <input 
              type="tel" 
              value={phone} 
              onChange={handlePhoneChange} 
              placeholder="010-0000-0000" 
              maxLength="13"
              className={inputStyle} 
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelStyle}>제조사 <span className="text-blue-500">*</span></label>
              <input type="text" value={manufacturer} onChange={(e) => setManufacturer(e.target.value)} placeholder="예) 현대, 기아" className={inputStyle} />
            </div>
            <div>
              <label className={labelStyle}>차종 <span className="text-blue-500">*</span></label>
              <input type="text" value={vehicleModel} onChange={(e) => setVehicleModel(e.target.value)} placeholder="예) 쏘나타" className={inputStyle} />
            </div>
          </div>

          <div>
            <label className={labelStyle}>차량번호 <span className="text-blue-500">*</span></label>
            <input type="text" value={vehicleNo} onChange={(e) => setVehicleNo(e.target.value)} placeholder="예) 12가 3456" className={inputStyle} />
          </div>

          <div>
            <label className={labelStyle}>최초등록일 <span className="text-blue-500">*</span></label>
            <input type="date" value={initialRegDate} onChange={(e) => setInitialRegDate(e.target.value)} className={inputStyle} />
          </div>

          <div>
            <label className={labelStyle}>메모</label>
            <textarea 
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="특이사항이나 전달하실 메모를 적어주세요."
              rows="3"
              className={`${inputStyle} resize-none`}
            ></textarea>
          </div>

          <p className="text-[#ef4444] text-sm font-bold text-center pt-3 pb-1">
            제출 전 입력한 정보가 정확한지 확인해 주세요.
          </p>

          <button 
            type="submit" 
            id="submitButton"
            disabled={isLoading}
            className="w-full py-4 mt-1 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl shadow-lg active:scale-[0.98] transition-all disabled:bg-blue-300"
          >
            {isLoading ? "접수 중..." : "예약 신청하기"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default CustomerReserve;