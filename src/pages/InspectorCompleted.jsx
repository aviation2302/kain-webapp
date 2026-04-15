import React, { useState, useEffect, useRef } from 'react';
import { auth, db } from '../firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';

import html2canvas from 'html2canvas';

import outerCar from '../assets/car_outer.png';
import innerCar from '../assets/car_inner.png';
import certifyLogo from '../assets/certify.png';

// 🎨 [스타일 통합 관리표]
const STYLE = {
  pageTitle: "text-2xl font-black text-gray-900",       
  countBadge: "text-sm font-black text-blue-600",       
  emptyMessage: "text-lg font-black text-gray-800",     
  statusBadge: "text-xs font-black text-white",         
  infoText: "text-sm font-bold text-gray-500",           
  carModel: "text-lg font-black text-gray-900",          
  carNumber: "text-base font-black text-blue-600",      
  actionButton: "text-sm font-black",                   
};

// 📄 [A4 리포트 전용 스타일 관리표] - 세밀한 간격 및 글자 크기 조정
const REPORT_STYLE = {
  mainTitle: "text-[27px] font-black ",    
  subTitle: "text-[11px] font-bold text-[#6b7280]", 
  headerInfo: "text-[12.5px] font-bold ",                   
  sectionTitle: "text-[14.5px] font-black ", // 제목 시인성 강화
  tableText: "text-[13px] font-bold",                   
  tableHeader: "font-black text-[13px]",               
  tableData: "font-bold text-[13px]",                   
  opinionText: "text-[13px] font-bold ",     
};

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

const getMarkerImage = (text) => {
  const canvas = document.createElement('canvas');
  canvas.width = 44;
  canvas.height = 44;
  const ctx = canvas.getContext('2d');

  ctx.beginPath();
  ctx.arc(22, 22, 19, 0, 2 * Math.PI);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#000000';
  ctx.stroke();

  ctx.fillStyle = '#000000';
  ctx.font = '900 22px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 22, 24);

  return canvas.toDataURL('image/png');
};

// 🔥 [수정된 콤마 변환 함수] 
// 이미 콤마가 찍힌 데이터가 들어와도 숫자가 쪼개지지 않도록 방어 로직을 추가했습니다.
const formatNumberWithCommas = (val) => {
  if (val === null || val === undefined || val === '') return null;
  // 1. 기존 콤마를 포함한 모든 문자를 제거하고 순수 숫자만 추출합니다.
  const onlyNums = String(val).replace(/[^\d]/g, '');
  // 2. 숫자가 존재하면 1,000단위 콤마를 적용합니다.
  return onlyNums ? Number(onlyNums).toLocaleString() : String(val);
};

const InspectorCompleted = () => {
  const [completedList, setCompletedList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedReport, setSelectedReport] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false);
  
  const [baseScale, setBaseScale] = useState(0.4);
  const [zoomScale, setZoomScale] = useState(null);

  const snapshotRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    const fetchCompletedList = async () => {
      setIsLoading(true);
      try {
        const user = auth.currentUser;
        if (!user) return;

        const q = query(collection(db, "reservations"), where("status", "==", "진단완료"), where("inspectorId", "==", user.uid));
        const querySnapshot = await getDocs(q);
        const data = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        data.sort((a, b) => (b.completedAt?.toMillis() || 0) - (a.completedAt?.toMillis() || 0));
        setCompletedList(data);
      } catch (error) {
        console.error("불러오기 실패:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchCompletedList();
  }, []);

  useEffect(() => {
    if (selectedReport) {
      setZoomScale(null); 
      setTimeout(() => {
        if (containerRef.current) {
          const availableWidth = containerRef.current.clientWidth - 32;
          setBaseScale(availableWidth / 800);
        }
      }, 50);
    }
  }, [selectedReport]);

  const currentScale = zoomScale || baseScale;
  const handleZoomIn = () => setZoomScale(prev => Math.min((prev || baseScale) + 0.2, 1.5)); 
  const handleZoomOut = () => setZoomScale(prev => Math.max((prev || baseScale) - 0.2, 0.3)); 

  const handleDownloadJPG = async () => {
    if (!snapshotRef.current) return;
    setIsDownloading(true);

    try {
      await new Promise(resolve => setTimeout(resolve, 300));

      const canvas = await html2canvas(snapshotRef.current, {
        scale: 2, 
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false 
      });

      const fileName = `자동차진단결과보고서_${selectedReport.vehicleInfo?.carNumber || '차량'}.jpg`;

      if (navigator.canShare) {
        canvas.toBlob(async (blob) => {
          if (!blob) {
            alert("이미지 변환에 실패했습니다.");
            setIsDownloading(false);
            return;
          }
          const file = new File([blob], fileName, { type: "image/jpeg" });
          try {
            await navigator.share({
              files: [file],
              title: '자동차 진단 결과보고서',
              text: `${selectedReport.vehicleInfo?.carNumber || '차량'} 리포트 파일입니다.`
            });
          } catch (error) {
            if (error.name !== 'AbortError') {
              console.error("공유 에러:", error);
              fallbackDownload(canvas, fileName);
            }
          } finally {
            setIsDownloading(false);
          }
        }, 'image/jpeg', 1.0);
      } else {
        fallbackDownload(canvas, fileName);
        setIsDownloading(false);
      }

    } catch (error) {
      console.error("JPG 저장 에러:", error);
      alert(`저장 중 오류가 발생했습니다. (사유: ${error.message})`);
      setIsDownloading(false);
    }
  };

  const fallbackDownload = (canvas, fileName) => {
    const dataUrl = canvas.toDataURL('image/jpeg', 1.0);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const a4ReportHTML = selectedReport ? (
    <div className="w-200 h-295 bg-[#ffffff] px-10 py-8 flex flex-col font-sans text-[#000000] relative overflow-hidden box-border">
      <div className="absolute top-0 left-0 w-full h-1.5 bg-[#1a2b4b]"></div>

      <div className="absolute top-8 left-10">
        <img src={certifyLogo} style={{ width: '75px', height: 'auto' }} alt="certify" />
      </div>

      <div className="border-b-[2.5px] border-[#000000] pb-2 mb-3 text-center mt-2 flex flex-col items-center justify-center shrink-0">
        <h1 className={`${REPORT_STYLE.mainTitle} tracking-tighter`} style={{ fontFamily: "'Malgun Gothic', 'Dotum', sans-serif" }}>
          자동차 진단 결과보고서
        </h1>
        <p className={`${REPORT_STYLE.subTitle} mt-0.5 uppercase`}>
          Vehicle Inspection Report
        </p>
      </div>

      <div className={`flex justify-between items-end mb-3 px-1 shrink-0 ${REPORT_STYLE.headerInfo}`}>
        <div>
          평가일: {selectedReport.vehicleInfo?.evalDate || (selectedReport.completedAt ? new Date(selectedReport.completedAt.toDate()).toLocaleDateString() : '-')} &nbsp;&nbsp;|&nbsp;&nbsp;
          지역: {selectedReport.vehicleInfo?.location || '-'}
        </div>
        <div>평가사: <span className="font-black text-[#1a2b4b]">{selectedReport.vehicleInfo?.inspector || '담당 평가사'}</span></div>
      </div>

      <div className="flex flex-col gap-3 flex-1">
        <section>
          <div className="flex items-center mb-1.5">
            <h2 className={REPORT_STYLE.sectionTitle}>1. 차량 기본 정보</h2>
          </div>
          <table className={`w-full border-collapse text-center border border-[#000000] ${REPORT_STYLE.tableText}`}>
            <tbody>
              <tr>
                <th className={`w-[13%] bg-[#f3f4f6] py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableHeader}`}>제조사</th>
                <td className={`w-[20%] py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableData}`}>{selectedReport.vehicleInfo?.brand || '-'}</td>
                <th className={`w-[13%] bg-[#f3f4f6] py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableHeader}`}>차종</th>
                <td className={`w-[20%] py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableData}`}>{selectedReport.vehicleInfo?.model || '-'}</td>
                <th className={`w-[13%] bg-[#f3f4f6] py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableHeader}`}>차량번호</th>
                <td className={`w-[21%] py-1.5 text-[#2563eb] border border-[#000000] align-middle ${REPORT_STYLE.tableData}`}>{selectedReport.vehicleInfo?.carNumber || '-'}</td>
              </tr>
              <tr>
                <th className={`bg-[#f3f4f6] py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableHeader}`}>배기량</th>
                <td className={`py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableData}`}>
                  {selectedReport.vehicleInfo?.cc ? `${formatNumberWithCommas(selectedReport.vehicleInfo.cc)} cc` : '-'}
                </td>
                <th className={`bg-[#f3f4f6] py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableHeader}`}>색상</th>
                <td className={`py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableData}`}>{selectedReport.vehicleInfo?.color || '-'}</td>
                <th className={`bg-[#f3f4f6] py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableHeader}`}>주행거리</th>
                <td className={`py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableData}`}>
                  {selectedReport.vehicleInfo?.mileage ? `${formatNumberWithCommas(selectedReport.vehicleInfo.mileage)} km` : '-'}
                </td>
              </tr>
              <tr>
                <th className={`bg-[#f3f4f6] py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableHeader}`}>최초등록일</th>
                <td className={`py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableData}`}>{selectedReport.vehicleInfo?.firstRegDate || '-'}</td>
                <th className={`bg-[#f3f4f6] py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableHeader}`}>차키</th>
                <td className={`py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableData}`}>{selectedReport.vehicleInfo?.options?.split('/')[0] || '-'}</td>
                <th className={`bg-[#f3f4f6] py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableHeader}`}>주요옵션</th>
                <td className={`py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableData}`}>{selectedReport.vehicleInfo?.options?.split('/')[1] || '-'}</td>
              </tr>
              <tr>
                <th className={`bg-[#f3f4f6] py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableHeader}`}>차대번호</th>
                <td className={`py-1.5 tracking-tight border border-[#000000] align-middle ${REPORT_STYLE.tableData}`} colSpan={2}>{selectedReport.vehicleInfo?.vin || '-'}</td>
                <th className={`bg-[#f3f4f6] py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableHeader}`}>특이사항</th>
                <td className={`py-1.5 border border-[#000000] align-middle ${REPORT_STYLE.tableData}`} colSpan={2}>{selectedReport.vehicleInfo?.specialNotes || '-'}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section>
          <div className="flex items-center mb-1.5">
            <h2 className={REPORT_STYLE.sectionTitle}>2. 사고이력 및 상태 평가</h2>
          </div>
          <div className="border border-[#000000] p-2 grid grid-cols-2 gap-x-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between border-b border-dashed border-[#d1d5db] pb-1 mb-1.5 px-1">
                <span className="font-black text-[#1d4ed8] text-[12.5px]">■ 외관 </span>
                <div className="flex gap-1.5 items-center">
                  {['A', 'U', 'C', 'T', 'P','X','W'].map(c => (
                    <img key={c} src={getMarkerImage(c)} style={{ width: '16px', height: '16px' }} alt={c} />
                  ))}
                </div>
              </div>
              <div className="relative w-full bg-[#ffffff] border border-[#f3f4f6] rounded overflow-hidden leading-none text-[0]">
                <img src={outerCar} className="w-full h-auto block opacity-70" alt="외관" draggable={false} />
                {selectedReport.marks?.filter(m => m.view === 'outer').map(m => (
                  <img key={m.id} src={getMarkerImage(m.type)} style={{ position: 'absolute', left: `${m.x}%`, top: `${m.y}%`, marginLeft: '-11px', marginTop: '-11px', width: '22px', height: '22px', zIndex: 10 }} alt={m.type} />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between border-b border-dashed border-[#d1d5db] pb-1 mb-1.5 px-1">
                <span className="font-black text-[#b91c1c] text-[12.5px]">■ 주요 골격 </span>
                <div className="flex gap-1.5 items-center">
                  {['X', 'W', 'P','T'].map(c => (
                    <img key={c} src={getMarkerImage(c)} style={{ width: '16px', height: '16px' }} alt={c} />
                  ))}
                </div>
              </div>
              <div className="relative w-full bg-[#ffffff] border border-[#f3f4f6] rounded overflow-hidden leading-none text-[0]">
                <img src={innerCar} className="w-full h-auto block opacity-70" alt="골격" draggable={false} />
                {selectedReport.marks?.filter(m => m.view === 'inner').map(m => (
                  <img key={m.id} src={getMarkerImage(m.type)} style={{ position: 'absolute', left: `${m.x}%`, top: `${m.y}%`, marginLeft: '-11px', marginTop: '-11px', width: '22px', height: '22px', zIndex: 10 }} alt={m.type} />
                ))}
              </div>
            </div>
          </div>
        </section>

        <section>
          <div className="flex items-center mb-1.5">
            <h2 className={REPORT_STYLE.sectionTitle}>3. 종합 상태 평가</h2>
          </div>
          <table className={`w-full border-collapse border border-[#000000] ${REPORT_STYLE.tableText}`}>
            <tbody>
              {DIAGNOSTIC_ORDER.map((key) => {
                if (!selectedReport.diagnostics) return null;
                return (
                  <tr key={key}>
                    <td className={`py-1 px-2 border border-[#000000] bg-[#f9fafb] text-center w-32.5 align-middle ${REPORT_STYLE.tableHeader}`}>{key}</td>
                    <td className={`py-1 px-4 border border-[#000000] align-middle ${REPORT_STYLE.tableData}`}>{selectedReport.diagnostics[key] || '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <section className="flex flex-col">
          <div className="flex items-center mb-1.5">
            <h2 className={REPORT_STYLE.sectionTitle}>4. 평가사 의견</h2>
          </div>
          <div className={`bg-[#ffffff] p-3 rounded-sm border border-[#000000] leading-snug min-h-16.25 whitespace-pre-wrap flex-1 ${REPORT_STYLE.opinionText}`}>
            {selectedReport.diagnostics?.종합의견 || '기재된 종합 의견이 없습니다.'}
          </div>
        </section>

      </div>
      <div className="absolute bottom-0 left-0 w-full h-1.5 bg-[#1a2b4b]"></div>
    </div>
  ) : null;

  return (
    <div className="p-4 pb-24 min-h-[calc(100vh-80px)] bg-gray-50">

      {isDownloading && (
        <div className="fixed inset-0 z-60 bg-gray-900/95 flex flex-col items-center justify-center backdrop-blur-sm">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-5 shadow-lg"></div>
          <h3 className="text-white font-black text-xl mb-2 tracking-tight">고화질 리포트 처리 중...</h3>
          <p className="text-blue-300 font-bold text-sm">잠시만 기다려주세요 (약 2~3초 소요)</p>
        </div>
      )}

      {/* 상단 헤더 */}
      <div className="mb-6 mt-2 flex justify-between items-center">
        <h2 className={`${STYLE.pageTitle} tracking-tight`}>진단 완료 목록</h2>
        <span className={`${STYLE.countBadge} bg-blue-50 px-3 py-1.5 rounded-xl border border-blue-100 shadow-sm`}>
          총 {completedList.length}건
        </span>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mb-3"></div>
          <p className="text-sm font-bold text-gray-400">데이터를 불러오는 중...</p>
        </div>
      ) : completedList.length === 0 ? (
        <div className="bg-white rounded-3xl shadow-sm border border-gray-200 p-10 flex flex-col items-center justify-center text-center">
          <span className="text-4xl mb-3">🏁</span>
          <h3 className={`${STYLE.emptyMessage} mb-2`}>완료된 진단이 없습니다.</h3>
        </div>
      ) : (
        <div className="space-y-4">
          {completedList.map((item) => (
            <div key={item.id} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-4 flex items-center justify-between gap-3 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1.5 bg-[#1a2b4b]"></div>
              <div className="flex-1 pr-2 mt-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className={`bg-[#1a2b4b] text-white px-2.5 py-1 rounded tracking-tight shrink-0 ${STYLE.statusBadge}`}>
                    진단완료
                  </span>
                  <h3 className={`${STYLE.carModel} truncate leading-tight flex-1`}>
                    {item.vehicleInfo?.model || '모델명'}
                  </h3>
                </div>
                <div className="mb-2">
                  <span className={`${STYLE.carNumber} leading-none block`}>
                    {item.vehicleInfo?.carNumber || '차량번호'}
                  </span>
                </div>
                <p className={`${STYLE.infoText} uppercase tracking-tight`}>
                  #{item.id.substring(0, 5)} &nbsp;|&nbsp; 완료일: {item.completedAt ? new Date(item.completedAt.toDate()).toLocaleDateString() : '-'}
                </p>
              </div>
              <div className="flex flex-col gap-2 shrink-0 min-w-22.5">
                <button onClick={() => setSelectedReport(item)} className={`bg-gray-100 text-gray-800 px-3 py-2.5 rounded-xl border border-gray-200 hover:bg-gray-200 transition-colors ${STYLE.actionButton}`}>미리보기</button>
                <button onClick={() => setSelectedReport(item)} className={`bg-blue-600 text-white px-3 py-2.5 rounded-xl shadow-sm hover:bg-blue-700 active:scale-95 transition-all ${STYLE.actionButton}`}>JPG 메뉴</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedReport && (
        <div className="fixed inset-0 z-50 flex justify-center bg-black/80 backdrop-blur-sm overflow-hidden">
          <div className="w-full max-w-md flex flex-col h-full bg-gray-800 relative shadow-2xl">
            <div className="bg-gray-900 flex justify-between items-center p-4 border-b border-gray-700 shrink-0 z-20">
              <h3 className="font-black text-white text-sm">진단 리포트 (A4 정식 양식)</h3>
              <button onClick={() => setSelectedReport(null)} className="text-gray-400 hover:text-white font-bold text-2xl px-2">✕</button>
            </div>
            <div className="absolute right-4 bottom-24 flex flex-col gap-3 z-30">
              <button onClick={handleZoomIn} className="w-12 h-12 bg-white/90 backdrop-blur-md border border-gray-200 rounded-full shadow-[0_4px_15px_rgba(0,0,0,0.3)] text-2xl font-black text-blue-600 flex items-center justify-center active:scale-95 transition-all">+</button>
              <button onClick={handleZoomOut} className="w-12 h-12 bg-white/90 backdrop-blur-md border border-gray-200 rounded-full shadow-[0_4px_15px_rgba(0,0,0,0.3)] text-2xl font-black text-gray-600 flex items-center justify-center active:scale-95 transition-all">-</button>
            </div>
            <div ref={containerRef} className="flex-1 overflow-auto p-4 flex items-start justify-center relative">
              <div style={{ width: `${800 * currentScale}px`, height: `${1131 * currentScale}px`, transition: 'all 0.2s ease-out' }} className="relative shrink-0 shadow-2xl ring-1 ring-white/20 origin-top-left">
                <div style={{ transform: `scale(${currentScale})`, transformOrigin: 'top left' }} className="absolute top-0 left-0 w-200 h-282.75">
                  {a4ReportHTML}
                </div>
              </div>
            </div>
            <div className="fixed top-2499.75 left-2499.75"><div ref={snapshotRef}>{a4ReportHTML}</div></div>
            <div className="bg-white p-4 pb-8 border-t border-gray-200 flex gap-2.5 shrink-0 z-10 shadow-[0_-4px_10px_rgba(0,0,0,0.05)]">
              <button onClick={() => setSelectedReport(null)} className="bg-gray-100 text-gray-700 font-black text-[14px] py-4 rounded-xl flex-1 active:scale-95 transition-all">닫기</button>
              <button onClick={handleDownloadJPG} disabled={isDownloading} className="bg-blue-600 hover:bg-blue-700 text-white font-black text-[14px] py-4 rounded-xl shadow-lg flex-1 flex items-center justify-center gap-2 transition-all active:scale-95 disabled:bg-blue-300">
                💾 저장 / 공유
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InspectorCompleted;