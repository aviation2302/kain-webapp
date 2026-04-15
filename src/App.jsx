import React, { useState, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
import Layout from "./components/Layout";

// 파이어베이스 관련
import { auth, db } from "./firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

// 일반 페이지
import Login from "./pages/Login";
import CustomerReserve from "./pages/CustomerReserve";
import CustomerManage from "./pages/CustomerManage";
import CustomerReport from "./pages/CustomerReport";
import CustomerReportDetail from "./pages/CustomerReportDetail";
import InspectorSearch from "./pages/InspectorSearch";
import VehicleMarker from "./pages/VehicleMarker";
import InspectorAssigned from "./pages/InspectorAssigned";
import InspectorCompleted from "./pages/InspectorCompleted";
import SubscriptionWrapper from "./pages/SubscriptionWrapper";
import AdminSettings from "./pages/AdminSettings";
import CustomerRegister from "./pages/CustomerRegister";
import InspectorRegister from "./pages/InspectorRegister"; // 🔥 [추가] 진단평가사 가입 페이지

// 관리자 페이지
import AdminDashboard from './pages/AdminDashboard';
import AdminUsers from './pages/AdminUsers';
import AdminSettlement from './pages/AdminSettlement'; 
// 🔥 추가된 관리자용 도면 좌표 맵핑 페이지
import RegionMapper from './pages/RegionMapper';

// 🔐 보안 경비원 컴포넌트
const RequireAdmin = ({ role, isAuthLoading, children }) => {
  const location = useLocation();
  useEffect(() => {
    const isAdminPath = location.pathname.startsWith('/admin');
    if (!isAuthLoading && isAdminPath && auth.currentUser && role !== "admin" && role !== "manager") {
      alert("접근 권한이 없습니다. 관리자 계정만 접근 가능합니다.");
    }
  }, [role, isAuthLoading, location.pathname]);

  if (isAuthLoading) return null;
  if (!auth.currentUser || (role !== "admin" && role !== "manager")) {
    return <Navigate to="/login" replace />; 
  }
  return children;
};

function App() {
  const [role, setRole] = useState("customer");
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // 🛡️ 보안 엔진 1: 45분 무반응 시 자동 로그아웃
  useEffect(() => {
    let timeoutId;

    const handleAutoLogout = async () => {
      if (auth.currentUser) {
        try {
          await signOut(auth);
          alert("보안을 위해 45분 동안 활동이 없어 자동 로그아웃 되었습니다.");
          window.location.href = "/login"; 
        } catch (error) {
          console.error("자동 로그아웃 에러:", error);
        }
      }
    };

    const resetTimer = () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(handleAutoLogout, 2700000); // 45분 = 2,700,000ms
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach(event => window.addEventListener(event, resetTimer));
    resetTimer();

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      events.forEach(event => window.removeEventListener(event, resetTimer));
    };
  }, []);

  // 🛡️ 보안 엔진 2: 우클릭, 개발자 도구(F12), 소스보기(Ctrl+U) 완벽 차단
  useEffect(() => {
    // 1. 마우스 우클릭 방지
    const preventContextMenu = (e) => e.preventDefault();
    window.addEventListener("contextmenu", preventContextMenu);

    // 2. 키보드 단축키 방지
    const preventDevTools = (e) => {
      if (
        e.keyCode === 123 || // F12 차단
        (e.ctrlKey && e.shiftKey && (e.keyCode === 73 || e.keyCode === 74)) || // Ctrl+Shift+I / J 차단 (개발자 도구)
        (e.ctrlKey && e.keyCode === 85) // Ctrl+U 차단 (소스 보기)
      ) {
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", preventDevTools);

    return () => {
      window.removeEventListener("contextmenu", preventContextMenu);
      window.removeEventListener("keydown", preventDevTools);
    };
  }, []);

  // 사용자 권한 확인 로직
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const customerRef = doc(db, "customers", user.uid);
          const customerSnap = await getDoc(customerRef);
          if (customerSnap.exists()) {
            const data = customerSnap.data();
            setRole(data.role || "customer");
          } else {
            setRole("customer");
          }
        } catch (error) {
          console.error("역할 확인 중 오류:", error);
          setRole("customer");
        }
      } else {
        setRole("customer");
      }
      setIsAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (isAuthLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 text-blue-600 font-bold">
        사용자 정보를 확인 중입니다...
      </div>
    );
  }

  return (
    <Router>
      <Layout role={role}>
        <Routes>
          <Route path="/" element={role === 'customer' && auth.currentUser ? <Navigate to="/reserve" replace /> : <Login />} />
          <Route path="/login" element={<Login />} />
          
          <Route path="/register" element={<CustomerRegister />} />
          {/* 🔥 [추가] 평가사 전용 회원가입 */}
          <Route path="/inspector-register" element={<InspectorRegister />} /> 

          <Route path="/customer/dashboard" element={<Navigate to="/reserve" replace />} />
          
          <Route path="/reserve" element={<CustomerReserve />} />
          <Route path="/manage" element={<CustomerManage />} />
          <Route path="/report" element={<CustomerReport />} />
          <Route path="/customer/report/:id" element={<CustomerReportDetail />} />

          <Route path="/inspector/search" element={<SubscriptionWrapper><InspectorSearch /></SubscriptionWrapper>} />
          <Route path="/inspector/assigned" element={<SubscriptionWrapper><InspectorAssigned /></SubscriptionWrapper>} />
          <Route path="/inspector/mark" element={<SubscriptionWrapper><VehicleMarker /></SubscriptionWrapper>} />
          <Route path="/inspector/completed" element={<SubscriptionWrapper><InspectorCompleted /></SubscriptionWrapper>} />

          {/* 관리자 메뉴 */}
          <Route path="/admin/settings" element={<RequireAdmin role={role} isAuthLoading={isAuthLoading}><AdminSettings /></RequireAdmin>} />
          <Route path="/admin" element={<RequireAdmin role={role} isAuthLoading={isAuthLoading}><AdminDashboard /></RequireAdmin>} />
          <Route path="/admin/users" element={<RequireAdmin role={role} isAuthLoading={isAuthLoading}><AdminUsers /></RequireAdmin>} />
          <Route path="/admin/settlement" element={<RequireAdmin role={role} isAuthLoading={isAuthLoading}><AdminSettlement /></RequireAdmin>} />
          
          {/* 🔥 추가된 좌표 맵퍼 라우트 (수퍼관리자만 접근 가능) */}
          <Route path="/admin/regions" element={<RequireAdmin role={role} isAuthLoading={isAuthLoading}><RegionMapper /></RequireAdmin>} />
          
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Layout>
    </Router>
  );
}

export default App;