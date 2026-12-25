import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ToastProvider } from "./components/Toast";
import { Navbar } from "./components/Navbar";
import { OrderPage } from "./pages/OrderPage";
import { TrackPage } from "./pages/TrackPage";
import { AdminPage } from "./pages/AdminPage";

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <div className="min-h-screen bg-kertas text-pandan">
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
    </BrowserRouter>
  );
}

export default App;
