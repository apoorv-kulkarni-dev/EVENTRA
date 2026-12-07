import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { EventsProvider } from './context/EventsContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';

// Pages
import UserHome from './pages/UserHome';
import UserBookings from './pages/UserBookings';
import UserProfile from './pages/UserProfile';
import ResetPassword from './pages/ResetPassword';
import PassVerifyPage from './pages/PassVerifyPage';
import OwnerLogin from './pages/OwnerLogin';
import OwnerDashboard from './pages/OwnerDashboard';

function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <EventsProvider>
          <BrowserRouter>
            <div className="app-layout">
              <Navbar />
              <main className="main-content">
                <Routes>
                  {/* User Panel Routes */}
                  <Route path="/" element={<UserHome />} />
                  <Route path="/bookings" element={<UserBookings />} />
                  <Route
                    path="/profile"
                    element={
                      <ProtectedRoute requiredRole="user">
                        <UserProfile />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  <Route path="/verify" element={<PassVerifyPage />} />
                  <Route path="/verify/:code" element={<PassVerifyPage />} />

                  {/* Owner Panel Routes */}
                  <Route path="/owner/login" element={<OwnerLogin />} />
                  <Route
                    path="/owner/dashboard"
                    element={
                      <ProtectedRoute requiredRole="owner">
                        <OwnerDashboard />
                      </ProtectedRoute>
                    }
                  />

                  {/* Fallback */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </main>
              <Footer />
            </div>
          </BrowserRouter>
        </EventsProvider>
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
