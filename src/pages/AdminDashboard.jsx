import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase'; 
import { collection, query, getDocs, doc, updateDoc, where, addDoc, serverTimestamp, deleteDoc, getDoc } from 'firebase/firestore'; 
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';

const AdminDashboard = () => {
  const [reservations, setReservations] = useState([]);
  const [inspectors, setInspectors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // 🔥 현재 접속한 관리자의 권한을 저장할 상태값 추가
  const [currentUserRole, setCurrentUserRole] = useState(null); 
  
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState('all');
  const [sortConfig, setSortConfig] = useState({ key: 'createdAt', direction: 'desc' });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  const [isPcMode, setIsPcMode] = useState(window.innerWidth > 768);

  const [newRes, setNewRes] = useState({
    evalDate: '', region: '', customerName: '', phone: '',
    manufacturer: '', vehicleModel: '', vehicleNo: '', displacement: '',
    color: '', mileage: '', firstRegistrationDate: '', keysAndOptions: '',
    vin: '', memo: ''
  });

  const fetchReservations = async () => {
    setIsLoading(true);
    try {
      const q = query(collection(db, "reservations"));
      const querySnapshot = await getDocs(q);
      const data = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setReservations(data);
    } catch (error) { console.error("불러오기 실패:", error); } finally { setIsLoading(false); }
  };

  const fetchInspectors = async () => {
    try {
      const q = query(collection(db, "customers"), where("role", "==", "inspector"));
      const querySnapshot = await getDocs(q);
      const inspectorData = querySnapshot.docs.map(doc => ({
        uid: doc.id,
        name: doc.data().name || doc.data().email || '이름없는 평가사'
      }));
      setInspectors(inspectorData);
    } catch (error) { console.error("평가사 목록 실패:", error); }
  };

  // 🔥 현재 접속 중인 사용자가 수퍼관리자인지 확인하는 함수
  const fetchCurrentUserRole = async () => {
    const user = auth.currentUser;
    if (user) {
      try {
        const userDoc = await getDoc(doc(db, "customers", user.uid));
        if (userDoc.exists()) {
          setCurrentUserRole(userDoc.data().role);
        }
      } catch (error) {
        console.error("권한 확인 실패:", error);
      }
    }
  };

  useEffect(() => { 
    fetchReservations(); 
    fetchInspectors(); 
    fetchCurrentUserRole(); 
  }, []);

  const handleDeleteReservation = async (reservationId, vehicleNo) => {
    if (!window.confirm(`[${vehicleNo}] 차량의 예약을 정말 삭제하시겠습니까?`)) return;
    try {
      await deleteDoc(doc(db, "reservations", reservationId));
      alert("삭제되었습니다."); fetchReservations();
    } catch (error) { console.error("삭제 에러:", error); alert("삭제 실패"); }
  };

  const openEditModal = (item) => {
    setEditingId(item.id);
    setNewRes({
      evalDate: item.evalDate || '', region: item.region || item.location || '',
      customerName: item.customerName || '', phone: item.phone || '',
      manufacturer: item.manufacturer || '', vehicleModel: item.vehicleModel || '',
      vehicleNo: item.vehicleNo || '', displacement: item.displacement || '',
      color: item.color || '', mileage: item.mileage || '',
      firstRegistrationDate: item.firstRegistrationDate || '', keysAndOptions: item.keysAndOptions || '',
      vin: item.vin || '', memo: item.memo || ''
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (editingId) {
        await updateDoc(doc(db, "reservations", editingId), { ...newRes, updatedAt: serverTimestamp() });
        alert("수정되었습니다.");
      } else {
        await addDoc(collection(db, "reservations"), { ...newRes, status: "배정대기", createdAt: serverTimestamp(), source: "admin" });
        alert("등록되었습니다.");
      }
      setIsModalOpen(false); resetForm(); fetchReservations();
    } catch (error) { console.error("저장 에러:", error); alert("오류 발생"); } finally { setIsSubmitting(false); }
  };

  const resetForm = () => {
    setEditingId(null);
    setNewRes({
      evalDate: '', region: '', customerName: '', phone: '',
      manufacturer: '', vehicleModel: '', vehicleNo: '', displacement: '',
      color: '', mileage: '', firstRegistrationDate: '', keysAndOptions: '',
      vin: '', memo: ''
    });
  };

  const handleAssign = async (reservationId, inspectorId, inspectorName) => {
    try {
      const reservationRef = doc(db, "reservations", reservationId);

      if (inspectorId === "shared") {
        await updateDoc(reservationRef, {
          assignedInspector: "공유배정",
          inspectorId: "shared",
          status: "배정대기",
          assignedAt: serverTimestamp(),
          isShared: true 
        });
        alert("공유 배정으로 등록되었습니다.");
      } else {
        await updateDoc(reservationRef, {
          assignedInspector: inspectorId,
          inspectorId: inspectorId,        
          inspectorName: inspectorName,    
          status: "배정완료",
          assignedAt: serverTimestamp(),    
          isShared: false
        });
        alert("평가사 지정 배정이 완료되었습니다.");
      }
      fetchReservations(); 
    } catch (error) {
      console.error("배정 오류:", error);
    }
  };

  const handleUnlock = async (id, name) => {
    if (!window.confirm(`${name} 평가사가 리포트를 다시 수정할 수 있도록 잠금을 해제하시겠습니까?`)) return;
    await updateDoc(doc(db, "reservations", id), { status: "배정완료" });
    alert("잠금이 해제되었습니다. 평가사의 배정 목록에 다시 나타납니다.");
    fetchReservations();
  };

  const handleSort = (key) => {
    if (sortConfig.key === key) {
      setSortConfig({ key, direction: sortConfig.direction === 'asc' ? 'desc' : 'asc' });
    } else { setSortConfig({ key, direction: 'asc' }); }
  };

  const getFilteredAndSortedReservations = () => {
    let filtered = [...reservations];
    if (statusFilter !== 'all') {
      if (statusFilter === '배정대기') {
         filtered = filtered.filter(r => !r.status || ['예약대기', '배정대기', '접수'].includes(r.status));
      } else {
         filtered = filtered.filter(r => r.status === statusFilter);
      }
    }

    filtered.sort((a, b) => {
      // 🔥 [초강력 방어] createdAt이 없을 경우를 완벽하게 대비한 안전한 밀리초(ms) 변환
      if (sortConfig.key === 'createdAt') {
        const timeA = (a.createdAt && typeof a.createdAt.toMillis === 'function') ? a.createdAt.toMillis() : 0;
        const timeB = (b.createdAt && typeof b.createdAt.toMillis === 'function') ? b.createdAt.toMillis() : 0;
        return sortConfig.direction === 'asc' ? timeA - timeB : timeB - timeA;
      }
      
      // 문자열 기반 정렬
      const valA = String(a[sortConfig.key] || '');
      const valB = String(b[sortConfig.key] || '');
      return sortConfig.direction === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
    });
    
    return filtered;
  };

  const filteredData = getFilteredAndSortedReservations();

  const handleExportExcel = () => {
    if (filteredData.length === 0) return alert("데이터가 없습니다.");
    const headers = ['상태', '진단평가일', '고객명', '연락처', '지역', '제조사', '모델명', '차량번호', '주행거리(km)', '담당평가사', '특이사항'];
    const excelData = filteredData.map(item => [
      ['예약대기', '배정대기', '접수'].includes(item.status) || !item.status ? '배정대기' : item.status, 
      item.evalDate || '-', item.customerName || '-', item.phone || '-',
      item.region || '-', item.manufacturer || '-', item.vehicleModel || '-', item.vehicleNo || '-',
      item.mileage || '-', item.inspectorName || '미배정', item.memo || ''
    ]);
    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...excelData]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "예약리스트");
    XLSX.writeFile(workbook, `예약리스트_${new Date().toLocaleDateString()}.xlsx`);
  };

  return (
    <div className="min-h-screen bg-gray-100 p-4 md:p-6 flex justify-center">
      <div className={`w-full mx-auto flex flex-col gap-4 md:gap-5 transition-all duration-300 ${isPcMode ? 'max-w-287.5' : 'max-w-md'}`}>

        <div className="bg-white p-4 md:p-6 rounded-2xl shadow-sm border border-gray-200">
          <div className="flex flex-col gap-4 md:gap-5">
            <div className="border-b border-gray-100 pb-3 md:pb-4 flex flex-col sm:flex-row justify-between items-center gap-3">
              <div className="text-center sm:text-left">
                <h1 className="text-xl md:text-2xl font-black text-gray-900 tracking-tight whitespace-nowrap">📊 진단평가 예약/관리</h1>
                <p className="text-[11px] md:text-sm font-bold text-gray-500 mt-1 whitespace-nowrap">실시간 예약 및 진단 현황 관리</p>
              </div>
              
              <button 
                onClick={() => setIsPcMode(!isPcMode)} 
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-200 bg-white shadow-sm text-xs md:text-sm font-black text-gray-600 hover:bg-gray-50 transition-all active:scale-95"
              >
                {isPcMode ? '📱모바일 화면보기' : '💻PC 화면보기'}
              </button>
            </div>

            <div className={`flex flex-wrap gap-2 ${isPcMode ? 'justify-start' : 'justify-center'}`}>
              <button onClick={() => { resetForm(); setIsModalOpen(true); }} className="flex-1 min-w-25 max-w-40 whitespace-nowrap bg-blue-600 text-white px-3 py-2.5 rounded-xl text-xs md:text-sm font-black shadow-md hover:bg-blue-700 transition-all flex items-center justify-center gap-1">
                ➕ 평가배정
              </button>
              <button onClick={() => navigate('/admin/settings')} className="flex-1 min-w-25 max-w-40 whitespace-nowrap bg-orange-50 text-orange-600 border border-orange-100 px-3 py-2.5 rounded-xl text-xs md:text-sm font-black hover:bg-orange-100 transition-all flex items-center justify-center gap-1">
                ⚙️ 제어 센터
              </button>
              <button onClick={() => navigate('/admin/users')} className="flex-1 min-w-25 max-w-40 whitespace-nowrap bg-indigo-50 text-indigo-600 border border-indigo-100 px-3 py-2.5 rounded-xl text-xs md:text-sm font-black hover:bg-indigo-100 transition-all flex items-center justify-center gap-1">
                👥 계정관리
              </button>
              
              {/* 🔥 수퍼관리자(admin)일 때만 나타나는 좌표 설정 버튼 */}
              {currentUserRole === 'admin' && (
                <button onClick={() => navigate('/admin/regions')} className="flex-1 min-w-25 max-w-40 whitespace-nowrap bg-emerald-50 text-emerald-600 border border-emerald-100 px-3 py-2.5 rounded-xl text-xs md:text-sm font-black hover:bg-emerald-100 transition-all flex items-center justify-center gap-1">
                  🗺️ 좌표 설정
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 md:gap-3">
          {[
            { label: '총 예약', key: 'all', border: 'border-gray-500', activeRing: 'ring-gray-200', activeBg: 'bg-gray-50', text: 'text-gray-600', count: reservations.length },
            { label: '배정 대기', key: '배정대기', border: 'border-red-500', activeRing: 'ring-red-200', activeBg: 'bg-red-50', text: 'text-red-600', count: reservations.filter(r => !r.status || ['예약대기', '배정대기', '접수'].includes(r.status)).length },
            { label: '배정 완료', key: '배정완료', border: 'border-blue-500', activeRing: 'ring-blue-200', activeBg: 'bg-blue-50', text: 'text-blue-600', count: reservations.filter(r => r.status === '배정완료').length },
            { label: '진단 완료', key: '진단완료', border: 'border-green-500', activeRing: 'ring-green-200', activeBg: 'bg-green-50', text: 'text-green-600', count: reservations.filter(r => r.status === '진단완료').length }
          ].map(card => (
            <div
              key={card.key}
              onClick={() => setStatusFilter(card.key)}
              className={`min-w-0 cursor-pointer bg-white p-2 md:p-4 rounded-lg md:rounded-xl shadow-sm border-l-[3px] md:border-l-4 transition-all flex flex-col justify-center overflow-hidden ${card.border} ${statusFilter === card.key ? `ring-1 ${card.activeRing} ${card.activeBg} md:scale-105` : 'hover:bg-gray-50'}`}
            >
              <p className={`text-[9px] md:text-xs font-bold tracking-tighter whitespace-nowrap truncate w-full ${card.text}`}>
                {card.label}
              </p>
              <p className="text-sm md:text-xl font-black text-gray-900 mt-0.5 truncate w-full">
                {card.count}
                <span className="text-[8px] md:text-xs font-bold text-gray-400 ml-0.5">건</span>
              </p>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-3.5 md:p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
            <h2 className="text-sm font-black text-gray-800">진단평가 목록 <span className="text-[11px] md:text-xs text-gray-400 font-normal">({filteredData.length})</span></h2>
            <div className="flex gap-1.5 md:gap-2">
              <button onClick={handleExportExcel} className="text-[10px] md:text-[11px] font-black text-green-700 bg-green-50 px-2.5 py-1.5 md:px-3 md:py-1.5 rounded-lg border border-green-100 hover:bg-green-100">📥 엑셀</button>
              <button onClick={fetchReservations} className="text-[10px] md:text-[11px] font-black text-blue-600 bg-blue-50 px-2.5 py-1.5 md:px-3 md:py-1.5 rounded-lg border border-blue-100 hover:bg-blue-100">🔄 새로고침</button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-gray-50 text-gray-400 border-b border-gray-100 text-[10px] md:text-[11px] uppercase tracking-tighter">
                <tr>
                  <th className="p-3 md:p-4 font-bold cursor-pointer" onClick={() => handleSort('status')}>상태 ↕️</th>
                  <th className="p-3 md:p-4 font-bold cursor-pointer" onClick={() => handleSort('evalDate')}>예약일 ↕️</th>
                  <th className="p-3 md:p-4 font-bold">차량정보</th>
                  <th className="p-3 md:p-4 font-bold cursor-pointer" onClick={() => handleSort('customerName')}>고객명 ↕️</th>
                  <th className="p-3 md:p-4 font-bold text-center">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 text-[11px] md:text-xs">
                {isLoading ? (<tr><td colSpan="5" className="p-10 text-center text-gray-400 font-bold">로딩 중...</td></tr>) :
                  (filteredData.map((item) => (
                    <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                      <td className="p-3 md:p-4">
                        <span className={`px-2 py-1 rounded-full text-[9px] md:text-[10px] font-black ${item.status === '진단완료' ? 'bg-green-100 text-green-700' : item.status === '배정완료' ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700'}`}>
                          {['예약대기', '배정대기', '접수'].includes(item.status) || !item.status ? '배정대기' : item.status}
                        </span>
                      </td>
                      <td className="p-3 md:p-4 font-bold text-gray-700">{item.evalDate || '-'}</td>
                      <td className="p-3 md:p-4"><p className="font-black text-blue-600 text-[11px] md:text-sm leading-tight">{item.vehicleNo}</p><p className="text-[9px] md:text-[10px] text-gray-400">{item.vehicleModel}</p></td>
                      <td className="p-3 md:p-4"><p className="font-bold text-gray-900 text-[11px] md:text-sm leading-tight">{item.customerName}</p><p className="text-[9px] md:text-[10px] text-gray-400">{item.phone}</p></td>
                      <td className="p-3 md:p-4 text-center">
                        <div className="flex flex-col gap-1 items-center">
                          <div className="flex gap-1">
                            <button onClick={() => openEditModal(item)} className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-[9px] md:text-[10px] font-bold">수정</button>
                            <button onClick={() => handleDeleteReservation(item.id, item.vehicleNo)} className="bg-red-50 text-red-500 px-2 py-1 rounded text-[9px] md:text-[10px] font-bold">삭제</button>
                          </div>
                          {item.status === '진단완료' ? (
                            <div className="flex gap-1">
                              <button onClick={() => navigate(`/customer/report/${item.id}`)} className="bg-blue-50 text-blue-600 px-2 py-1 rounded text-[9px] md:text-[10px] font-black">리포트</button>
                              <button onClick={() => handleUnlock(item.id, item.inspectorName)} className="bg-orange-50 text-orange-600 px-2 py-1 rounded text-[9px] md:text-[10px] font-black">해제</button>
                            </div>
                          ) : (
                            <select className="border border-gray-200 rounded p-1 text-[9px] md:text-[10px] font-bold outline-none" value={item.inspectorId || item.assignedInspector || ""} onChange={(e) => handleAssign(item.id, e.target.value, e.target.options[e.target.selectedIndex].text)}>
                              <option value="" disabled>선택하기</option>
                              <option value="shared" className="text-red-500">일반공유</option>
                              {inspectors.map(ins => <option key={ins.uid} value={ins.uid}>{ins.name}</option>)}
                            </select>
                          )}
                        </div>
                      </td>
                    </tr>
                  )))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh]">
            <div className="p-5 md:p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50 rounded-t-3xl shrink-0">
              <h2 className="text-lg md:text-xl font-black text-gray-900">{editingId ? '예약 정보 수정 (상세)' : '신규 예약 수기 등록 (상세)'}</h2>
              <button onClick={() => { setIsModalOpen(false); resetForm(); }} className="text-gray-400 hover:text-red-500 text-2xl font-bold">&times;</button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 md:p-6 space-y-6 overflow-y-auto">

              <div>
                <h3 className="text-sm font-black text-blue-600 border-b border-gray-200 pb-2 mb-3">1. 의뢰 기본 정보</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div><label className="block text-xs font-bold text-gray-500 mb-1">진단 평가일</label><input required type="date" className="w-full border border-gray-300 rounded-xl p-3 text-sm font-bold outline-none focus:border-blue-500 bg-white" value={newRes.evalDate} onChange={e => setNewRes({ ...newRes, evalDate: e.target.value })} /></div>
                  <div><label className="block text-xs font-bold text-gray-500 mb-1">지역 (진단 장소)</label><input required type="text" className="w-full border border-gray-300 rounded-xl p-3 text-sm font-bold outline-none focus:border-blue-500 bg-white" placeholder="예: 서울 강남구" value={newRes.region} onChange={e => setNewRes({ ...newRes, region: e.target.value })} /></div>
                  <div><label className="block text-xs font-bold text-gray-500 mb-1">고객명 / 의뢰처</label><input required type="text" className="w-full border border-gray-300 rounded-xl p-3 text-sm font-bold outline-none focus:border-blue-500 bg-white" placeholder="예: 홍길동 (또는 상사명)" value={newRes.customerName} onChange={e => setNewRes({ ...newRes, customerName: e.target.value })} /></div>
                  <div><label className="block text-xs font-bold text-gray-500 mb-1">연락처</label><input required type="text" className="w-full border border-gray-300 rounded-xl p-3 text-sm font-bold outline-none focus:border-blue-500 bg-white" placeholder="예: 010-1234-5678" value={newRes.phone} onChange={e => setNewRes({ ...newRes, phone: e.target.value })} /></div>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-black text-blue-600 border-b border-gray-200 pb-2 mb-3">2. 차량 상세 정보</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div><label className="block text-xs font-bold text-gray-500 mb-1">제조사</label><input required type="text" className="w-full border border-gray-300 rounded-xl p-3 text-sm font-bold outline-none focus:border-blue-500 bg-white" placeholder="예: 현대, 기아, BMW" value={newRes.manufacturer} onChange={e => setNewRes({ ...newRes, manufacturer: e.target.value })} /></div>
                  <div><label className="block text-xs font-bold text-gray-500 mb-1">차종 (모델명)</label><input required type="text" className="w-full border border-gray-300 rounded-xl p-3 text-sm font-bold outline-none focus:border-blue-500 bg-white" placeholder="예: 그랜저 IG" value={newRes.vehicleModel} onChange={e => setNewRes({ ...newRes, vehicleModel: e.target.value })} /></div>
                  <div><label className="block text-xs font-bold text-gray-500 mb-1">차량 번호</label><input required type="text" className="w-full border border-gray-300 rounded-xl p-3 text-sm font-bold outline-none focus:border-blue-500 bg-white" placeholder="예: 12가3456" value={newRes.vehicleNo} onChange={e => setNewRes({ ...newRes, vehicleNo: e.target.value })} /></div>
                  <div><label className="block text-xs font-bold text-gray-500 mb-1">배기량 (cc)</label><input type="text" className="w-full border border-gray-300 rounded-xl p-3 text-sm font-bold outline-none focus:border-blue-500 bg-white" placeholder="예: 2500" value={newRes.displacement} onChange={e => setNewRes({ ...newRes, displacement: e.target.value })} /></div>
                  <div><label className="block text-xs font-bold text-gray-500 mb-1">색상 (내/외장)</label><input type="text" className="w-full border border-gray-300 rounded-xl p-3 text-sm font-bold outline-none focus:border-blue-500 bg-white" placeholder="예: 쥐색/블랙" value={newRes.color} onChange={e => setNewRes({ ...newRes, color: e.target.value })} /></div>
                  <div><label className="block text-xs font-bold text-gray-500 mb-1">주행거리 (km)</label><input type="text" className="w-full border border-gray-300 rounded-xl p-3 text-sm font-bold outline-none focus:border-blue-500 bg-white" placeholder="예: 45000" value={newRes.mileage} onChange={e => setNewRes({ ...newRes, mileage: e.target.value })} /></div>
                  <div><label className="block text-xs font-bold text-gray-500 mb-1">최초 등록일</label><input type="date" className="w-full border border-gray-300 rounded-xl p-3 text-sm font-bold outline-none focus:border-blue-500 bg-white text-gray-700" value={newRes.firstRegistrationDate} onChange={e => setNewRes({ ...newRes, firstRegistrationDate: e.target.value })} /></div>
                  <div><label className="block text-xs font-bold text-gray-500 mb-1">차키 / 옵션</label><input type="text" className="w-full border border-gray-300 rounded-xl p-3 text-sm font-bold outline-none focus:border-blue-500 bg-white" placeholder="예: 스마트키 2개, 썬루프" value={newRes.keysAndOptions} onChange={e => setNewRes({ ...newRes, keysAndOptions: e.target.value })} /></div>
                  <div className="col-span-2"><label className="block text-xs font-bold text-gray-500 mb-1">차대 번호</label><input type="text" className="w-full border border-gray-300 rounded-xl p-3 text-sm font-bold outline-none focus:border-blue-500 bg-white" placeholder="17자리 영문/숫자 입력" value={newRes.vin} onChange={e => setNewRes({ ...newRes, vin: e.target.value })} /></div>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-black text-blue-600 border-b border-gray-200 pb-2 mb-3">3. 기타</h3>
                <div><label className="block text-xs font-bold text-gray-500 mb-1">특이 사항</label><textarea className="w-full border border-gray-300 rounded-xl p-3 text-sm font-bold outline-none focus:border-blue-500 bg-white resize-none" rows="3" placeholder="평가사가 미리 알아야 할 특이사항을 적어주세요." value={newRes.memo} onChange={e => setNewRes({ ...newRes, memo: e.target.value })} /></div>
              </div>

              <div className="flex gap-3 sticky bottom-0 bg-white pb-2 border-t border-gray-100 mt-6 pt-5">
                <button type="button" onClick={() => { setIsModalOpen(false); resetForm(); }} className="flex-1 bg-gray-200 text-gray-700 font-black py-4 rounded-xl hover:bg-gray-300 transition-colors">취소</button>
                <button type="submit" disabled={isSubmitting} className="flex-1 bg-blue-600 text-white font-black py-4 rounded-xl hover:bg-blue-700 active:scale-95 transition-all disabled:bg-blue-300 shadow-md">{isSubmitting ? '처리 중...' : (editingId ? '수정 완료' : '등록 완료')}</button>
              </div>

            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;