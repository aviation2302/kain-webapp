import React, { useState, useRef, useEffect } from 'react';
import { db } from '../firebase';
import { doc, setDoc, getDoc } from 'firebase/firestore';

import outerCar from '../assets/car_outer.png';
import innerCar from '../assets/car_inner.png';

const RegionMapper = () => {
  const [view, setView] = useState('outer'); 
  const [regions, setRegions] = useState({ outer: [], inner: [] });
  const [selectedIdx, setSelectedIdx] = useState(null);
  
  // 🔥 모양 상태: 'rect'(네모), 'circle'(동그라미), 'poly'(다각형)
  const [drawShape, setDrawShape] = useState('rect'); 
  
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState(null);
  const [currentPoint, setCurrentPoint] = useState(null);
  
  // 🔥 다각형(Poly) 모드를 위한 좌표 배열
  const [pathPoints, setPathPoints] = useState([]);
  
  const imgRef = useRef(null);

  useEffect(() => {
    const fetchRegions = async () => {
      const docSnap = await getDoc(doc(db, "settings", "car_regions"));
      if (docSnap.exists()) {
        setRegions(docSnap.data());
      }
    };
    fetchRegions();
  }, []);

  const getCoordinates = (e) => {
    const rect = imgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    return { 
      x: Math.max(0, Math.min(100, x)), 
      y: Math.max(0, Math.min(100, y)) 
    };
  };

  // 🔥 [핵심 기능] 마우스 클릭 (점 찍기)
  const handleMouseDown = (e) => {
    // 1. 선택 해제 로직
    if (e.target === imgRef.current || e.target.tagName === 'IMG' || e.target.tagName === 'svg' || e.target.tagName === 'polygon') {
        setSelectedIdx(null);
    }
    
    // 우클릭 방지 (우클릭은 다각형 그리기 취소용으로 사용)
    if (e.button === 2) return; 

    e.preventDefault(); 
    const coords = getCoordinates(e);

    if (drawShape === 'poly') {
      if (!isDrawing) {
        // 다각형 그리기 시작 (첫 번째 점)
        setIsDrawing(true);
        setPathPoints([coords]);
        setCurrentPoint(coords);
      } else {
        // 이미 그리고 있는 중일 때 (두 번째 이후 점들)
        const distToStart = Math.hypot(coords.x - pathPoints[0].x, coords.y - pathPoints[0].y);
        
        // 시작점 근처(반경 2.5%)를 클릭했고, 점이 3개 이상이면 다각형 닫기 완성!
        if (distToStart < 2.5 && pathPoints.length >= 3) {
          finishPolygon();
        } else {
          // 아니면 점 하나 더 추가
          setPathPoints(prev => [...prev, coords]);
        }
      }
    } else {
      // 네모, 동그라미는 드래그 방식
      setIsDrawing(true);
      setStartPoint(coords);
      setCurrentPoint(coords);
    }
  };

  const handleMouseMove = (e) => {
    if (!isDrawing) return;
    setCurrentPoint(getCoordinates(e));
  };

  // 다각형 완성 처리 함수
  const finishPolygon = () => {
    const xMin = Math.min(...pathPoints.map(p => p.x));
    const xMax = Math.max(...pathPoints.map(p => p.x));
    const yMin = Math.min(...pathPoints.map(p => p.y));
    const yMax = Math.max(...pathPoints.map(p => p.y));

    setTimeout(() => {
      const partName = prompt("이 구역의 부위 이름을 입력하세요. (예: 앞 도어(운))");
      if (partName && partName.trim() !== "") {
        const newRegion = { 
          name: partName.trim(), 
          xMin, xMax, yMin, yMax, 
          shape: 'poly',
          points: [...pathPoints] // 다각형 꼭짓점 좌표들 저장
        };
        setRegions(prev => ({
          ...prev,
          [view]: [...prev[view], newRegion]
        }));
        setSelectedIdx(null);
      }
      // 초기화
      setIsDrawing(false);
      setPathPoints([]);
      setCurrentPoint(null);
    }, 10);
  };

  const handleMouseUp = () => {
    if (!isDrawing) return;
    if (drawShape === 'poly') return; // 다각형은 MouseUp 무시 (MouseDown에서 처리)

    if (!startPoint || !currentPoint) return;

    const w = Math.abs(currentPoint.x - startPoint.x);
    const h = Math.abs(currentPoint.y - startPoint.y);

    if (w < 1.5 || h < 1.5) {
      setStartPoint(null);
      setCurrentPoint(null);
      return;
    }

    const xMin = Math.min(startPoint.x, currentPoint.x);
    const xMax = Math.max(startPoint.x, currentPoint.x);
    const yMin = Math.min(startPoint.y, currentPoint.y);
    const yMax = Math.max(startPoint.y, currentPoint.y);
    
    setTimeout(() => {
      const partName = prompt("이 구역의 부위 이름을 입력하세요. (예: 휠)");
      if (partName && partName.trim() !== "") {
        const newRegion = { name: partName.trim(), xMin, xMax, yMin, yMax, shape: drawShape };
        setRegions(prev => ({
          ...prev,
          [view]: [...prev[view], newRegion]
        }));
        setSelectedIdx(null);
      }
    }, 10);
    
    setStartPoint(null);
    setCurrentPoint(null);
  };

  const handleMouseLeave = () => {
    if (isDrawing && drawShape !== 'poly') {
      setIsDrawing(false);
      setStartPoint(null);
      setCurrentPoint(null);
    }
  };

  // 마우스 우클릭 시 다각형 그리기 취소
  const handleContextMenu = (e) => {
    e.preventDefault();
    if (isDrawing && drawShape === 'poly') {
      setIsDrawing(false);
      setPathPoints([]);
      setCurrentPoint(null);
    }
  };

  const removeRegion = (idx) => {
    const _viewName = view === 'outer' ? '외관' : '주요골격';
    if (window.confirm(`선택한 '${regions[view][idx].name}' 구역을 삭제할까요?`)) {
      setRegions(prev => ({
        ...prev,
        [view]: prev[view].filter((_, i) => i !== idx)
      }));
      setSelectedIdx(null);
    }
  };

  const renameRegion = (idx) => {
    const currentName = regions[view][idx].name;
    const newName = prompt("수정할 부위 이름을 입력하세요.", currentName);
    if (newName && newName.trim() !== "" && newName !== currentName) {
      const updatedList = [...regions[view]];
      updatedList[idx] = { ...updatedList[idx], name: newName.trim() };
      setRegions(prev => ({
        ...prev,
        [view]: updatedList
      }));
    }
  };

  const clearAllRegions = () => {
    const viewName = view === 'outer' ? '외관' : '주요골격';
    if (window.confirm(`정말로 현재 화면(${viewName})의 모든 좌표를 싹 지우시겠습니까?\n(※ 주의: 지운 후 [저장] 버튼을 눌러야 DB에 반영됩니다.)`)) {
      setRegions(prev => ({ ...prev, [view]: [] }));
      setSelectedIdx(null);
      setPathPoints([]);
    }
  };

  const handleSaveToDB = async () => {
    try {
      await setDoc(doc(db, "settings", "car_regions"), regions);
      alert("좌표 지도가 Firebase에 성공적으로 저장되었습니다!");
    } catch (error) {
      alert("저장 실패: " + error.message);
    }
  };

  return (
    <div className="p-8 bg-gray-100 min-h-screen font-sans pb-32">
      <div className="max-w-4xl mx-auto bg-white p-6 rounded-2xl shadow-lg">
        <h1 className="text-2xl font-black mb-4">🛠️ 차량 도면 좌표 생성기 (관리자용)</h1>
        
        {selectedIdx !== null && regions[view][selectedIdx] && (
          <div className="flex items-center justify-between p-4 mb-4 bg-blue-50 border border-blue-200 rounded-xl shadow-inner animate-in fade-in slide-in-from-top-2">
            <div className="flex flex-col">
              <span className="text-[10px] text-blue-500 font-bold uppercase tracking-wider">Selected Part</span>
              <span className="text-base font-black text-blue-900">{regions[view][selectedIdx].name}</span>
            </div>
            <div className="flex gap-2">
              <button onClick={() => renameRegion(selectedIdx)} className="px-4 py-2 bg-white text-blue-600 text-xs font-bold rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors">이름 수정</button>
              <button onClick={() => removeRegion(selectedIdx)} className="px-4 py-2 bg-red-500 text-white text-xs font-bold rounded-lg hover:bg-red-600 shadow-md transition-colors">삭제</button>
              <button onClick={() => setSelectedIdx(null)} className="px-3 py-2 text-gray-400 text-xs font-bold hover:text-gray-600">취소</button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-3 mb-4 items-center">
          <div className="flex gap-2">
            <button onClick={() => {setView('outer'); setSelectedIdx(null);}} className={`px-4 py-2 font-bold rounded-lg transition-colors ${view === 'outer' ? 'bg-blue-600 text-white shadow-md' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>외관 편집</button>
            <button onClick={() => {setView('inner'); setSelectedIdx(null);}} className={`px-4 py-2 font-bold rounded-lg transition-colors ${view === 'inner' ? 'bg-red-600 text-white shadow-md' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>주요골격 편집</button>
          </div>

          <div className="flex gap-2 border-l-2 border-gray-300 pl-3">
            <button onClick={() => setDrawShape('rect')} className={`px-3 py-2 font-bold rounded-lg text-sm ${drawShape === 'rect' ? 'bg-gray-800 text-white shadow-md' : 'bg-gray-200 hover:bg-gray-300'}`}>⬜ 네모</button>
            <button onClick={() => setDrawShape('circle')} className={`px-3 py-2 font-bold rounded-lg text-sm ${drawShape === 'circle' ? 'bg-gray-800 text-white shadow-md' : 'bg-gray-200 hover:bg-gray-300'}`}>⭕ 동그라미</button>
            <button onClick={() => {setDrawShape('poly'); setIsDrawing(false); setPathPoints([]);}} className={`px-3 py-2 font-bold rounded-lg text-sm ${drawShape === 'poly' ? 'bg-gray-800 text-white shadow-md' : 'bg-gray-200 hover:bg-gray-300'}`}>📐 다각형</button>
          </div>
          
          <div className="flex-1"></div>
          
          <button onClick={clearAllRegions} className="px-4 py-2 font-bold rounded-lg bg-red-50 text-red-600 border border-red-200 hover:bg-red-100">🗑️ 화면 지우기</button>
          <button onClick={handleSaveToDB} className="px-6 py-2 bg-green-600 text-white font-black rounded-lg shadow-md hover:bg-green-700">💾 저장</button>
        </div>
        
        {/* 설명 문구 */}
        <p className="text-[13px] text-gray-600 mb-2">
          {drawShape === 'poly' 
            ? <span><b className="text-blue-600">다각형 모드:</b> 테두리를 따라 클릭하여 점을 찍고, <b>마지막에 처음 시작점(초록색으로 변함)을 클릭</b>하면 완성됩니다. (우클릭 시 그리기 취소)</span> 
            : <span><b className="text-blue-600">드래그 모드:</b> 마우스를 누른 채로 드래그하여 영역을 그리세요.</span>}
        </p>

        <div 
          className="relative border-2 border-dashed border-gray-400 bg-gray-50 overflow-hidden cursor-crosshair select-none touch-none" 
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseLeave}
          onContextMenu={handleContextMenu}
          onDragStart={(e) => e.preventDefault()}
          ref={imgRef}
        >
          <img src={view === 'outer' ? outerCar : innerCar} className="w-full h-auto opacity-50 pointer-events-none" alt="도면" draggable={false} />
          
          {/* 🔥 투명 SVG 도화지 (저장된 다각형 & 현재 그리는 다각형 표시) */}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none z-10">
            {/* 1. 저장된 다각형 렌더링 */}
            {regions[view].map((reg, idx) => {
              if (reg.shape === 'poly' || reg.shape === 'free') { // 하위 호환
                const isSelected = selectedIdx === idx;
                return (
                  <polygon
                    key={`poly-${idx}`}
                    points={reg.points.map(p => `${p.x},${p.y}`).join(' ')}
                    className={`transition-all ${isSelected ? 'fill-red-500/20 stroke-red-500 stroke-[0.4]' : 'fill-blue-400/20 stroke-blue-400 stroke-[0.2]'}`}
                  />
                );
              }
              return null;
            })}
            
            {/* 2. 현재 다각형을 그리는 중일 때 (점선 미리보기 및 시작점 마커) */}
            {isDrawing && drawShape === 'poly' && pathPoints.length > 0 && (
              <>
                {/* 지금까지 확정된 선 */}
                <polyline
                  points={pathPoints.map(p => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke="rgba(239, 68, 68, 1)"
                  strokeWidth="0.3"
                />
                {/* 마우스 커서까지 이어지는 점선 미리보기 */}
                {currentPoint && (
                  <line
                    x1={pathPoints[pathPoints.length - 1].x}
                    y1={pathPoints[pathPoints.length - 1].y}
                    x2={currentPoint.x}
                    y2={currentPoint.y}
                    stroke="rgba(239, 68, 68, 0.6)"
                    strokeWidth="0.3"
                    strokeDasharray="0.5, 0.5"
                  />
                )}
                {/* 첫 번째 시작점 (여기를 누르면 완성됨) */}
                <circle
                  cx={pathPoints[0].x}
                  cy={pathPoints[0].y}
                  r={currentPoint && Math.hypot(currentPoint.x - pathPoints[0].x, currentPoint.y - pathPoints[0].y) < 2.5 ? "1.5" : "1"}
                  fill={currentPoint && Math.hypot(currentPoint.x - pathPoints[0].x, currentPoint.y - pathPoints[0].y) < 2.5 ? "rgba(34, 197, 94, 1)" : "rgba(239, 68, 68, 1)"}
                  className="transition-all duration-200"
                />
                {/* 나머지 꼭짓점들 표시 */}
                {pathPoints.slice(1).map((p, i) => (
                  <circle key={i} cx={p.x} cy={p.y} r="0.5" fill="rgba(239, 68, 68, 0.7)" />
                ))}
              </>
            )}
          </svg>

          {/* 기존 네모/동그라미 영역 + 텍스트 라벨 & 클릭 박스 */}
          {regions[view].map((reg, idx) => {
            const isCircle = reg.shape === 'circle';
            const isPoly = reg.shape === 'poly' || reg.shape === 'free';
            const isSelected = selectedIdx === idx;
            
            return (
              <div key={idx} 
                   onClick={(e) => { 
                     e.stopPropagation(); 
                     setSelectedIdx(isSelected ? null : idx); 
                   }}
                   className={`absolute border flex items-center justify-center group transition-all z-20 cursor-pointer
                     ${isSelected 
                        ? 'border-2 border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.4)] z-30' 
                        : 'border border-transparent hover:border-blue-400'}
                     ${isCircle ? 'rounded-full' : isPoly ? 'rounded-none' : 'rounded-sm'}
                     ${!isPoly && isSelected ? 'bg-red-500/20' : ''}
                     ${!isPoly && !isSelected ? 'bg-blue-400/10 hover:bg-blue-500/30' : ''}`}
                   style={{ 
                     left: `${reg.xMin}%`, 
                     top: `${reg.yMin}%`, 
                     width: `${reg.xMax - reg.xMin}%`, 
                     height: `${reg.yMax - reg.yMin}%`
                   }}>
                
                <span className={`bg-black/90 text-white text-[11px] px-2 py-1 font-bold rounded whitespace-nowrap absolute shadow-md transition-opacity pointer-events-none
                  ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                  {reg.name}
                </span>
              </div>
            );
          })}

          {/* 현재 드래그 중인 임시 영역 (네모, 동그라미 한정) */}
          {isDrawing && startPoint && currentPoint && drawShape !== 'poly' && (
            <div className={`absolute border-2 border-red-500 bg-red-500/20 z-20 ${drawShape === 'circle' ? 'rounded-full' : 'rounded-sm'}`}
                 style={{ 
                   left: `${Math.min(startPoint.x, currentPoint.x)}%`, 
                   top: `${Math.min(startPoint.y, currentPoint.y)}%`, 
                   width: `${Math.abs(currentPoint.x - startPoint.x)}%`, 
                   height: `${Math.abs(currentPoint.y - startPoint.y)}%`
                 }}>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RegionMapper;