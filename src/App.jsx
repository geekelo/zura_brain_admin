import { Navigate, Route, Routes } from "react-router-dom";
import { getAdminCode } from "./api";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Overview from "./pages/Overview";
import Clients from "./pages/Clients";
import Sessions from "./pages/Sessions";
import Payments from "./pages/Payments";
import Comments from "./pages/Comments";
import AdminNotes from "./pages/AdminNotes";
import Disputes from "./pages/Disputes";
import Therapists from "./pages/Therapists";
import Account from "./pages/Account";

function RequireAdmin() {
  if (!getAdminCode()) return <Navigate to="/login" replace />;
  return <Layout />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAdmin />}>
        <Route index element={<Overview />} />
        <Route path="clients" element={<Clients />} />
        <Route path="clients/:phone" element={<Clients />} />
        <Route path="sessions" element={<Sessions />} />
        <Route path="sessions/:code" element={<Sessions />} />
        <Route path="payments" element={<Payments />} />
        <Route path="comments" element={<Comments />} />
        <Route path="notes" element={<AdminNotes />} />
        <Route path="disputes" element={<Disputes />} />
        <Route path="therapists" element={<Therapists />} />
        <Route path="therapists/:code" element={<Therapists />} />
        <Route path="accounts/:account" element={<Account />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
