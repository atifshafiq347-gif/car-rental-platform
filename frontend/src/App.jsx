import { lazy, Suspense } from "react";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { AuthProvider } from "./context/AuthContext";
import { I18nProvider } from "./context/I18nContext";
import { RealtimeProvider } from "./context/RealtimeContext";
import { ThemeProvider } from "./context/ThemeContext";
import PrivateRoute from "./routes/PrivateRoute";
import AdminRoute from "./routes/AdminRoute";
import OwnerRoute from "./routes/OwnerRoute";
import DriverRoute from "./routes/DriverRoute";
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import ScrollProgress from "./components/layout/ScrollProgress";
import Button from "./components/common/Button";
import Loader from "./components/common/Loader";

const Login = lazy(() => import("./pages/auth/Login"));
const OAuthCallback = lazy(() => import("./pages/auth/OAuthCallback"));
const Register = lazy(() => import("./pages/auth/Register"));
const ForgotPassword = lazy(() => import("./pages/auth/ForgotPassword"));
const Home = lazy(() => import("./pages/user/Home"));
const CarList = lazy(() => import("./pages/user/CarList"));
const CarDetail = lazy(() => import("./pages/user/CarDetail"));
const BookingPage = lazy(() => import("./pages/user/BookingPage"));
const MyBookings = lazy(() => import("./pages/user/MyBookings"));
const CancelBooking = lazy(() => import("./pages/user/CancelBooking"));
const PaymentPage = lazy(() => import("./pages/user/PaymentPage"));
const BookingReceipt = lazy(() => import("./pages/user/BookingReceipt"));
const MockPaymentPage = lazy(() => import("./pages/user/MockPaymentPage"));
const Profile = lazy(() => import("./pages/user/Profile"));
const ActiveTrip = lazy(() => import("./pages/user/ActiveTrip"));
const About = lazy(() => import("./pages/info/About"));
const Contact = lazy(() => import("./pages/info/Contact"));
const Safety = lazy(() => import("./pages/info/Safety"));
const Privacy = lazy(() => import("./pages/info/Privacy"));
const Terms = lazy(() => import("./pages/info/Terms"));
const Cookies = lazy(() => import("./pages/info/Cookies"));
const OwnerLayout = lazy(() => import("./pages/owner/OwnerLayout"));
const OwnerDashboard = lazy(() => import("./pages/owner/Dashboard"));
const AddCar = lazy(() => import("./pages/owner/AddCar"));
const MyCars = lazy(() => import("./pages/owner/MyCars"));
const EditCar = lazy(() => import("./pages/owner/EditCar"));
const BookingRequests = lazy(() => import("./pages/owner/BookingRequests"));
const Earnings = lazy(() => import("./pages/owner/Earnings"));
const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));
const AdminLogin = lazy(() => import("./pages/admin/AdminLogin"));
const AdminDashboard = lazy(() => import("./pages/admin/Dashboard"));
const AdminUsers = lazy(() => import("./pages/admin/Users"));
const AdminOwners = lazy(() => import("./pages/admin/Owners"));
const AdminCars = lazy(() => import("./pages/admin/Cars"));
const AdminBookings = lazy(() => import("./pages/admin/Bookings"));
const AdminReviews = lazy(() => import("./pages/admin/Reviews"));
const AdminReports = lazy(() => import("./pages/admin/Reports"));
const AdminDrivers = lazy(() => import("./pages/admin/AdminDrivers"));
const AdminDriverAssignments = lazy(() => import("./pages/admin/AdminDriverAssignments"));
const AdminLiveTrips = lazy(() => import("./pages/admin/AdminLiveTrips"));
const AdminComplaints = lazy(() => import("./pages/admin/AdminComplaints"));
const AdminServerStatus = lazy(() => import("./pages/admin/ServerStatus"));
const DriverLayout = lazy(() => import("./pages/driver/DriverLayout"));
const DriverOverview = lazy(() => import("./pages/driver/DriverOverview"));
const DriverAssignments = lazy(() => import("./pages/driver/DriverAssignments"));
const DriverActiveTrip = lazy(() => import("./pages/driver/DriverActiveTrip"));
const DriverLiveMap = lazy(() => import("./pages/driver/DriverLiveMap"));
const DriverMessages = lazy(() => import("./pages/driver/DriverMessages"));
const DriverEarnings = lazy(() => import("./pages/driver/DriverEarnings"));
const DriverTrips = lazy(() => import("./pages/driver/DriverTrips"));
const DriverReviews = lazy(() => import("./pages/driver/DriverReviews"));
const DriverNotifications = lazy(() => import("./pages/driver/DriverNotifications"));
const DriverProfile = lazy(() => import("./pages/driver/DriverProfile"));
const DriverDocuments = lazy(() => import("./pages/driver/DriverDocuments"));
const DriverSettings = lazy(() => import("./pages/driver/DriverSettings"));
const BecomeDriver = lazy(() => import("./pages/driver/BecomeDriver"));

function PlaceholderPage({ title, description = "This section will be built in a later phase." }) {
  return (
    <main className="relative flex min-h-[65vh] w-full items-center overflow-hidden bg-slate-50 px-4 py-16 dark:bg-slate-950">
      <div className="orb -left-20 top-10 h-64 w-64 bg-blue-300/50" />
      <div className="orb -right-16 bottom-0 h-72 w-72 bg-violet-300/40" />
      <div className="relative mx-auto max-w-lg rounded-[2rem] border border-slate-200/80 bg-white/90 p-10 text-center shadow-3d-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/85">
        <p className="bg-gradient-to-r from-blue-700 to-violet-600 bg-clip-text text-6xl font-black text-transparent">404</p>
        <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-950 dark:text-white">{title}</h1>
        <p className="mt-3 text-slate-600 dark:text-slate-400">{description}</p>
        <Link to="/" className="mt-6 inline-block"><Button variant="secondary">Back to home</Button></Link>
      </div>
    </main>
  );
}

function AppRoutes() {
  const location = useLocation();
  const isPanelRoute =
    location.pathname === "/admin" ||
    location.pathname.startsWith("/admin/") ||
    location.pathname === "/owner" ||
    location.pathname.startsWith("/owner/") ||
    location.pathname === "/driver" ||
    location.pathname.startsWith("/driver/");

  return <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
    {!isPanelRoute && <ScrollProgress />}
    {!isPanelRoute && <Navbar />}
    <Suspense fallback={<Loader fullScreen label="Loading page…" />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/cars" element={<CarList />} />
        <Route path="/cars/:id" element={<CarDetail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/auth/callback" element={<OAuthCallback />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/about" element={<About />} />
        <Route path="/safety" element={<Safety />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/cookies" element={<Cookies />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route element={<PrivateRoute />}>
          <Route path="/account" element={<Profile />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/my-bookings" element={<MyBookings />} />
          <Route path="/active-trip" element={<ActiveTrip />} />
          <Route path="/become-a-driver" element={<BecomeDriver />} />
          <Route path="/bookings/:bookingId" element={<BookingReceipt />} />
          <Route path="/booking/:carId" element={<BookingPage />} />
          <Route path="/payment/:bookingId" element={<PaymentPage />} />
          <Route path="/mock-payment/:bookingId" element={<MockPaymentPage />} />
          <Route path="/cancel-booking/:bookingId" element={<CancelBooking />} />
        </Route>
        <Route element={<OwnerRoute />}>
          <Route path="/owner" element={<OwnerLayout />}>
            <Route index element={<OwnerDashboard />} /><Route path="dashboard" element={<OwnerDashboard />} />
            <Route path="cars" element={<MyCars />} /><Route path="cars/new" element={<AddCar />} />
            <Route path="cars/:id/edit" element={<EditCar />} /><Route path="bookings" element={<BookingRequests />} /><Route path="earnings" element={<Earnings />} />
          </Route>
        </Route>
        <Route element={<DriverRoute />}>
          <Route path="/driver" element={<DriverLayout />}>
            <Route index element={<DriverOverview />} />
            <Route path="assignments" element={<DriverAssignments />} />
            <Route path="active-trip" element={<DriverActiveTrip />} />
            <Route path="map" element={<DriverLiveMap />} />
            <Route path="messages" element={<DriverMessages />} />
            <Route path="earnings" element={<DriverEarnings />} />
            <Route path="trips" element={<DriverTrips />} />
            <Route path="reviews" element={<DriverReviews />} />
            <Route path="notifications" element={<DriverNotifications />} />
            <Route path="profile" element={<DriverProfile />} />
            <Route path="documents" element={<DriverDocuments />} />
            <Route path="settings" element={<DriverSettings />} />
          </Route>
        </Route>
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} /><Route path="dashboard" element={<AdminDashboard />} />
            <Route path="users" element={<AdminUsers />} /><Route path="owners" element={<AdminOwners />} />
            <Route path="cars" element={<AdminCars />} /><Route path="bookings" element={<AdminBookings />} />
            <Route path="drivers" element={<AdminDrivers />} />
            <Route path="assignments" element={<AdminDriverAssignments />} />
            <Route path="live-trips" element={<AdminLiveTrips />} />
            <Route path="complaints" element={<AdminComplaints />} />
            <Route path="server" element={<AdminServerStatus />} />
            <Route path="reviews" element={<AdminReviews />} /><Route path="reports" element={<AdminReports />} />
          </Route>
        </Route>
        <Route path="*" element={<PlaceholderPage title="Page not found" description="We couldn't find the page you were looking for." />} />
      </Routes>
    </Suspense>
    {!isPanelRoute && <Footer />}
    <ToastContainer position="top-right" autoClose={3000} theme="colored" />
  </div>;
}

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <AuthProvider>
          <RealtimeProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </RealtimeProvider>
        </AuthProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
