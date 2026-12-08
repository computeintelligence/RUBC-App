import { QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/AuthContext";
import WelcomePage from "@/routes/index";
import AuthedLayout from "@/routes/_authed";
import BiblePage from "@/routes/_authed/bible";
import EventsPage from "@/routes/_authed/events";
import GivePage from "@/routes/_authed/give";
import GivingHistory from "@/routes/_authed/giving-history";
import MemberHome from "@/routes/_authed/home";
import LibraryReader from "@/routes/_authed/library.$itemId";
import LibraryPage from "@/routes/_authed/library.index";
import CcelReader from "@/routes/_authed/library.read.$bookId";
import MorePage from "@/routes/_authed/more";
import NoteDetail from "@/routes/_authed/notes.$noteId";
import NotesPage from "@/routes/_authed/notes.index";
import RecordNote from "@/routes/_authed/notes.record";
import OnboardingPage from "@/routes/_authed/onboarding";
import ProfilePage from "@/routes/_authed/profile";
import WatchPage from "@/routes/_authed/watch";
import AdminLayout from "@/routes/admin";
import AdminEvents from "@/routes/admin.events";
import AdminFinance from "@/routes/admin.finance";
import AdminHero from "@/routes/admin.hero";
import AdminDashboard from "@/routes/admin.index";
import AdminLibrary from "@/routes/admin.library";
import AdminMedia from "@/routes/admin.media";
import AdminMembers from "@/routes/admin.members";
import AdminMore from "@/routes/admin.more";
import AdminNotifications from "@/routes/admin.notifications";
import ForgotPasswordPage from "@/routes/forgot-password";
import MfaPage from "@/routes/mfa";
import RegisterPage from "@/routes/register";
import ResetPasswordPage from "@/routes/reset-password";
import { NotFound } from "@/components/NotFound";
import { createQueryClient } from "@/lib/query-client";

const queryClient = createQueryClient();

function RootProviders() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<WelcomePage />} />
        {/* The welcome page is the only sign-in screen; old /login links land there. */}
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/mfa" element={<MfaPage />} />
        <Route path="/portal" element={<Navigate to="/" replace />} />
        <Route path="/library/study-bible" element={<Navigate to="/bible" replace />} />

        <Route element={<AuthedLayout />}>
          <Route path="home" element={<MemberHome />} />
          <Route path="bible" element={<BiblePage />} />
          <Route path="events" element={<EventsPage />} />
          <Route path="give" element={<GivePage />} />
          <Route path="giving-history" element={<GivingHistory />} />
          <Route path="library" element={<LibraryPage />} />
          <Route path="library/read/:bookId" element={<CcelReader />} />
          <Route path="library/:itemId" element={<LibraryReader />} />
          <Route path="more" element={<MorePage />} />
          <Route path="notes" element={<NotesPage />} />
          <Route path="notes/record" element={<RecordNote />} />
          <Route path="notes/:noteId" element={<NoteDetail />} />
          <Route path="onboarding" element={<OnboardingPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="watch" element={<WatchPage />} />
        </Route>

        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="events" element={<AdminEvents />} />
          <Route path="finance" element={<AdminFinance />} />
          <Route path="hero" element={<AdminHero />} />
          <Route path="library" element={<AdminLibrary />} />
          <Route path="media" element={<AdminMedia />} />
          <Route path="members" element={<AdminMembers />} />
          <Route path="more" element={<AdminMore />} />
          <Route path="notifications" element={<AdminNotifications />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
      <Toaster />
    </AuthProvider>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <HashRouter>
        <RootProviders />
      </HashRouter>
    </QueryClientProvider>
  );
}
