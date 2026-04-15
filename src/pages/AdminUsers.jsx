import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { collection, getDocs, doc, updateDoc, deleteDoc, setDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';

const formatPhoneNumber = (value) => {
  if (!value) return '';
  const cleaned = value.replace(/[^\d]/g, '');
  if (cleaned.startsWith('02')) {
    if (cleaned.length <= 2) return cleaned;
    if (cleaned.length <= 5) return `${cleaned.slice(0, 2)}-${cleaned.slice(2)}`;
    if (cleaned.length <= 9) return `${cleaned.slice(0, 2)}-${cleaned.slice(2, 5)}-${cleaned.slice(5)}`;
    return `${cleaned.slice(0, 2)}-${cleaned.slice(2, 6)}-${cleaned.slice(6, 10)}`;
  }
  if (cleaned.length <= 3) return cleaned;
  if (cleaned.length <= 7) return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`;
  return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 7)}-${cleaned.slice(7, 11)}`;
};

const AdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const navigate = useNavigate();
  const [currentUserRole, setCurrentUserRole] = useState('');
  
  // ✏️ [수정] 수정 폼 상태에 가입 시 정보(이메일, 비번 등)와 메모 필드 통합
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({ 
    name: '', 
    phone: '', 
    email: '', 
    password: '', 
    affiliation: '', 
    memo: '' 
  });

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [addForm, setAddForm] = useState({ email: '', password: '', name: '', phone: '', role: 'customer' });

  // 🔥 자동 승인 정책 상태
  const [autoApprove, setAutoApprove] = useState(false);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const user = auth.currentUser;
      let myRole = ''; 
      
      if (user) {
        const mySnap = await getDoc(doc(db, "customers", user.uid));
        if (mySnap.exists()) {
          myRole = mySnap.data().role;
          setCurrentUserRole(myRole);
        }
      }
      
      const configDoc = await getDoc(doc(db, "settings", "system_config"));
      if (configDoc.exists()) {
        setAutoApprove(configDoc.data().autoApprove || false);
      }

      const querySnapshot = await getDocs(collection(db, "customers"));
      let data = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      
      if (myRole === 'manager') {
        data = data.filter(u => u.role !== 'admin');
      }

      data.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setUsers(data);
    } catch (error) { 
      console.error("회원 목록 불러오기 실패:", error); 
    } finally { 
      setIsLoading(false); 
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  const handleToggleAutoApprove = async () => {
    if (currentUserRole !== 'admin') return;
    const nextValue = !autoApprove;
    const msg = nextValue 
      ? "설정 후 가입하는 평가사는 즉시 '활동중' 상태가 됩니다. 변경하시겠습니까?" 
      : "설정 후 가입하는 평가사는 관리자가 승인해야 활동이 가능합니다. 변경하시겠습니까?";
    
    if (!window.confirm(msg)) return;

    try {
      await setDoc(doc(db, "settings", "system_config"), { autoApprove: nextValue }, { merge: true });
      setAutoApprove(nextValue);
      alert("가입 정책이 변경되었습니다.");
    } catch (error) {
      console.error(error);
      alert("설정 저장 실패");
    }
  };

  const handleRoleChange = async (userId, newRole, userName) => {
    if (currentUserRole !== 'admin' && (newRole === 'admin' || newRole === 'manager')) {
      return alert("최고 관리자만 이 권한을 부여할 수 있습니다.");
    }
    if (!window.confirm(`${userName}님의 권한을 변경하시겠습니까?`)) return;
    try { 
      await updateDoc(doc(db, "customers", userId), { role: newRole }); 
      alert("변경 완료"); 
      fetchUsers(); 
    } catch  { alert("오류"); }
  };

  const handleToggleApproval = async (userId, currentStatus, role) => {
    if (role !== 'inspector') return alert("평가사만 가능합니다.");
    if (!window.confirm(currentStatus ? "승인을 취소하시겠습니까?" : "활동을 승인하시겠습니까?")) return;
    try { await updateDoc(doc(db, "customers", userId), { isApproved: !currentStatus }); alert("처리되었습니다."); fetchUsers(); } catch  { alert("오류 발생"); }
  };

  const handleDeleteUser = async (userId, name) => {
    if (!window.confirm(`[${name}] 회원을 삭제하시겠습니까?`)) return;
    try { await deleteDoc(doc(db, "customers", userId)); alert("삭제 완료"); fetchUsers(); } catch  { alert("오류"); }
  };

  // 🔥 [수정] 모달 오픈 시 모든 데이터(이메일, 비번, 소속, 메모)를 폼에 입력
  const openEditModal = (user) => {
    setEditingUser(user);
    setEditForm({ 
      name: user.name || '', 
      phone: formatPhoneNumber(user.phone) || '',
      email: user.email || '',
      password: user.password || '', // 기록용 비밀번호가 저장되어 있는 경우
      affiliation: user.affiliation || '', 
      memo: user.memo || '' 
    });
  };

  // 🔥 [수정] 저장 시 모든 필드 정보를 데이터베이스(Firestore)에 업데이트
  const handleEditSave = async () => {
    if (!editForm.name.trim()) return alert("이름을 입력해주세요.");
    try { 
      await updateDoc(doc(db, "customers", editingUser.id), { 
        name: editForm.name, 
        phone: editForm.phone,
        email: editForm.email,
        password: editForm.password,
        affiliation: editForm.affiliation,
        memo: editForm.memo
      }); 
      alert("회원 정보가 성공적으로 수정되었습니다."); 
      setEditingUser(null); 
      fetchUsers(); 
    } catch  { alert("수정 중 오류가 발생했습니다."); }
  };

  const handleCreateUser = async () => {
    if (!addForm.email || !addForm.password || !addForm.name) return alert("필수 항목 누락");
    if (currentUserRole !== 'admin' && (addForm.role === 'admin' || addForm.role === 'manager')) return alert("권한 없음");
    setIsAdding(true);
    try {
      const secondaryApp = getApps().find(app => app.name === "SecondaryApp") || initializeApp(auth.app.options, "SecondaryApp");
      const secondaryAuth = getAuth(secondaryApp);
      const userCredential = await createUserWithEmailAndPassword(secondaryAuth, addForm.email, addForm.password);
      
      let finalApproval = true;
      if (addForm.role === 'inspector') {
        finalApproval = autoApprove;
      }

      await setDoc(doc(db, "customers", userCredential.user.uid), {
        uid: userCredential.user.uid, 
        email: addForm.email, 
        name: addForm.name, 
        phone: addForm.phone,
        role: addForm.role, 
        isApproved: finalApproval, 
        createdAt: serverTimestamp(),
        password: addForm.password // 관리자가 직접 등록 시에는 비번 기록 보존
      });
      await signOut(secondaryAuth);
      alert("등록되었습니다."); setIsAddModalOpen(false);
      setAddForm({ email: '', password: '', name: '', phone: '', role: 'customer' });
      fetchUsers();
    } catch  { alert("등록 오류"); } finally { setIsAdding(false); }
  };

  const totalUsers = users.length;
  const inspectorsCount = users.filter(u => u.role === 'inspector').length;
  const pendingCount = users.filter(u => u.role === 'inspector' && !u.isApproved).length;
  const customersCount = users.filter(u => u.role !== 'inspector' && u.role !== 'admin' && u.role !== 'manager').length;
  const adminsCount = users.filter(u => u.role === 'admin' || u.role === 'manager').length;

  const filteredUsers = users.filter(u => {
    if (filter === 'all') return true;
    if (filter === 'admin') return u.role === 'admin' || u.role === 'manager';
    if (filter === 'inspector') return u.role === 'inspector';
    if (filter === 'pending') return u.role === 'inspector' && !u.isApproved;
    if (filter === 'customer') return u.role !== 'inspector' && u.role !== 'admin' && u.role !== 'manager';
    return true;
  });

  return (
    <div className="min-h-screen bg-gray-100 p-4 md:p-6 flex justify-center font-sans">
      <div className="w-full max-w-4xl flex flex-col gap-4 md:gap-5">
        
        {/* 상단 헤더 영역 */}
        <div className="bg-white p-4 md:p-6 rounded-2xl shadow-sm border border-gray-200">
          <div className="flex flex-col gap-4 md:gap-5">
            <div className="border-b border-gray-100 pb-3 md:pb-4 text-center sm:text-left">
              <h1 className="text-xl md:text-2xl font-black text-gray-900 tracking-tight whitespace-nowrap">👥 회원 및 권한 관리</h1>
              <p className="text-[11px] md:text-sm font-bold text-gray-500 mt-1 whitespace-nowrap">전체 회원 정보 수정 및 권한 승인 관리</p>
            </div>
            
            <div className="flex flex-wrap justify-center sm:justify-start gap-2">
              <button onClick={() => setIsAddModalOpen(true)} className="grow sm:grow-0 whitespace-nowrap bg-blue-600 text-white px-3 py-2.5 md:px-4 md:py-3 rounded-xl text-xs md:text-sm font-black shadow-md transition-all duration-300 opacity-70 hover:opacity-100">
                ➕ 계정 생성
              </button>
              
              <button onClick={() => navigate('/admin/settings')} className="grow sm:grow-0 whitespace-nowrap bg-orange-50 text-orange-600 border border-orange-100 px-3 py-2.5 md:px-4 md:py-3 rounded-xl text-xs md:text-sm font-black transition-all duration-300 opacity-40 hover:opacity-100">
                ⚙️ 제어 센터
              </button>

              <button onClick={() => navigate('/admin')} className="grow sm:grow-0 whitespace-nowrap bg-teal-50 text-teal-600 border border-teal-100 px-3 py-2.5 md:px-4 md:py-3 rounded-xl text-xs md:text-sm font-black transition-all duration-300 opacity-40 hover:opacity-100">
                📊 예약/배정관리
              </button>
            </div>
          </div>
        </div>

        {/* 평가사 가입 정책 마스터 스위치 (수퍼관리자만 보임) */}
        {currentUserRole === 'admin' && (
          <div className="bg-white p-4 rounded-2xl shadow-sm border-2 border-blue-500 flex items-center justify-between animate-fade-in">
            <div className="flex items-center gap-3">
              <span className="text-xl md:text-2xl">🛡️</span>
              <div>
                <h3 className="text-sm md:text-base font-black text-gray-900">평가사 가입 정책 설정</h3>
                <p className="text-[10px] md:text-xs font-bold text-gray-400">신규 가입 시 즉시 승인 여부를 결정합니다.</p>
              </div>
            </div>
            <button 
              onClick={handleToggleAutoApprove}
              className={`px-4 py-2.5 md:px-6 md:py-3 rounded-xl font-black text-[11px] md:text-sm transition-all shadow-md active:scale-95 ${autoApprove ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-500'}`}
            >
              {autoApprove ? "✅ 즉시 승인 ON" : "⚠️ 수동 승인 모드"}
            </button>
          </div>
        )}

        {/* 요약 통계 카드 영역 */}
        <div className="grid grid-cols-5 gap-1 md:gap-3">
          {[
            { label: '총 회원', count: totalUsers, color: 'gray', key: 'all' },
            { label: '평가사', count: inspectorsCount, color: 'blue', key: 'inspector' },
            { label: '승인대기', count: pendingCount, color: 'red', key: 'pending' },
            { label: '일반고객', count: customersCount, color: 'green', key: 'customer' },
            { label: '관리자', count: adminsCount, color: 'purple', key: 'admin' }
          ].map(card => (
            <div 
              key={card.key} 
              onClick={() => setFilter(card.key)} 
              className={`min-w-0 cursor-pointer bg-white py-2 px-1 md:p-4 rounded-lg md:rounded-xl shadow-sm border-l-[3px] md:border-l-4 transition-all flex flex-col justify-center items-center sm:items-start ${filter === card.key ? `border-${card.color}-500 ring-1 ring-${card.color}-200 bg-${card.color}-50 md:scale-105` : `border-${card.color}-500 hover:bg-gray-50`}`}
            >
              <p className={`text-[8px] md:text-xs font-bold text-${card.color}-600 tracking-tighter whitespace-nowrap w-full text-center sm:text-left`}>
                {card.label}
              </p>
              <p className="text-[12px] md:text-xl font-black text-gray-900 mt-0.5 w-full text-center sm:text-left">
                {card.count}
                <span className="text-[8px] md:text-xs font-bold text-gray-400 ml-0.5 inline">명</span>
              </p>
            </div>
          ))}
        </div>

        {/* 회원 리스트 테이블 */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-3.5 md:p-4 bg-gray-50 border-b border-gray-100 flex justify-between items-center">
            <h2 className="text-sm font-black text-gray-800">회원 리스트 <span className="text-[11px] md:text-xs text-gray-400 font-normal">({filteredUsers.length})</span></h2>
            <button onClick={fetchUsers} className="text-[10px] md:text-[11px] font-black text-blue-600 bg-blue-50 px-2.5 py-1.5 md:px-3 md:py-1.5 rounded-lg border border-blue-100 hover:bg-blue-100 transition-all">🔄 새로고침</button>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-gray-50 text-gray-400 border-b border-gray-100 text-[10px] md:text-[11px] uppercase tracking-tighter">
                <tr>
                  <th className="p-3 md:p-4 font-bold">이름 / 이메일</th>
                  <th className="p-3 md:p-4 font-bold">연락처</th>
                  <th className="p-3 md:p-4 font-bold text-center">권한 / 상태</th>
                  <th className="p-3 md:p-4 font-bold text-center">관리 액션</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 text-[11px] md:text-xs">
                {isLoading ? (<tr><td colSpan="4" className="p-10 text-center text-gray-400 font-bold">로딩 중...</td></tr>) : 
                filteredUsers.length === 0 ? (
                  <tr><td colSpan="4" className="p-10 text-center font-bold text-gray-400">등록된 회원이 없습니다.</td></tr>
                ) : filteredUsers.map(user => (
                  <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                    <td className="p-3 md:p-4">
                      <p className="font-black text-gray-900 text-[11px] md:text-sm leading-tight">{user.name || '이름없음'}</p>
                      <p className="text-[9px] md:text-[10px] text-gray-400">{user.email}</p>
                    </td>
                    <td className="p-3 md:p-4 font-bold text-gray-600 text-[11px] md:text-xs">{formatPhoneNumber(user.phone) || '-'}</td>
                    
                    <td className="p-3 md:p-4 text-center">
                      <div className="flex flex-col items-center gap-1">
                        {currentUserRole === 'admin' ? (
                          <select className="text-[9px] md:text-[10px] font-black border border-gray-200 rounded p-1 outline-none bg-white focus:border-blue-500" value={user.role || 'customer'} onChange={(e) => handleRoleChange(user.id, e.target.value, user.name)}>
                            <option value="admin">👑 최고관리자</option>
                            <option value="manager">🛠 운영관리자</option>
                            <option value="inspector">✅ 평가사</option>
                            <option value="customer">일반고객</option>
                          </select>
                        ) : (
                          user.role === 'admin' ? <span className="text-purple-600 font-black text-[9px] md:text-[10px] bg-purple-50 px-2 py-0.5 rounded-md border border-purple-100">최고관리자</span> :
                          user.role === 'manager' ? <span className="text-teal-600 font-black text-[9px] md:text-[10px] bg-teal-50 px-2 py-0.5 rounded-md border border-teal-100">운영관리자</span> :
                          <select className="text-[9px] md:text-[10px] font-black border border-gray-200 rounded p-1 outline-none bg-white focus:border-blue-500" value={user.role || 'customer'} onChange={(e) => handleRoleChange(user.id, e.target.value, user.name)}>
                            <option value="customer">일반고객</option>
                            <option value="inspector">평가사</option>
                          </select>
                        )}

                        {user.role === 'inspector' && (
                          user.isApproved ? 
                          <button onClick={() => handleToggleApproval(user.id, true, 'inspector', user.name)} className="text-[8px] md:text-[9px] font-black text-green-600 bg-green-50 px-1.5 py-0.5 rounded border border-green-100 hover:bg-red-50 hover:text-red-500 transition-all">✅ 활동중</button> :
                          <button onClick={() => handleToggleApproval(user.id, false, 'inspector', user.name)} className="text-[8px] md:text-[9px] font-black text-white bg-red-500 px-1.5 py-0.5 rounded shadow-sm hover:bg-red-600 active:scale-95 transition-all">⚠️ 승인대기</button>
                        )}
                      </div>
                    </td>

                    <td className="p-3 md:p-4 text-center">
                      {currentUserRole === 'manager' && (user.role === 'admin' || user.role === 'manager') ? (
                        <span className="text-gray-300 text-[9px] md:text-[10px] font-bold italic">수정 불가</span>
                      ) : (
                        <div className="flex justify-center gap-1">
                          <button onClick={() => openEditModal(user)} className="bg-gray-100 hover:bg-gray-200 text-gray-600 px-2 py-1 rounded text-[9px] md:text-[10px] font-black transition-all">수정</button>
                          <button onClick={() => handleDeleteUser(user.id, user.name)} className="bg-red-50 hover:bg-red-500 hover:text-white text-red-500 px-2 py-1 rounded text-[9px] md:text-[10px] font-black transition-all">삭제</button>
                        </div>
                      )}
                    </td>

                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ➕ 회원 직접 등록 모달 */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-5 md:p-6 shadow-2xl animate-fade-in-up">
            <h3 className="text-lg md:text-xl font-black text-blue-600 mb-5 md:mb-6 text-center">➕ 회원 직접 등록</h3>
            <div className="space-y-3 md:space-y-4">
              <div>
                <label className="text-[10px] md:text-[11px] font-bold text-gray-400 ml-1">계정 정보</label>
                <input type="email" value={addForm.email} onChange={e => setAddForm({...addForm, email: e.target.value})} className="w-full mt-1 p-2.5 md:p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs md:text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500" placeholder="이메일 주소" />
                <input type="password" value={addForm.password} onChange={e => setAddForm({...addForm, password: e.target.value})} className="w-full mt-2 p-2.5 md:p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs md:text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500" placeholder="비밀번호 (6자 이상)" />
              </div>
              <div>
                <label className="text-[10px] md:text-[11px] font-bold text-gray-400 ml-1">인적 사항</label>
                <input type="text" value={addForm.name} onChange={e => setAddForm({...addForm, name: e.target.value})} className="w-full mt-1 p-2.5 md:p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs md:text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500" placeholder="성함" />
                <input type="text" maxLength={13} value={addForm.phone} onChange={e => setAddForm({...addForm, phone: formatPhoneNumber(e.target.value)})} className="w-full mt-2 p-2.5 md:p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs md:text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500" placeholder="휴대폰 번호" />
              </div>
              <div>
                <label className="text-[10px] md:text-[11px] font-bold text-gray-400 ml-1">부여 권한</label>
                <select value={addForm.role} onChange={e => setAddForm({...addForm, role: e.target.value})} className="w-full mt-1 p-2.5 md:p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs md:text-sm font-black outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="customer">일반 고객</option>
                  <option value="inspector">평가사</option>
                  {currentUserRole === 'admin' && <option value="manager">운영 관리자</option>}
                </select>
              </div>
              <div className="pt-3 md:pt-4 flex gap-2">
                <button onClick={() => setIsAddModalOpen(false)} className="flex-1 py-3 md:py-4 bg-gray-100 text-gray-500 text-xs md:text-sm font-bold rounded-2xl hover:bg-gray-200 transition-all">취소</button>
                <button onClick={handleCreateUser} disabled={isAdding} className="flex-1 py-3 md:py-4 bg-blue-600 text-white text-xs md:text-sm font-black rounded-2xl hover:bg-blue-700 shadow-lg active:scale-95 transition-all disabled:bg-blue-300">
                  {isAdding ? "등록 중..." : "등록 완료"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ✏️ 회원 정보 수정 모달 (모든 필드 추가됨) */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 font-sans">
          <div className="bg-white w-full max-w-sm rounded-3xl p-5 md:p-6 shadow-2xl animate-fade-in-up">
            <h3 className="text-lg md:text-xl font-black text-gray-900 mb-5 md:mb-6 text-center">회원 상세 정보 수정</h3>
            <div className="space-y-3 md:space-y-4 max-h-[70vh] overflow-y-auto px-1">
              <div>
                <label className="text-[10px] md:text-[11px] font-bold text-gray-400 ml-1">이름</label>
                <input type="text" value={editForm.name} onChange={e => setEditForm({...editForm, name: e.target.value})} className="w-full mt-1 p-2.5 md:p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs md:text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="text-[10px] md:text-[11px] font-bold text-gray-400 ml-1">연락처</label>
                <input type="text" maxLength={13} value={editForm.phone} onChange={e => setEditForm({...editForm, phone: formatPhoneNumber(e.target.value)})} className="w-full mt-1 p-2.5 md:p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs md:text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="text-[10px] md:text-[11px] font-bold text-gray-400 ml-1">이메일 (아이디)</label>
                <input type="email" value={editForm.email} onChange={e => setEditForm({...editForm, email: e.target.value})} className="w-full mt-1 p-2.5 md:p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs md:text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="text-[10px] md:text-[11px] font-bold text-gray-400 ml-1">비밀번호 (기록용)</label>
                <input type="text" value={editForm.password} onChange={e => setEditForm({...editForm, password: e.target.value})} className="w-full mt-1 p-2.5 md:p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs md:text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500" placeholder="비밀번호 관리" />
              </div>
              <div>
                <label className="text-[10px] md:text-[11px] font-bold text-gray-400 ml-1">보유 자격증</label>
                {/* 🔥 플레이스홀더를 자격증 정보에 맞게 수정했습니다. */}
                <input type="text" value={editForm.affiliation} onChange={e => setEditForm({...editForm, affiliation: e.target.value})} className="w-full mt-1 p-2.5 md:p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs md:text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500" placeholder="자격증 정보를 입력하세요" />
              </div>
              <div>
                <label className="text-[10px] md:text-[11px] font-bold text-gray-400 ml-1">관리자 메모 (내부용)</label>
                <textarea 
                  value={editForm.memo} 
                  onChange={e => setEditForm({...editForm, memo: e.target.value})} 
                  className="w-full mt-1 p-2.5 md:p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs md:text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500 min-h-20 resize-none" 
                  placeholder="특이사항이나 메모를 남겨주세요"
                />
              </div>
              
              <div className="pt-3 md:pt-4 flex gap-2">
                <button onClick={() => setEditingUser(null)} className="flex-1 py-3 md:py-4 bg-gray-100 text-gray-500 text-xs md:text-sm font-bold rounded-2xl hover:bg-gray-200 transition-all">취소</button>
                <button onClick={handleEditSave} className="flex-1 py-3 md:py-4 bg-blue-600 text-white text-xs md:text-sm font-black rounded-2xl hover:bg-blue-700 shadow-lg active:scale-95 transition-all">저장하기</button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default AdminUsers;