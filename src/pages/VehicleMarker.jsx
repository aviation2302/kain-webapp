import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { auth, db } from '../firebase';
import { doc, setDoc, serverTimestamp, getDoc } from 'firebase/firestore'; 

import outerCar from '../assets/car_outer.png';
import innerCar from '../assets/car_inner.png';

// 🔥 데미지 아이콘 이미지 import
import imgA from '../assets/damages/a.jpg';
import imgU from '../assets/damages/u.jpg';
import imgC from '../assets/damages/c.jpg';
import imgT from '../assets/damages/t.jpg';
import imgP from '../assets/damages/p.jpg';
import imgX from '../assets/damages/x.jpg';
import imgW from '../assets/damages/w.jpg';

// 🎨 [스타일 통합 관리표]
const STYLE = {
  headerTitle: "text-xl font-black text-gray-800",        
  carNumberBadge: "text-sm font-black text-blue-600",     
  sectionTitleOuter: "text-lg font-black text-red-500",   
  sectionTitleMark: "text-lg font-black text-gray-800",   
  inputLabel: "text-sm font-bold text-gray-500 ml-1",     
  inputText: "text-lg font-black text-gray-900",          
  tabLabelOuter: "text-base font-black text-blue-600",    
  tabLabelInner: "text-base font-black text-red-600",     
  markerText: "text-[11px] font-black text-white",        
  saveButton: "text-xl font-black text-white"             
};

// 🔥 [항목 순서 고정] 항목이 섞이지 않도록 무조건 이 순서대로만 화면에 그리도록 강제합니다.
const DIAGNOSTIC_ORDER = [
  '사고유무',
  '외판손상',
  '실내/유리',
  '램프',
  '엔진/조향',
  '휠',
  '타이어',
  '도막',
  '누수/누유',
  '진단기'
];

// 폼 입력 필드 컴포넌트 
const InputField = ({ label, name, value, placeholder, type = "text", onChange, onKeyDown, readOnly = false }) => (
  <div className="flex flex-col gap-1 w-full">
    <label className={STYLE.inputLabel}>{label}</label>
    <input 
      type={type} 
      name={name} 
      value={value} 
      onChange={onChange} 
      placeholder={placeholder} 
      onKeyDown={onKeyDown}
      readOnly={readOnly}
      className={`w-full p-3 border border-gray-200 rounded-xl outline-none shadow-sm transition-all ${STYLE.inputText} 
        ${readOnly ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : 'bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500'}`}
    />
  </div>
);

// 🔥 [숫자 추출 및 콤마 포맷팅 함수] 
const extractAndFormatNumber = (val) => {
  if (!val) return "";
  const onlyNums = String(val).replace(/[^\d]/g, ''); 
  return onlyNums ? Number(onlyNums).toLocaleString() : ""; 
};

const VehicleMarker = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const job = location.state?.job || {};

  const getInspectorName = () => {
    const user = auth.currentUser;
    if (!user) return "담당 평가사";
    return user.displayName || user.email?.split('@')[0] || "담당 평가사";
  };

  const [vehicleInfo, setVehicleInfo] = useState({
    evalDate: job.evalDate || "",
    location: job.region || job.location || "",
    inspector: job.inspectorName || getInspectorName(), 
    brand: job.manufacturer || job.brand || "",
    model: job.vehicleModel || job.model || "",
    carNumber: job.vehicleNo || job.carNumber || "",
    cc: extractAndFormatNumber(job.displacement || job.cc || ""), 
    color: job.color || "", 
    mileage: extractAndFormatNumber(job.mileage || ""), 
    firstRegDate: job.firstRegistrationDate || job.firstRegDate || "", 
    options: job.keysAndOptions || job.options || "", 
    vin: job.vin || "", 
    specialNotes: job.memo || job.specialNotes || ""
  });

  const [diagnostics, setDiagnostics] = useState(job.diagnostics || {
    사고유무: "", 외판손상: "", "실내/유리": "", 램프: "", "엔진/조향": "",
    휠: "", 타이어: "", 도막: "", "누수/누유": "", 진단기: "", 종합의견: ""
  });

  const [marks, setMarks] = useState(job.marks || job.markingData || []);
  const [activeCode, setActiveCode] = useState('A');
  const [isSaving, setIsSaving] = useState(false);
  const [carRegions, setCarRegions] = useState({ outer: [], inner: [] });
  
  const infoContainerRef = useRef(null);
  const diagnosisContainerRef = useRef(null);
  const outerRef = useRef(null);
  const innerRef = useRef(null);

  useEffect(() => {
    const fetchRealName = async () => {
      const user = auth.currentUser;
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, "customers", user.uid));
          if (userDoc.exists() && userDoc.data().name) {
            setVehicleInfo(prev => ({ ...prev, inspector: userDoc.data().name }));
          }
        } catch (error) {
          console.error("평가사 이름 가져오기 실패:", error);
        }
      }
    };

    const fetchCarRegions = async () => {
      try {
        const docSnap = await getDoc(doc(db, "settings", "car_regions"));
        if (docSnap.exists()) {
          setCarRegions(docSnap.data());
        }
      } catch (error) {
        console.error("좌표 불러오기 실패:", error);
      }
    };

    fetchRealName();
    fetchCarRegions();
  }, []);

  const damageConfigs = {
    A: { name: '긁힘', color: 'bg-red-500', img: imgA },
    U: { name: '찌끄러짐', color: 'bg-orange-500', img: imgU },
    C: { name: '부식', color: 'bg-green-500', img: imgC },
    T: { name: '깨짐', color: 'bg-yellow-700', img: imgT },
    P: { name: '도장', color: 'bg-gray-800', img: imgP },
    X: { name: '교환', color: 'bg-blue-600', img: imgX },
    W: { name: '판금', color: 'bg-purple-600', img: imgW },
  };

  const handleInfoChange = (e) => {
    const { name, value } = e.target;
    if (name === 'cc' || name === 'mileage') {
      setVehicleInfo(prev => ({ ...prev, [name]: extractAndFormatNumber(value) }));
    } else {
      setVehicleInfo(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleDiagChange = (e) => {
    const { name, value } = e.target;
    setDiagnostics(prev => ({ ...prev, [name]: value }));
  };

  const handleEnterKeyDown = (e, containerRef) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const inputs = Array.from(containerRef.current.querySelectorAll('input:not([readonly]), textarea'));
      const index = inputs.indexOf(e.target);
      if (index > -1 && index < inputs.length - 1) {
        inputs[index + 1].focus();
      } else if (index === inputs.length - 1) {
        document.querySelector('#saveButton')?.focus();
      }
    }
  };

  const handleImageClick = (e, view) => {
    const ref = view === 'outer' ? outerRef : innerRef;
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    
    if (view === 'outer' && !['A', 'U', 'C', 'T', 'P', 'X', 'W'].includes(activeCode)) {
        alert("외관에는 A, U, C, T, P, X, W 코드만 마킹할 수 있습니다.");
        return;
    }
    if (view === 'inner' && !['X', 'W', 'P', 'T'].includes(activeCode)) {
        alert("주요 골격에는 X, W, P, T 코드만 마킹할 수 있습니다.");
        return;
    }

    let detectedPartName = null; 
    const userRegionMap = view === 'outer' ? carRegions.outer : carRegions.inner;
    
    if (userRegionMap && userRegionMap.length > 0) {
      for (let i = userRegionMap.length - 1; i >= 0; i--) {
        const region = userRegionMap[i];
        let isInside = false;

        if (region.shape === 'poly' || region.shape === 'free') {
          if (region.points && region.points.length > 0) {
            let inside = false;
            for (let p = 0, j = region.points.length - 1; p < region.points.length; j = p++) {
              let xi = region.points[p].x, yi = region.points[p].y;
              let xj = region.points[j].x, yj = region.points[j].y;
              let intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
              if (intersect) inside = !inside;
            }
            isInside = inside;
          }
        } 
        else if (region.shape === 'circle') {
          let cx = (region.xMin + region.xMax) / 2;
          let cy = (region.yMin + region.yMax) / 2;
          let rx = (region.xMax - region.xMin) / 2;
          let ry = (region.yMax - region.yMin) / 2;
          if (rx > 0 && ry > 0) isInside = (Math.pow(x - cx, 2) / Math.pow(rx, 2)) + (Math.pow(y - cy, 2) / Math.pow(ry, 2)) <= 1;
        } 
        else {
          isInside = (x >= region.xMin && x <= region.xMax && y >= region.yMin && y <= region.yMax);
        }

        if (isInside) {
          detectedPartName = region.name;
          break; 
        }
      }
    }

    if (detectedPartName) {
      const isSideGlass = (detectedPartName.includes('유리') || detectedPartName.includes('창')) 
                               && !detectedPartName.includes('앞유리') 
                               && !detectedPartName.includes('뒷유리');
      
      // 🔥 [핵심 수정] 휠하우스는 '휠' 항목이 아닌 '사고유무'로 분류되도록 강제합니다.
      const isWheelHouse = detectedPartName.includes('휠하우스');
      const isWheel = detectedPartName.includes('휠') && !isWheelHouse;

      if (isSideGlass) {
        setMarks([...marks, { id: Date.now(), x, y, type: activeCode, view, partText: null }]);
      } else {
        const koreanDamageName = damageConfigs[activeCode]?.name || activeCode;
        const newTextPart = `${detectedPartName}(${koreanDamageName})`;
        
        setMarks([...marks, { id: Date.now(), x, y, type: activeCode, view, partText: newTextPart }]);

        if (isWheel) {
          setDiagnostics(prev => ({
            ...prev,
            휠: prev.휠 ? `${prev.휠}, ${newTextPart}` : newTextPart
          }));
        } else if (view === 'outer') {
          setDiagnostics(prev => ({
            ...prev,
            외판손상: prev.외판손상 ? `${prev.외판손상}, ${newTextPart}` : newTextPart
          }));
        } else {
          // 휠하우스를 포함한 골격 부위는 이쪽(사고유무)으로 분류됩니다.
          setDiagnostics(prev => ({
            ...prev,
            사고유무: prev.사고유무 ? `${prev.사고유무}, ${newTextPart}` : newTextPart
          }));
        }
      }
    } else {
      setMarks([...marks, { id: Date.now(), x, y, type: activeCode, view, partText: null }]);
    }
  };

  const removeMark = (id) => {
    const markToRemove = marks.find(m => m.id === id);
    if (!markToRemove) return;

    setMarks(marks.filter(m => m.id !== id));

    if (markToRemove.partText) {
      setDiagnostics(prev => {
        const removeText = (originalStr) => {
          if (!originalStr) return "";
          const parts = originalStr.split(',').map(s => s.trim()).filter(Boolean);
          const index = parts.indexOf(markToRemove.partText);
          if (index > -1) parts.splice(index, 1);
          return parts.join(', ');
        };

        const isWheelHouse = markToRemove.partText.includes('휠하우스');
        const isWheel = markToRemove.partText.includes('휠') && !isWheelHouse;

        if (isWheel) return { ...prev, 휠: removeText(prev.휠) };
        else if (markToRemove.view === 'outer') return { ...prev, 외판손상: removeText(prev.외판손상) };
        else return { ...prev, 사고유무: removeText(prev.사고유무) };
      });
    }
  };

  const handleSave = async () => {
    if (!job.id) {
      alert("차량 정보가 없습니다. 다시 시도해 주세요.");
      return;
    }

    setIsSaving(true);
    try {
      const jobRef = doc(db, "reservations", job.id);
      await setDoc(jobRef, {
        vehicleInfo,   
        diagnostics,   
        marks,         
        status: "진단완료", 
        completedAt: serverTimestamp()
      }, { merge: true });

      alert("진단 리포트 저장 완료!");
      navigate('/inspector/completed');
    } catch (err) {
      alert(`저장 실패: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-32">
      <div className="bg-white p-4 shadow-sm sticky top-0 z-30 flex justify-between items-center border-b">
        <div className="flex items-center gap-2">
           <button onClick={() => navigate(-1)} className="text-gray-400 p-1">⬅️</button>
           <h1 className={STYLE.headerTitle}>차량 진단평가 입력</h1>
        </div>
        <span className={`${STYLE.carNumberBadge} bg-blue-50 px-3 py-1 rounded-full border border-blue-200`}>
          {vehicleInfo.carNumber || "차량번호"}
        </span>
      </div>

      <div className="p-4 space-y-6 max-w-2xl mx-auto">
        <section ref={infoContainerRef} className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 flex flex-col gap-4">
          <h2 className={`${STYLE.sectionTitleOuter} mb-2`}>[차량기본정보]</h2>
          <InputField label="평가일" name="evalDate" value={vehicleInfo.evalDate} type="date" onChange={handleInfoChange} onKeyDown={(e)=>handleEnterKeyDown(e, infoContainerRef)} />
          <InputField label="지역" name="location" value={vehicleInfo.location} onChange={handleInfoChange} onKeyDown={(e)=>handleEnterKeyDown(e, infoContainerRef)} />
          <InputField label="평가사" name="inspector" value={vehicleInfo.inspector} onChange={handleInfoChange} onKeyDown={(e)=>handleEnterKeyDown(e, infoContainerRef)} />
          <InputField label="제조사" name="brand" value={vehicleInfo.brand} onChange={handleInfoChange} onKeyDown={(e)=>handleEnterKeyDown(e, infoContainerRef)} />
          <InputField label="차종" name="model" value={vehicleInfo.model} onChange={handleInfoChange} onKeyDown={(e)=>handleEnterKeyDown(e, infoContainerRef)} />
          <InputField label="차량번호" name="carNumber" value={vehicleInfo.carNumber} onChange={handleInfoChange} onKeyDown={(e)=>handleEnterKeyDown(e, infoContainerRef)} />
          <InputField label="배기량(cc)" name="cc" value={vehicleInfo.cc} onChange={handleInfoChange} onKeyDown={(e)=>handleEnterKeyDown(e, infoContainerRef)} />
          <InputField label="색상" name="color" value={vehicleInfo.color} onChange={handleInfoChange} onKeyDown={(e)=>handleEnterKeyDown(e, infoContainerRef)} />
          <InputField label="계기판(km)" name="mileage" value={vehicleInfo.mileage} onChange={handleInfoChange} onKeyDown={(e)=>handleEnterKeyDown(e, infoContainerRef)} />
          <InputField label="최초등록일" name="firstRegDate" value={vehicleInfo.firstRegDate} type="date" onChange={handleInfoChange} onKeyDown={(e)=>handleEnterKeyDown(e, infoContainerRef)} />
          <InputField label="차키/옵션" name="options" value={vehicleInfo.options} onChange={handleInfoChange} onKeyDown={(e)=>handleEnterKeyDown(e, infoContainerRef)} />
          <InputField label="차대번호" name="vin" value={vehicleInfo.vin} onChange={handleInfoChange} onKeyDown={(e)=>handleEnterKeyDown(e, infoContainerRef)} />
          
          <div className="flex flex-col gap-1 w-full pt-1">
            <label className={STYLE.inputLabel}>특이사항</label>
            <textarea 
              name="specialNotes" value={vehicleInfo.specialNotes} onChange={handleInfoChange} rows="3" onKeyDown={(e)=>handleEnterKeyDown(e, infoContainerRef)}
              placeholder="특이사항을 입력하세요"
              className={`w-full p-3 border border-gray-200 rounded-xl outline-none shadow-sm transition-all ${STYLE.inputText} focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none`}
            />
          </div>
        </section>

        <section className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
          <h2 className={`${STYLE.sectionTitleMark} mb-6`}>[사고 부위 마킹]</h2>
          <div className="space-y-10">
            <div>
              <div className="flex flex-col gap-2 mb-3">
                <span className={STYLE.tabLabelOuter}>외관</span>
                <div className="flex flex-wrap gap-2">
                  {['A', 'U', 'C', 'T', 'P', 'X', 'W'].map(code => (
                    <button key={code} onClick={() => setActiveCode(code)}
                      className={`w-10 h-10 rounded-lg flex items-center justify-center overflow-hidden transition-all shadow-sm shrink-0
                      ${activeCode === code ? `ring-4 ring-blue-400 scale-110` : 'opacity-60 hover:opacity-100 hover:scale-105'}`}>
                      <img src={damageConfigs[code].img} alt={damageConfigs[code].name} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
              <div className="relative w-full bg-gray-50 rounded-2xl border border-dashed border-gray-200 overflow-hidden leading-none text-[0] cursor-crosshair mt-2" 
                onClick={(e)=>handleImageClick(e,'outer')} ref={outerRef}>
                <img src={outerCar} className="w-full h-auto block opacity-60 pointer-events-none" alt="outer" draggable={false} />
                {marks.filter(m=>m.view==='outer').map(m=>(
                  <div key={m.id} onClick={(e) => { e.stopPropagation(); removeMark(m.id); }}
                    className={`absolute w-6 h-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white flex items-center justify-center shadow-md cursor-pointer ${damageConfigs[m.type]?.color} ${STYLE.markerText}`} 
                    style={{left:`${m.x}%`, top:`${m.y}%` }}>{m.type}</div>
                ))}
              </div>
            </div>
            <div>
              <div className="flex flex-col gap-2 mb-3">
                <span className={STYLE.tabLabelInner}>주요골격</span>
                <div className="flex flex-wrap gap-2">
                  {['X', 'W', 'P', 'T'].map(code => (
                    <button key={code} onClick={() => setActiveCode(code)}
                      className={`w-10 h-10 rounded-lg flex items-center justify-center overflow-hidden transition-all shadow-sm shrink-0
                      ${activeCode === code ? `ring-4 ring-red-400 scale-110` : 'opacity-60 hover:opacity-100 hover:scale-105'}`}>
                      <img src={damageConfigs[code].img} alt={damageConfigs[code].name} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
              <div className="relative w-full bg-gray-50 rounded-2xl border border-dashed border-gray-200 overflow-hidden leading-none text-[0] cursor-crosshair mt-2" 
                onClick={(e)=>handleImageClick(e,'inner')} ref={innerRef}>
                <img src={innerCar} className="w-full h-auto block opacity-60 pointer-events-none" alt="inner" draggable={false} />
                {marks.filter(m=>m.view==='inner').map(m=>(
                  <div key={m.id} onClick={(e) => { e.stopPropagation(); removeMark(m.id); }}
                    className={`absolute w-6 h-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white flex items-center justify-center shadow-md cursor-pointer ${damageConfigs[m.type]?.color} ${STYLE.markerText}`} 
                    style={{left:`${m.x}%`, top:`${m.y}%` }}>{m.type}</div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section ref={diagnosisContainerRef} className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 flex flex-col gap-4">
          <h2 className={`${STYLE.sectionTitleMark} mb-2`}>[세부 진단 결과]</h2>
          {DIAGNOSTIC_ORDER.map(key => {
            const isMultiLine = key === "사고유무" || key === "외판손상" || key === "휠";
            return (
              <div key={key} className="flex flex-col gap-1 w-full">
                <label className={STYLE.inputLabel}>{key}</label>
                {isMultiLine ? (
                  <textarea 
                    name={key} value={diagnostics[key] || ""} onChange={handleDiagChange} rows="3" onKeyDown={(e) => handleEnterKeyDown(e, diagnosisContainerRef)}
                    className={`w-full p-3 border border-gray-200 rounded-xl outline-none shadow-sm transition-all ${STYLE.inputText} focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none`}
                  />
                ) : (
                  <input 
                    type="text" name={key} value={diagnostics[key] || ""} onChange={handleDiagChange} onKeyDown={(e) => handleEnterKeyDown(e, diagnosisContainerRef)}
                    className={`w-full p-3 border border-gray-200 rounded-xl outline-none shadow-sm transition-all ${STYLE.inputText} focus:ring-2 focus:ring-blue-500 focus:border-blue-500`}
                  />
                )}
              </div>
            );
          })}
          <div className="flex flex-col gap-1 w-full pt-2">
            <label className={STYLE.inputLabel}>종합의견</label>
            <textarea 
              name="종합의견" value={diagnostics.종합의견 || ""} onChange={handleDiagChange} rows="3" onKeyDown={(e)=>handleEnterKeyDown(e, diagnosisContainerRef)}
              className={`w-full p-3 border border-gray-200 rounded-xl outline-none shadow-sm transition-all ${STYLE.inputText} focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none`}
            />
          </div>
        </section>
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/90 backdrop-blur-md border-t z-40 max-w-2xl mx-auto">
        <button id="saveButton" onClick={handleSave} disabled={isSaving}
          className={`w-full py-4 bg-gray-900 rounded-2xl shadow-xl active:scale-95 transition-all ${STYLE.saveButton}`}>
          {isSaving ? "저장 중..." : "진단 완료 및 리포트 전송"}
        </button>
      </div>
    </div>
  );
};

export default VehicleMarker;