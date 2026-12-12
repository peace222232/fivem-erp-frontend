import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import MainLayout from './layouts/MainLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import ComingSoon from './pages/ComingSoon';
import ClientMaster from './pages/masters/ClientMaster';
import ConsigneeMaster from './pages/masters/ConsigneeMaster';
import VesselMaster from './pages/masters/VesselMaster';
import SalesPricingMaster from './pages/masters/SalesPricingMaster';
import PortMaster from './pages/masters/PortMaster';
import AgentMaster from './pages/masters/AgentMaster';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/masters" element={<Navigate to="/masters/clients" replace />} />
          <Route path="/masters/clients" element={<ClientMaster />} />
          <Route path="/masters/consignees" element={<ConsigneeMaster />} />
          <Route path="/masters/vessels" element={<VesselMaster />} />
          <Route path="/masters/sales-pricing" element={<SalesPricingMaster />} />
          <Route path="/masters/ports" element={<PortMaster />} />
          <Route path="/masters/agents" element={<AgentMaster />} />
          <Route path="/bookings" element={<ComingSoon title="Bookings" />} />
          <Route path="/bill-of-lading" element={<ComingSoon title="Bill of Lading" />} />
          <Route path="/quotations" element={<ComingSoon title="Quotations" />} />
          <Route path="/invoices" element={<ComingSoon title="Invoices" />} />
          <Route path="/employees" element={<ComingSoon title="Employees" />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
