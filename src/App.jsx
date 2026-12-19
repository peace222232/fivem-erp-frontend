import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import MainLayout from './layouts/MainLayout';
import Login from './pages/Login';
import SelectBranch from './pages/SelectBranch';
import Privacy from './pages/Privacy';
import Dashboard from './pages/Dashboard';
import ComingSoon from './pages/ComingSoon';
import ClientMaster from './pages/masters/ClientMaster';
import ConsigneeMaster from './pages/masters/ConsigneeMaster';
import VesselMaster from './pages/masters/VesselMaster';
import SalesPricingMaster from './pages/masters/SalesPricingMaster';
import PortMaster from './pages/masters/PortMaster';
import AgentMaster from './pages/masters/AgentMaster';
import CarrierMaster from './pages/masters/CarrierMaster';
import DepotMaster from './pages/masters/DepotMaster';
import ContainerMaster from './pages/masters/ContainerMaster';
import IncomeMaster from './pages/masters/IncomeMaster';
import ExchangeRateMaster from './pages/masters/ExchangeRateMaster';
import Employees from './pages/employees/Employees';
import Backups from './pages/backups/Backups';
import BookingSearch from './pages/export/BookingSearch';
import BookingForm from './pages/export/BookingForm';
import ContainerDepotOut from './pages/export/ContainerDepotOut';
import BookingOverview from './pages/export/BookingOverview';
import ContainerPortIn from './pages/export/ContainerPortIn';
import VesselSailing from './pages/export/VesselSailing';
import TsVesselArrived from './pages/transhipment/TsVesselArrived';
import TsVesselSailing from './pages/transhipment/TsVesselSailing';
import SplitMergeBl from './pages/bl/SplitMergeBl';
import BlSearch from './pages/bl/BlSearch';
import BlForm from './pages/bl/BlForm';
import SwitchBlSearch from './pages/bl/SwitchBlSearch';
import SwitchBlForm from './pages/bl/SwitchBlForm';
import ExportInvoice from './pages/billing/ExportInvoice';
import ImportInvoice from './pages/billing/ImportInvoice';
import SwitchInvoice from './pages/billing/SwitchInvoice';
import IncomeSummary from './pages/reports/IncomeSummary';
import BookingReport from './pages/reports/BookingReport';
import InventoryReport from './pages/reports/InventoryReport';
import ImportBlList from './pages/import/ImportBlList';
import ImportBlView from './pages/import/ImportBlView';
import CargoArrivalNotice from './pages/import/CargoArrivalNotice';
import VesselArrived from './pages/import/VesselArrived';
import ImportDo from './pages/import/ImportDo';
import DepotIn from './pages/import/DepotIn';
import ImportDetention from './pages/billing/ImportDetention';

// A fresh form each time the page is opened (ADD NEW BOOKING while already on a new booking resets it).
function BookingFormPage() {
  const { key } = useLocation();
  return <BookingForm key={key} />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route element={<ProtectedRoute needBranch={false} />}>
        <Route path="/select-branch" element={<SelectBranch />} />
      </Route>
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
          <Route path="/masters/carriers" element={<CarrierMaster />} />
          <Route path="/masters/depots" element={<DepotMaster />} />
          <Route path="/masters/containers" element={<ContainerMaster />} />
          <Route path="/masters/income" element={<IncomeMaster />} />
          <Route path="/masters/exchange-rates" element={<ExchangeRateMaster />} />
          <Route path="/export" element={<Navigate to="/export/booking-shipment" replace />} />
          <Route path="/export/booking-shipment" element={<BookingSearch />} />
          <Route path="/export/booking-shipment/new" element={<BookingFormPage />} />
          <Route path="/export/booking-shipment/:id/view" element={<BookingOverview />} />
          <Route path="/export/booking-shipment/:id" element={<BookingFormPage />} />
          <Route path="/export/container-depot-out" element={<ContainerDepotOut />} />
          <Route path="/export/container-port-in" element={<ContainerPortIn />} />
          <Route path="/export/vessel-sailing" element={<VesselSailing />} />
          <Route path="/transhipment" element={<Navigate to="/transhipment/vessel-arrived" replace />} />
          <Route path="/transhipment/vessel-arrived" element={<TsVesselArrived />} />
          <Route path="/transhipment/vessel-sailing" element={<TsVesselSailing />} />
          <Route path="/bookings" element={<Navigate to="/export/booking-shipment" replace />} />
          <Route path="/bill-of-lading" element={<Navigate to="/bill-of-lading/bl" replace />} />
          <Route path="/bill-of-lading/split-merge" element={<SplitMergeBl />} />
          <Route path="/bill-of-lading/bl" element={<BlSearch />} />
          <Route path="/bill-of-lading/bl/:id" element={<BlForm />} />
          <Route path="/bill-of-lading/switch-bl" element={<SwitchBlSearch />} />
          <Route path="/bill-of-lading/switch-bl/:id" element={<SwitchBlForm />} />
          <Route path="/quotations" element={<ComingSoon title="Quotations" />} />
          <Route path="/bill-process/export-invoice" element={<ExportInvoice />} />
          <Route path="/bill-process/import-invoice" element={<ImportInvoice />} />
          <Route path="/bill-process/switch-invoice" element={<SwitchInvoice />} />
          <Route path="/reports/income-summary" element={<IncomeSummary />} />
          <Route path="/reports/booking-report" element={<BookingReport />} />
          <Route path="/reports/inventory-report" element={<InventoryReport />} />
          <Route path="/bill-process/import-detention" element={<ImportDetention />} />
          <Route path="/import" element={<Navigate to="/import/bl" replace />} />
          <Route path="/import/bl" element={<ImportBlList />} />
          <Route path="/import/bl/:from/:id" element={<ImportBlView />} />
          <Route path="/import/cargo-arrival-notice" element={<CargoArrivalNotice />} />
          <Route path="/import/vessel-arrived" element={<VesselArrived />} />
          <Route path="/import/do" element={<ImportDo />} />
          <Route path="/import/depot-in" element={<DepotIn />} />
          <Route path="/invoices" element={<Navigate to="/bill-process/export-invoice" replace />} />
          <Route path="/employees" element={<Employees />} />
          <Route path="/backups" element={<Backups />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
