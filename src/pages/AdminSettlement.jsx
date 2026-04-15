import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, getDocs, where } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';

const AdminSettlement = () => {
  const [settlements, setSettlements] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // 기본값: 현재 연도와 월 (YYYY-MM 형식)
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  
  // 🔥 기본 건당 수수료 설정 (원하시는 금액으로 변경 가능)
  const COMMISSION_PER_CASE = 50000; 
  const navigate = useNavigate();

  const fetchSettlements = async () => {
    setIsLoading(true);
    try {
      // 1. 상태가 '진단완료'인 예약만 모두 가져오기
      const q = query(collection(db, "reservations"), where("status", "==", "진단완료"));
      const querySnapshot = await getDocs(q);

      // 2. 선택된 월에 해당하는 데이터만 걸러서 평가사별로 그룹화
      const dataMap = {};

      querySnapshot.docs.forEach(doc => {
        const data = doc.data();
        const evalDateStr = data.evalDate || data.date || '';
        
        // 평가일(evalDate)이 선택한 달(selectedMonth)로 시작하는지 확인
        if (evalDateStr.startsWith(selectedMonth)) {
          const inspectorId = data.inspectorId || 'unknown';
          const inspectorName = data.inspectorName || '알 수 없음(삭제된 평가사)';

          if (!dataMap[inspectorId]) {
            dataMap[inspectorId] = {
              inspectorId,
              inspectorName,
              count: 0,
              amount: 0,
            };
          }

          dataMap[inspectorId].count += 1;
          dataMap[inspectorId].amount += COMMISSION_PER_CASE;
        }
      });

      // 3. 배열로 변환 후 건수가 많은 순서대로 정렬
      const result = Object.values(dataMap).sort((a, b) => b.count - a.count);
      setSettlements(result);
    } catch (error) {
      console.error("정산 데이터 불러오기 실패:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSettlements();
  }, [selectedMonth]); // 월을 바꿀 때마다 다시 불러옵니다.

  // 전체 통계 계산
  const totalCases = settlements.reduce((sum, item) => sum + item.count, 0);
  const totalAmount = settlements.reduce((sum, item) => sum + item.amount, 0);

  return (
    <div className="min-h-screen bg-gray-100 p-4 md:p-8">
      <div className="max-w-4xl mx-auto">

        {/* 헤더 및 뒤로가기 */}
        <div className="flex justify-between items-center mb-8 bg-white p-5 rounded-2xl shadow-sm border border-gray-200">
          <div>
            <h1 className="text-2xl font-black text-gray-900 tracking-tight">💰 정산 관리 대시보드</h1>
            <p className="text-sm font-bold text-gray-500 mt-1">평가사별 진단 완료 건수 및 정산금을 확인합니다.</p>
          </div>
          <button 
            onClick={() => navigate('/admin')} 
            className="bg-gray-800 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-sm hover:bg-gray-900 transition-colors"
          >
            대시보드 메인으로
          </button>
        </div>

        {/* 월 선택기 및 요약 카드 */}
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-200 flex-1 flex flex-col justify-center">
            <label className="text-sm font-bold text-gray-500 mb-2">조회할 월(Month) 선택</label>
            <input 
              type="month" 
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="border border-gray-300 rounded-lg p-3 text-lg font-black text-gray-800 outline-none focus:border-blue-500"
            />
          </div>

          <div className="bg-blue-600 text-white p-5 rounded-2xl shadow-sm flex-1 flex flex-col justify-center">
            <p className="text-blue-100 font-bold text-sm mb-1">{selectedMonth}월 총 완료 건수</p>
            <p className="text-3xl font-black">{totalCases}건</p>
          </div>

          <div className="bg-green-600 text-white p-5 rounded-2xl shadow-sm flex-1 flex flex-col justify-center">
            <p className="text-green-100 font-bold text-sm mb-1">{selectedMonth}월 총 정산 예정액</p>
            <p className="text-3xl font-black">{totalAmount.toLocaleString()}원</p>
          </div>
        </div>

        {/* 정산 목록 테이블 */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50">
            <h2 className="text-lg font-black text-gray-800">평가사별 상세 정산 내역</h2>
            <button onClick={fetchSettlements} className="text-sm font-bold text-blue-600 hover:underline">
              🔄 새로고침
            </button>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-gray-50 text-gray-500 border-b border-gray-200">
                <tr>
                  <th className="p-4 font-bold">평가사 이름</th>
                  <th className="p-4 font-bold text-right">완료 건수</th>
                  <th className="p-4 font-bold text-right">건당 수수료</th>
                  <th className="p-4 font-bold text-right">정산 예정 금액</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {isLoading ? (
                  <tr><td colSpan="4" className="p-8 text-center font-bold text-gray-400">데이터를 집계하는 중입니다...</td></tr>
                ) : settlements.length === 0 ? (
                  <tr><td colSpan="4" className="p-8 text-center font-bold text-gray-400">해당 월에 완료된 진단이 없습니다.</td></tr>
                ) : (
                  settlements.map((item, index) => (
                    <tr key={index} className="hover:bg-gray-50 transition-colors">
                      <td className="p-4 font-black text-gray-800 text-base">
                        {item.inspectorName}
                      </td>
                      <td className="p-4 font-black text-blue-600 text-right text-base">
                        {item.count}건
                      </td>
                      <td className="p-4 font-bold text-gray-500 text-right">
                        {COMMISSION_PER_CASE.toLocaleString()}원
                      </td>
                      <td className="p-4 font-black text-green-600 text-right text-lg">
                        {item.amount.toLocaleString()}원
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
};

export default AdminSettlement;