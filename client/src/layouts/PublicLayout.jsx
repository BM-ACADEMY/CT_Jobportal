import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import PublicHeader from '../components/common/PublicHeader';
import RecentBlogs from '../components/blog/RecentBlogs';
import PublicSEO from '../components/seo/PublicSEO';
import SupportMenu from '../components/feedback/SupportMenu';
import { useAuth } from '../context/AuthContext';

// Public layout used for the landing page — has a header but no sidebar
const PublicLayout = () => {
  const { pathname } = useLocation();
  const { user } = useAuth();
  // /companies renders RecentBlogs itself, above its footer.
  const showRecentBlogs = pathname === '/jobs';
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <PublicSEO />
      <PublicHeader />
      <main className="flex-1">
        <Outlet />
        {showRecentBlogs && <RecentBlogs />}
      </main>
      {/* Signed-in people get the same Help and feedback button on public pages; visitors and /admin do not. */}
      {user && !pathname.startsWith('/admin') && <SupportMenu />}
    </div>
  );
};

export default PublicLayout;
