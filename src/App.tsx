import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider } from './context/AuthContext';
import { DataProvider } from './context/DataContext';
import { PublicLayout } from './layouts/PublicLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { HomePage } from './pages/HomePage';
import { LivesPage } from './pages/LivesPage';
import { LiveDetailPage } from './pages/LiveDetailPage';
import { ShopsPage } from './pages/ShopsPage';
import { ShopDetailPage } from './pages/ShopDetailPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminShopsPage } from './pages/admin/AdminShopsPage';
import { AdminLivesPage } from './pages/admin/AdminLivesPage';
import { AdminSupabasePage } from './pages/admin/AdminSupabasePage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <DataProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Routes>
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/lives" element={<LivesPage />} />
                <Route path="/lives/:slug" element={<LiveDetailPage />} />
                <Route path="/boutiques" element={<ShopsPage />} />
                <Route path="/boutiques/:slug" element={<ShopDetailPage />} />
                <Route path="/confidentialite" element={<PrivacyPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>

              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboardPage />} />
                <Route path="boutiques" element={<AdminShopsPage />} />
                <Route path="lives" element={<AdminLivesPage />} />
                <Route path="supabase" element={<AdminSupabasePage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </DataProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}
