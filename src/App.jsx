import { Navigate, Routes, Route, useLocation } from 'react-router-dom'
import TopBar from './components/TopBar.jsx'
import BrandNav, { BrandNavPlaceholder } from './components/brand/BrandNav.jsx'
import BackBar, { backBarFor } from './components/brand/BackBar.jsx'
import { hasTabBar } from './components/brand/TabBar.jsx'
import { useAuth } from './lib/auth.jsx'
import { loginPath } from './lib/redirect.js'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import RequireAuth from './components/RequireAuth.jsx'
import Landing from './pages/Landing.jsx'
import FindOpportunities from './pages/FindOpportunities.jsx'
import JobDetails from './pages/JobDetails.jsx'
import Login from './pages/Login.jsx'
import AuthCallback from './pages/AuthCallback.jsx'
import Terms from './pages/Terms.jsx'
import Privacy from './pages/Privacy.jsx'
import Profile from './pages/Profile.jsx'
import Notifications from './pages/Notifications.jsx'
import Chat from './pages/Chat.jsx'
import Welcome from './pages/Welcome.jsx'
import RecruiterProfile from './pages/recruiter/RecruiterProfile.jsx'
import MyJobs from './pages/recruiter/MyJobs.jsx'
import PostJob from './pages/recruiter/PostJob.jsx'
import FindTalent from './pages/recruiter/FindTalent.jsx'
import JobApplicants from './pages/recruiter/JobApplicants.jsx'
import CandidateProfile from './pages/recruiter/CandidateProfile.jsx'
import RecruiterPublicProfile from './pages/RecruiterPublicProfile.jsx'
import NotFound from './pages/NotFound.jsx'

export default function App() {
  const { pathname, search } = useLocation()
  const { user, role, loading } = useAuth()
  // The landing page has its own nav and full-width bands, so it skips the top bar and the content column.
  const isLanding = pathname === '/'
  // The sign-in page fills the whole screen, with no nav at all.
  const isLogin = pathname === '/login'
  // Find opportunities, job details, the profile and recruiter pages are full width too, with the brand nav for logged-out visitors.
  const isBrandPage =
    pathname === '/find' ||
    pathname === '/profile' ||
    pathname === '/recruiter/onboarding' ||
    pathname === '/recruiter/profile' ||
    pathname === '/recruiter/jobs' || pathname === '/recruiter/jobs/new' || pathname === '/recruiter/talent' || /^\/recruiter\/jobs\/[^/]+\/edit$/.test(pathname) ||
    /^\/recruiter\/jobs\/[^/]+\/applicants$/.test(pathname) ||
    /^\/(jobs|recruiters)\/[^/]+$/.test(pathname) ||
    /^\/recruiter\/candidates\/[^/]+$/.test(pathname) ||
    pathname === '/notifications' ||
    /^\/chat(\/[^/]+)?$/.test(pathname)

  // Keyed by path so moving to another page clears a previous crash. All of /chat
  // shares one key, so switching chats doesn't rebuild the chat list.
  const routes = (
    <ErrorBoundary key={pathname.startsWith('/chat') ? '/chat' : pathname}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/find" element={<FindOpportunities />} />
        <Route path="/jobs/:id" element={<JobDetails />} />
        <Route path="/recruiters/:id" element={<RecruiterPublicProfile />} />
        <Route path="/login" element={<Login />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        {/* Old email/password page: now Google sign-in. */}
        <Route path="/sign-in" element={<Navigate to={`/login${search}`} replace />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/welcome" element={<RequireAuth allowNoRole><Welcome /></RequireAuth>} />
        <Route path="/profile" element={<RequireAuth role="applicant"><Profile /></RequireAuth>} />
        <Route path="/notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
        <Route path="/chat" element={<RequireAuth><Chat /></RequireAuth>} />
        <Route path="/chat/:conversationId" element={<RequireAuth><Chat /></RequireAuth>} />
        {/* Recruiter side: recruiters only; posting, applicants and talent need a finished profile. */}
        <Route path="/recruiter/onboarding" element={<RequireAuth role="recruiter"><RecruiterProfile onboarding /></RequireAuth>} />
        <Route path="/recruiter/profile" element={<RequireAuth role="recruiter"><RecruiterProfile /></RequireAuth>} />
        <Route path="/recruiter/jobs" element={<RequireAuth role="recruiter" needsRecruiterProfile><MyJobs /></RequireAuth>} />
        <Route path="/recruiter/jobs/new" element={<RequireAuth role="recruiter" needsRecruiterProfile><PostJob /></RequireAuth>} />
        <Route path="/recruiter/jobs/:id/edit" element={<RequireAuth role="recruiter" needsRecruiterProfile><PostJob /></RequireAuth>} />
        <Route path="/recruiter/jobs/:id/applicants" element={<RequireAuth role="recruiter" needsRecruiterProfile><JobApplicants /></RequireAuth>} />
        <Route path="/recruiter/candidates/:userId" element={<RequireAuth role="recruiter" needsRecruiterProfile><CandidateProfile /></RequireAuth>} />
        <Route path="/recruiter/talent" element={<RequireAuth role="recruiter" needsRecruiterProfile><FindTalent /></RequireAuth>} />
        <Route path="/recruiter/*" element={<RequireAuth role="recruiter"><NotFound /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </ErrorBoundary>
  )

  const backBar = backBarFor(pathname)
  // Room under the page on phones, so the fixed tab bar never covers the last item.
  const tabBar = user && role && !isLanding && !isLogin && hasTabBar(pathname)

  return (
    <div className={`min-h-screen text-ink ${isBrandPage ? 'bg-brand-bg' : 'bg-page'} ${tabBar ? 'pb-[var(--tab-bar)] md:pb-0' : ''}`}>
      {isBrandPage ? (
        loading ? (
          <>
            {backBar && <BackBar {...backBar} />}
            <div className={backBar ? 'hidden md:block' : ''}>
              <BrandNavPlaceholder />
            </div>
          </>
        ) : user ? (
          <TopBar />
        ) : (
          <>
            {backBar && <BackBar {...backBar} />}
            <div className={backBar ? 'hidden md:contents' : 'contents'}>
              <BrandNav ctaLabel="Sign up" ctaTo={loginPath(pathname, 'join')} />
            </div>
          </>
        )
      ) : (
        !isLanding && !isLogin && <TopBar />
      )}
      {isLanding || isLogin || isBrandPage ? routes : <main className="mx-auto w-full max-w-content px-4 py-8 md:px-6 md:py-10">{routes}</main>}
    </div>
  )
}
