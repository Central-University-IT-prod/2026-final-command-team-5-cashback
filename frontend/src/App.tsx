import {
  BrowserRouter,
  Route,
  Routes,
  Navigate,
  useLocation,
} from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AuthProvider } from "./contexts/AuthContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import ClientLoginPage from "./pages/ClientLoginPage";
import AdminLoginPage from "./pages/AdminLoginPage";
import ClientDashboard from "./pages/client/ClientDashboard";
import ClientSelect from "./pages/client/ClientSelect";
import ClientProgress from "./pages/client/ClientProgress";
import { ClientMLStats } from "./pages/client/ClientMLStats";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminCategories from "./pages/admin/AdminCategories";
import AdminCategoryCreate from "./pages/admin/AdminCategoryCreate";
import AdminCategoryDetail from "./pages/admin/AdminCategoryDetail";
import AdminPeriods from "./pages/admin/AdminPeriods";
import AdminAnalytics from "./pages/admin/AdminAnalytics";
import { Toaster } from "./components/ui/sonner";
import { pageTransition } from "./lib/motion";
import { BackgroundRippleEffect } from "./components/background/BackgroundRippleEffect";

function AppRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        variants={pageTransition}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        <Routes location={location}>
          <Route path="/login" element={<ClientLoginPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/client" element={<ProtectedRoute role="client"><ClientDashboard /></ProtectedRoute>} />
          <Route path="/client/select" element={<ProtectedRoute role="client"><ClientSelect /></ProtectedRoute>} />
          <Route path="/client/progress" element={<ProtectedRoute role="client"><ClientProgress /></ProtectedRoute>} />
          <Route path="/client/ml-stats" element={<ProtectedRoute role="client"><ClientMLStats /></ProtectedRoute>} />
          <Route path="/admin" element={<ProtectedRoute role="admin"><AdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/categories" element={<ProtectedRoute role="admin"><AdminCategories /></ProtectedRoute>} />
          <Route path="/admin/categories/new" element={<ProtectedRoute role="admin"><AdminCategoryCreate /></ProtectedRoute>} />
          <Route path="/admin/categories/:id" element={<ProtectedRoute role="admin"><AdminCategoryDetail /></ProtectedRoute>} />
          <Route path="/admin/periods" element={<ProtectedRoute role="admin"><AdminPeriods /></ProtectedRoute>} />
          <Route path="/admin/analytics" element={<ProtectedRoute role="admin"><AdminAnalytics /></ProtectedRoute>} />
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

const App = () => (
  <ThemeProvider>
    <AuthProvider>
      <BrowserRouter
        future={{
          v7_relativeSplatPath: true,
          v7_startTransition: true,
        }}
      >
        <BackgroundRippleEffect />
        <div className="relative z-10">
          <AppRoutes />
        </div>
      </BrowserRouter>
      <Toaster />
    </AuthProvider>
  </ThemeProvider>
);

export default App;
