import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { db, auth } from '../firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import html2canvas from 'html2canvas';

import outerCar from '../assets/car_outer.png';
import innerCar from '../assets/car_inner.png';
import certifyLogo from '../assets/certify.png';

/**
 * 🔥 [리포트 설정 타워]
 */
const REPORT_FONT_SCALE = 1.1; 

const DIAGNOSTIC_ORDER = [
  '사고유무', '외판손상', '실내/유리', '램프', '엔진/조향', 
  '휠', '타이어', '도막', '누수/누유', '진단기'
];

const getMarkerImage = (text, scale = REPORT_FONT_SCALE) => {
  const canvas = document.createElement('canvas');
  canvas.width = 44; canvas.height = 44;
  const ctx = canvas.getContext('2d');
  ctx.beginPath(); ctx.arc(22, 22, 19, 0, 2 * Math.PI);
  ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#000000'; ctx.stroke();
  ctx.fillStyle = '#000000';
  const markerFontSize = Math.round(22 * scale);
  ctx.font = `900 ${markerFontSize}px Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 22, 24);
  return canvas.toDataURL('image/png');
};

const formatNumberWithCommas = (val) => {
  if (val === null || val === undefined || val === '') return null;
  const onlyNums = String(val).replace(/[^\d]/g, '');
  return onlyNums ? Number(onlyNums).toLocaleString() : String(val);
};

const CustomerReportDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [report, setReport] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);
  const [currentUserRole, setCurrentUserRole] = useState('');
  
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [baseScale, setBaseScale] = useState(0.4);
  const [zoomScale, setZoomScale] = useState(null);

  const containerRef = useRef(null);
  const snapshotRef = useRef(null);

  useEffect(() => {
    const fetchReport = async () => {
      try {
        const docRef = doc(db, "reservations", id);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          const safeData = {
            ...data,
            vehicleInfo: data.vehicleInfo || {},
            diagnostics: data.diagnostics || {},
            marks: data.marks || data.markingData || []
          };
          setReport(safeData);
          setEditData(JSON.parse(JSON.stringify(safeData)));
        } else {
          alert("존재하지 않는 리포트입니다.");
          navigate(-1);
          return;
        }
        const user = auth.currentUser;
        if (user) {
          const userSnap = await getDoc(doc(db, "customers", user.uid));
          if (userSnap.exists()) setCurrentUserRole(userSnap.data().role);
        }
      } catch (error) { console.error("로드 실패:", error); } finally { setIsLoading(false); }
    };
    fetchReport();
  }, [id, navigate]);

  useEffect(() => {
    const updateScale = () => {
      if (containerRef.current) {
        setBaseScale((containerRef.current.clientWidth - 32) / 794);
      }
    };
    if (report && editData) setTimeout(updateScale, 50);
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [report, editData]);

  const handleSaveReport = async () => {
    if (!window.confirm("수정된 내용을 저장하시겠습니까?")) return;
    setIsSaving(true);
    try {
      await updateDoc(doc(db, "reservations", id), editData);
      setReport(JSON.parse(JSON.stringify(editData)));
      setIsEditing(false);
      alert("수정 완료되었습니다.");
    } catch  { alert("저장 실패"); } finally { setIsSaving(false); }
  };

  const handleDownloadJPG = async () => {
    if (!snapshotRef.current) return;
    setIsDownloading(true);
    try {
      await new Promise(r => setTimeout(r, 400));
      const canvas = await html2canvas(snapshotRef.current, { 
        scale: 3, 
        useCORS: true, 
        backgroundColor: "#ffffff",
        width: 794,
        height: 1123
      });
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/jpeg', 0.95);
      link.download = `진단리포트_${report?.vehicleInfo?.carNumber}.jpg`;
      link.click();
    } catch  { alert("저장 오류"); } finally { setIsDownloading(false); }
  };

  if (isLoading || !report || !editData) return <div className="h-screen flex items-center justify-center font-bold text-gray-400 bg-gray-950">리포트 로딩 중...</div>;

  const currentScale = zoomScale || baseScale;

  // 🔥 align 인자를 추가하여 중앙/왼쪽 정렬을 선택할 수 있게 개선
  const EditField = ({ section, field, align = "text-left" }) => (
    <input 
      className={`w-full h-full bg-blue-50 border-none ${align} ${align === 'text-left' ? 'px-2' : ''} font-black text-blue-700 outline-none p-1 rounded`}
      value={editData[section]?.[field] || ''}
      onChange={(e) => {
        const newData = { ...editData };
        if (!newData[section]) newData[section] = {};
        newData[section][field] = e.target.value;
        setEditData(newData);
      }}
    />
  );

  const a4Content = (
    <div className="w-[210mm] h-[297mm] bg-[#ffffff] px-[12mm] pt-[6mm] pb-[10mm] flex flex-col font-sans text-[#000000] relative overflow-hidden box-border select-none"
      style={{ fontSize: `${Math.round(11 * REPORT_FONT_SCALE)}px` }}
    >
      <style>{`
        @media print {
          @page { size: A4; margin: 0; }
          body { margin: 0; }
        }
      `}</style>

      <div className="absolute top-0 left-0 w-full h-[5px] bg-[#1a2b4b]"></div>
      <div className="absolute top-[6mm] left-[12mm]"><img src={certifyLogo} style={{ width: '65px' }} alt="logo" /></div>

      <div className="border-b-[2px] border-[#000000] pb-2 mb-3 text-center mt-0 flex flex-col items-center justify-center shrink-0">
        <h1 className="font-black" style={{ fontSize: `${Math.round(28 * REPORT_FONT_SCALE)}px`, fontFamily: "'Malgun Gothic', 'Dotum', sans-serif" }}>자동차 진단 결과보고서</h1>
        <p className="text-[#6b7280] font-bold mt-0.5 uppercase text-[10px]">Vehicle Inspection Report</p>
      </div>

      <div className="flex justify-between items-end font-bold mb-2 px-1 shrink-0" style={{ fontSize: `${Math.round(12 * REPORT_FONT_SCALE)}px` }}>
        <div>평가일: {isEditing ? <EditField section="vehicleInfo" field="evalDate" /> : (report.vehicleInfo?.evalDate || '-')} | 지역: {isEditing ? <EditField section="vehicleInfo" field="location" /> : (report.vehicleInfo?.location || '-')}</div>
        <div>평가사: <span className="font-black text-[#1a2b4b]">{isEditing ? <EditField section="vehicleInfo" field="inspector" /> : (report.vehicleInfo?.inspector || '-')}</span></div>
      </div>

      <div className="flex flex-col gap-3.5 flex-1 min-h-0">
        <section className="shrink-0">
          <div className="flex items-center mb-1"><h2 className="font-black text-[#000000]" style={{ fontSize: `${Math.round(14 * REPORT_FONT_SCALE)}px` }}>1.차량기본정보</h2></div>
          <table className="w-full border-collapse text-center border border-[#000000]" style={{ fontSize: `${Math.round(11 * REPORT_FONT_SCALE)}px` }}>
            <tbody>
              <tr>
                <th className="w-[13%] bg-[#f3f4f6] py-1.5 border border-[#000000] font-black">제조사</th>
                <td className="w-[20%] py-1.5 border border-[#000000] font-bold">{isEditing ? <EditField section="vehicleInfo" field="brand" /> : report.vehicleInfo?.brand}</td>
                <th className="w-[13%] bg-[#f3f4f6] py-1.5 border border-[#000000] font-black">차종</th>
                <td className="w-[20%] py-1.5 border border-[#000000] font-bold">{isEditing ? <EditField section="vehicleInfo" field="model" /> : report.vehicleInfo?.model}</td>
                <th className="w-[13%] bg-[#f3f4f6] py-1.5 border border-[#000000] font-black">차량번호</th>
                <td className="w-[21%] py-1.5 border border-[#000000] font-black text-[#2563eb]">{isEditing ? <EditField section="vehicleInfo" field="carNumber" /> : report.vehicleInfo?.carNumber}</td>
              </tr>
              <tr>
                <th className="bg-[#f3f4f6] py-1.5 border border-[#000000] font-black">배기량</th>
                <td className="py-1.5 border border-[#000000] font-bold">{isEditing ? <EditField section="vehicleInfo" field="cc" /> : `${formatNumberWithCommas(report.vehicleInfo?.cc)} cc`}</td>
                <th className="bg-[#f3f4f6] py-1.5 border border-[#000000] font-black">색상</th>
                <td className="py-1.5 border border-[#000000] font-bold">{isEditing ? <EditField section="vehicleInfo" field="color" /> : report.vehicleInfo?.color}</td>
                <th className="bg-[#f3f4f6] py-1.5 border border-[#000000] font-black">주행거리</th>
                <td className="py-1.5 border border-[#000000] font-bold">{isEditing ? <EditField section="vehicleInfo" field="mileage" /> : `${formatNumberWithCommas(report.vehicleInfo?.mileage)} km`}</td>
              </tr>
              <tr>
                <th className="bg-[#f3f4f6] py-1.5 border border-[#000000] font-black">최초등록일</th>
                <td className="py-1.5 border border-[#000000] font-bold">{isEditing ? <EditField section="vehicleInfo" field="firstRegDate" /> : report.vehicleInfo?.firstRegDate}</td>
                <th className="bg-[#f3f4f6] py-1.5 border border-[#000000] font-black">차키</th>
                <td className="py-1.5 border border-[#000000] font-bold">{report.vehicleInfo?.options?.split('/')[0] || '-'}</td>
                <th className="bg-[#f3f4f6] py-1.5 border border-[#000000] font-black">주요옵션</th>
                <td className="py-1.5 border border-[#000000] font-bold">{report.vehicleInfo?.options?.split('/')[1] || '-'}</td>
              </tr>
              <tr>
                <th className="bg-[#f3f4f6] py-1.5 border border-[#000000] font-black">차대번호</th>
                {/* 🔥 차대번호 필드만 text-center를 적용하여 중앙 정렬로 수정 */}
                <td className="py-1.5 tracking-tight border border-[#000000] align-middle font-bold text-center" colSpan={2}>
                  {isEditing ? <EditField section="vehicleInfo" field="vin" align="text-center" /> : report.vehicleInfo?.vin}
                </td>
                <th className="bg-[#f3f4f6] py-1.5 border border-[#000000] font-black">특이사항</th>
                <td className="py-1.5 border border-[#000000] align-middle font-bold text-left px-2" colSpan={2}>{isEditing ? <EditField section="vehicleInfo" field="specialNotes" /> : report.vehicleInfo?.specialNotes}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="shrink-0">
          <div className="flex items-center gap-1.5 mb-1"><h2 className="font-black text-[#000000]" style={{ fontSize: `${Math.round(14 * REPORT_FONT_SCALE)}px` }}>2. 사고이력 및 상태평가</h2></div>
          <div className="border border-[#000000] p-2.5 px-4 grid grid-cols-2 gap-x-6 gap-y-1">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between border-b border-dashed border-[#d1d5db] pb-1 px-1"><span className="font-black text-[#1d4ed8]">■ 외관</span></div>
              <div className="relative w-full bg-[#ffffff] border border-[#f3f4f6] rounded overflow-hidden leading-none text-[0] box-border"><img src={outerCar} className="w-full h-auto block opacity-70" alt="outer" draggable={false} />{report.marks?.filter(m => String(m.view).toLowerCase().includes('outer') || String(m.view) === 'undefined').map((m, idx) => (<img key={idx} src={getMarkerImage(m.type, REPORT_FONT_SCALE)} style={{ position: 'absolute', left: `${m.x}%`, top: `${m.y}%`, marginLeft: '-11px', marginTop: '-11px', width: '22px', height: '22px', zIndex: 10 }} alt="m" />))}</div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between border-b border-dashed border-[#d1d5db] pb-1 px-1"><span className="font-black text-[#b91c1c]">■ 주요골격</span></div>
              <div className="relative w-full bg-[#ffffff] border border-[#f3f4f6] rounded overflow-hidden leading-none text-[0] box-border"><img src={innerCar} className="w-full h-auto block opacity-70" alt="inner" draggable={false} />{report.marks?.filter(m => String(m.view).toLowerCase().includes('inner')).map((m, idx) => (<img key={idx} src={getMarkerImage(m.type, REPORT_FONT_SCALE)} style={{ position: 'absolute', left: `${m.x}%`, top: `${m.y}%`, marginLeft: '-11px', marginTop: '-11px', width: '22px', height: '22px', zIndex: 10 }} alt="m" />))}</div>
            </div>
          </div>
        </section>

        <section className="shrink-0">
          <div className="flex items-center mb-1"><h2 className="font-black text-[#000000]" style={{ fontSize: `${Math.round(14 * REPORT_FONT_SCALE)}px` }}>3.종합상태평가</h2></div>
          <table className="w-full border-collapse border border-[#000000]">
            <tbody>
              {DIAGNOSTIC_ORDER.map((key) => (
                <tr key={key}>
                  <td className="py-1 px-2 border border-[#000000] bg-[#f9fafb] font-black text-center w-32 align-middle">{key}</td>
                  <td className="py-1 px-4 border border-[#000000] font-bold text-[#000000] align-middle text-left">
                    {isEditing ? <EditField section="diagnostics" field={key} /> : (report.diagnostics?.[key] || '-')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="flex flex-col flex-1 min-h-0">
          <div className="flex items-center mb-1"><h2 className="font-black text-[#000000]" style={{ fontSize: `${Math.round(14 * REPORT_FONT_SCALE)}px` }}>4. 평가사의견</h2></div>
          <div className="bg-[#ffffff] p-4 rounded-sm border border-[#000000] font-bold text-[#1f2937] leading-relaxed flex-1 whitespace-pre-wrap overflow-hidden"
               style={{ fontSize: `${Math.round(12 * REPORT_FONT_SCALE)}px` }}>
            {isEditing ? (
              <textarea 
                className="w-full h-full bg-blue-50 border-none font-black text-blue-700 text-left px-2 outline-none p-2 resize-none"
                value={editData.diagnostics?.종합의견 || ''}
                onChange={(e) => setEditData({...editData, diagnostics: { ...editData.diagnostics, 종합의견: e.target.value }})}
              />
            ) : (report.diagnostics?.종합의견 || '기재된 종합 의견이 없습니다.')}
          </div>
        </section>
      </div>
      
      <div className="absolute bottom-0 left-0 w-full h-[6px] bg-[#1a2b4b]"></div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center overflow-hidden">
      {isDownloading && (
        <div className="fixed inset-0 z-[100] bg-gray-900/95 flex flex-col items-center justify-center backdrop-blur-sm">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-5 shadow-lg"></div>
          <h3 className="text-white font-black text-xl mb-2 tracking-tight">A4 정밀 리포트 생성 중...</h3>
        </div>
      )}

      <div className="w-full max-w-md bg-gray-800 p-4 border-b border-gray-700 flex justify-between items-center sticky top-0 z-50 shadow-md shrink-0">
        <button onClick={() => navigate(-1)} className="text-white font-bold px-3 py-1 bg-gray-700 rounded-lg hover:bg-gray-600 transition-all">← 뒤로</button>
        <h2 className="text-white font-black text-sm">진단 리포트 상세보기 {isEditing && <span className="text-orange-400 ml-2">(수정중)</span>}</h2>
        <div className="w-10"></div>
      </div>

      <div className="absolute right-4 bottom-24 flex flex-col gap-3 z-30">
        <button onClick={() => setZoomScale(prev => Math.min((prev || baseScale) + 0.2, 1.5))} className="w-12 h-12 bg-white/90 border rounded-full shadow-lg text-2xl font-black text-blue-600 flex items-center justify-center">+</button>
        <button onClick={() => setZoomScale(prev => Math.max((prev || baseScale) - 0.2, 0.3))} className="w-12 h-12 bg-white/90 border rounded-full shadow-lg text-2xl font-black text-gray-600 flex items-center justify-center">-</button>
      </div>

      <div ref={containerRef} className="flex-1 w-full max-w-md p-4 overflow-auto flex items-start justify-center relative pb-32">
        <div style={{ width: `${794 * currentScale}px`, height: `${1123 * currentScale}px`, transition: 'all 0.2s ease-out' }} className="relative shrink-0 shadow-2xl origin-top-left">
          <div style={{ width: '794px', height: '1123px', transform: `scale(${currentScale})`, transformOrigin: 'top left', position: 'absolute', top: 0, left: 0 }} className="shadow-2xl bg-white">
            {a4Content}
          </div>
        </div>
      </div>

      <div className="fixed top-[-5000px] left-[-5000px]">
        <div ref={snapshotRef} style={{ width: '210mm', height: '297mm' }}>{a4Content}</div>
      </div>

      <div className="fixed bottom-0 w-full max-w-md p-4 bg-gray-900 border-t border-gray-800 flex flex-col gap-2 z-50">
        {currentUserRole === 'admin' && (
          <div className="flex gap-2">
            {!isEditing ? (
              <button onClick={() => setIsEditing(true)} className="w-full py-3 bg-orange-500 text-white font-black rounded-xl shadow-lg active:scale-95 transition-all">📝 리포트 내용 수정</button>
            ) : (
              <>
                <button onClick={() => { setIsEditing(false); setEditData(JSON.parse(JSON.stringify(report))); }} className="flex-1 py-3 bg-gray-600 text-white font-black rounded-xl">취소</button>
                <button onClick={handleSaveReport} disabled={isSaving} className="flex-[2] py-3 bg-blue-600 text-white font-black rounded-xl disabled:bg-blue-400">{isSaving ? "저장 중..." : "수정 내용 저장하기"}</button>
              </>
            )}
          </div>
        )}
        
        <button onClick={handleDownloadJPG} disabled={isDownloading || isEditing} className="w-full py-4 bg-blue-600 text-white font-black rounded-xl shadow-lg hover:bg-blue-700 active:scale-95 transition-all disabled:bg-gray-600">📸 리포트 JPG로 저장하기</button>
      </div>
    </div>
  );
};

export default CustomerReportDetail;