import React, { useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Machines from './pages/Machines';
import SensorData from './pages/SensorData';
import Predictions from './pages/Predictions';
import MaintenanceHistory from './pages/MaintenanceHistory';
import Alerts from './pages/Alerts';
import Settings from './pages/Settings';
import MachineDetails from './pages/MachineDetails';
import Reports from './pages/Reports';

function App() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Fixed sidebar (desktop) + slide-in drawer (mobile/tablet) */}
      <Sidebar mobileOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />

      {/* Content column is offset by the fixed sidebar on large screens so only
          this column scrolls while the sidebar stays put. */}
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <Navbar onMenuClick={() => setMobileNavOpen(true)} />
        <main className="p-4 sm:p-6 flex-1">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/machines" element={<Machines />} />
            <Route path="/sensors" element={<SensorData />} />
            <Route path="/predictions" element={<Predictions />} />
            <Route path="/maintenance-history" element={<MaintenanceHistory />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/machine/:id" element={<MachineDetails />} />
            <Route path="/reports" element={<Reports />} />
            {/* Unknown routes fall back to the dashboard — no dead links. */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default App;
