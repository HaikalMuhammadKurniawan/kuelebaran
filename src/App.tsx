import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ToastProvider } from "./components/Toast";
import { Navbar } from "./components/Navbar";
import { OrderPage } from "./pages/OrderPage";
import { TrackPage } from "./pages/TrackPage";
import { AdminPage } from "./pages/AdminPage";

const EASE = [0.23, 1, 0.32, 1] as const;

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.22, ease: EASE }}
      >
        <Routes location={location}>
          <Route path="/" element={<OrderPage />} />
          <Route path="/index.html" element={<OrderPage />} />
          <Route path="/lacak" element={<TrackPage />} />
          <Route path="/lacak.html" element={<TrackPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin.html" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <div className="min-h-screen bg-bone text-ink">
            <Navbar />
            <main>
              <AnimatedRoutes />
            </main>
          </div>
        </ToastProvider>
      </MotionConfig>
    </BrowserRouter>
  );
}

export default App;
