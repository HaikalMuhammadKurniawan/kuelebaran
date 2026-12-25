import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { ToastProvider } from "./components/Toast";
import { Navbar } from "./components/Navbar";
import { OrderPage } from "./pages/OrderPage";
import { TrackPage } from "./pages/TrackPage";
import { AdminPage } from "./pages/AdminPage";

export function App() {
  return (
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <div className="min-h-screen bg-bone text-ink">
            <Navbar />
            <main>
              <Routes>
                <Route path="/" element={<OrderPage />} />
                <Route path="/index.html" element={<OrderPage />} />
                <Route path="/lacak" element={<TrackPage />} />
                <Route path="/lacak.html" element={<TrackPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/admin.html" element={<AdminPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
          </div>
        </ToastProvider>
      </MotionConfig>
    </BrowserRouter>
  );
}

export default App;
