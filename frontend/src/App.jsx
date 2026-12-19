
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { AuthProvider } from "./context/AuthContext";
import Navbar from "./components/Navbar";
import ParticipantLayout from "./components/ParticipantLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Events from "./pages/Events";
import EventDetails from "./pages/EventDetails";
import ParticipantDashboard from "./pages/ParticipantDashboard";
import MyRegistrations from "./pages/MyRegistrations";
import MyTeams from "./pages/MyTeams";
import Invitations from "./pages/Invitations";
import Notifications from "./pages/Notifications";
import MyProfile from "./pages/MyProfile";
import OrganizerDashboard from "./pages/OrganizerDashboard";
import ManageEvents from "./pages/ManageEvents";
import AdminDashboard from "./pages/AdminDashboard";
import Users from "./pages/Users";
import JudgeIdentity from "./pages/JudgeIdentity";

const rolePath = {
  Admin: "/admin",
  Organizer: "/organizer",
  Participant: "/participant",
  Judge: "/judge"
};

function RoleRedirect() {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) return null;

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Navigate to={rolePath[user.role] || "/"} replace />;
}

function AppRoutes() {
  const { user } = useAuth();
  const location = useLocation();
  const participantArea = user?.role === "Participant" && (
    location.pathname === "/profile" ||
    location.pathname === "/participant" ||
    location.pathname.startsWith("/participant/")
  );

  return (
    <>
      {!participantArea && <Navbar />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/events" element={<Events />} />
        <Route path="/events/:id" element={<EventDetails />} />
        <Route path="/redirect" element={<RoleRedirect />} />
        <Route element={<ProtectedRoute roles={["Participant"]}><ParticipantLayout /></ProtectedRoute>}>
          <Route path="/participant" element={<ParticipantDashboard />} />
          <Route path="/profile" element={<MyProfile />} />
          <Route path="/participant/registrations" element={<MyRegistrations />} />
          <Route path="/participant/teams" element={<MyTeams />} />
          <Route path="/participant/invitations" element={<Invitations />} />
          <Route path="/participant/notifications" element={<Notifications />} />
        </Route>
        <Route
          path="/organizer"
          element={
            <ProtectedRoute roles={["Organizer"]}>
              <OrganizerDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/organizer/manage"
          element={
            <ProtectedRoute roles={["Organizer"]}>
              <ManageEvents />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={["Admin"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/users"
          element={
            <ProtectedRoute roles={["Admin"]}>
              <Users />
            </ProtectedRoute>
          }
        />
        <Route
          path="/judge"
          element={
            <ProtectedRoute roles={["Judge"]}>
              <JudgeIdentity />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

export default App;
