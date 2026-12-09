import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import Header from '../components/common/Header';
import Sidebar from '../components/common/Sidebar';
import RecentBlogs from '../components/blog/RecentBlogs';
import SEOHead from '../components/seo/SEOHead';
import { OnboardingProvider } from '../context/OnboardingContext';
import AssistantWidget from '../components/assistant/AssistantWidget';
import SupportMenu from '../components/feedback/SupportMenu';
import WelcomeTour from '../components/onboarding/WelcomeTour';
import OnboardingChecklistCard from '../components/onboarding/OnboardingChecklistCard';
import IncompleteProfileBanner from '../components/onboarding/IncompleteProfileBanner';
import InstallPrompt from '../components/pwa/InstallPrompt';
import PushPrompt from '../components/notifications/PushPrompt';
import { listenForResubscribe } from '../utils/push';
import AdminPageGate from '../components/admin/AdminPageGate';

// Each portal's home screen shows the full checklist card; every other page shows the slim banner.
const DASHBOARD_PATH = /^\/(candidate\/?|company\/dashboard\/?|college\/dashboard\/?|employee\/?)$/;

const DashboardLayoutInner = () => {
  const { pathname } = useLocation();
  const isDashboardHome = DASHBOARD_PATH.test(pathname);
  const showOnboarding = !pathname.startsWith('/admin') && !pathname.startsWith('/subadmin') && !pathname.includes('/messages');
  const showBlogRecommendations = !pathname.startsWith('/admin') && !pathname.includes('/messages');

  // If the push service rotates this device's subscription, the worker tells us and we re-save it.
  React.useEffect(() => listenForResubscribe(), []);

  const [isCollapsed, setIsCollapsed] = React.useState(() => {
    return localStorage.getItem('sidebar-collapsed') === 'true';
  });

  const [isMobileOpen, setIsMobileOpen] = React.useState(false);

  const toggleSidebar = () => {
    setIsCollapsed(prev => {
      const next = !prev;
      localStorage.setItem('sidebar-collapsed', String(next));
      return next;
    });
  };

  // Close mobile sidebar on page navigation
  React.useEffect(() => {
    setIsMobileOpen(false);
  }, [pathname]);

  // Prevent body scroll when mobile sidebar is open
  React.useEffect(() => {
    if (isMobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileOpen]);

  return (
    // --sidebar-w lets the floating Help / Feedback buttons sit just right of the sidebar on desktop.
    <div className="min-h-screen bg-[#f4faf7] flex flex-row font-sans" style={{ '--sidebar-w': isCollapsed ? '68px' : '260px' }}>
      <SEOHead title="Dashboard | Velaivaaipu" description="Your private Velaivaaipu account dashboard." robots="noindex, nofollow" />
      
      {/* Mobile Drawer Sidebar */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          {/* Backdrop overlay */}
          <div 
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" 
            onClick={() => setIsMobileOpen(false)}
          />
          {/* Drawer Content */}
          <div className="relative flex w-[272px] max-w-[85vw] h-full animate-in slide-in-from-left duration-300 bg-[#10213D]">
            <Sidebar isCollapsed={false} toggleSidebar={() => setIsMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Left Sidebar - Hidden on mobile, fixed width on Desktop */}
      <aside className={`hidden lg:block transition-all duration-300 ${isCollapsed ? 'w-[68px]' : 'w-[260px]'} flex-shrink-0 sticky top-0 h-screen z-20 bg-[#10213D]`}>
        <Sidebar isCollapsed={isCollapsed} toggleSidebar={toggleSidebar} />
      </aside>

      {/* Right Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header toggleMobileSidebar={() => setIsMobileOpen(true)} />
        
        <div className={`flex-1 w-full mx-auto flex flex-col lg:flex-row ${
          pathname.includes('/messages')
            ? 'max-w-none gap-0 px-0 py-0'
            : 'max-w-none gap-6 px-4 sm:px-6 lg:px-8 py-6 sm:py-8'
        }`}>
          <main className="flex-1 min-w-0">
            {isDashboardHome && <InstallPrompt />}
            {isDashboardHome && <PushPrompt />}
            {/* The job seeker home places the checklist itself, under the welcome card. */}
            {showOnboarding && (isDashboardHome ? pathname.replace(/\/$/, '') !== '/candidate' && <OnboardingChecklistCard /> : <IncompleteProfileBanner />)}
            <AdminPageGate><Outlet /></AdminPageGate>
            {showBlogRecommendations && (
              <div className="2xl:hidden">
                <RecentBlogs compact className="mt-6" />
              </div>
            )}
          </main>

          {showBlogRecommendations && <RecentBlogs compact asideClassName="hidden 2xl:block w-[260px] flex-shrink-0" />}
        </div>
      </div>
      
      <WelcomeTour />
      <AssistantWidget />
      {!pathname.startsWith('/admin') && <SupportMenu />}
    </div>
  );
};

// Brand colours for the antd pieces used inside dashboards (pagination, modals, selects, tabs…).
const ANTD_THEME = {
  token: {
    colorPrimary: '#34B678',
    colorLink: '#1f8a57',
    colorText: '#18181b',
    colorTextHeading: '#10213D',
    borderRadius: 10,
    fontFamily: 'inherit',
  },
  components: {
    Modal: { borderRadiusLG: 16 },
    Pagination: { itemActiveBg: '#eaf7f0' },
  },
};

const DashboardLayout = () => (
  <ConfigProvider theme={ANTD_THEME}>
    <OnboardingProvider>
      <DashboardLayoutInner />
    </OnboardingProvider>
  </ConfigProvider>
);

export default DashboardLayout;
