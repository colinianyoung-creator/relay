import { About } from '@/pages/About';
import { NotFound } from '@/pages/NotFound';
import { AdminFeedbackPage } from '@/pages/AdminFeedback';
import { Routes, Route, Navigate, useParams } from 'react-router-dom';
import { Nav } from '@/components/Nav';
import { PromoBanner } from '@/components/PromoBanner';
import { InstallPrompt } from '@/components/InstallPrompt';
import { Footer } from '@/components/Footer';
import { Browse } from '@/pages/Browse';
import { ListingDetail } from '@/pages/ListingDetail';
import { CreateListing } from '@/pages/CreateListing';
import { Account } from '@/pages/Account';
import { HowItWorks } from '@/pages/HowItWorks';
import { SellerProfile } from '@/pages/SellerProfile';
import { ListingCheckoutConfirm } from '@/pages/ListingCheckoutConfirm';
import { PurchaseCheckoutConfirm } from '@/pages/PurchaseCheckoutConfirm';
import { Terms } from '@/pages/Terms';
import { Faq } from '@/pages/Faq';
import { Parts } from '@/pages/Parts';
import { GetStarted } from '@/pages/GetStarted';
import { Privacy } from '@/pages/Privacy';
import { AdminReports } from '@/pages/AdminReports';
import { AdminUsers } from '@/pages/AdminUsers';
import { AdminOrders } from '@/pages/AdminOrders';
import { AdminAuditLog } from '@/pages/AdminAuditLog';
import { ClubGearBoard } from '@/pages/ClubGearBoard';
import { ClubGearDetail } from '@/pages/ClubGearDetail';
import { CreateClubGearBundle } from '@/pages/CreateClubGearBundle';
import { CreateClubGearListing } from '@/pages/CreateClubGearListing';
import { Checkout } from '@/pages/Checkout';
import { ScanHandover } from '@/pages/ScanHandover';
import { ResetPassword } from '@/pages/ResetPassword';

// Redirect the old /fleet(s) paths to their /club-gear equivalents, so any
// existing bookmarks/shared links or emails already sent (which used the
// old URLs) keep working after the rename.
function RedirectLegacyFleetPath() {
  const { id } = useParams();
  return <Navigate to={`/club-gear/${id}`} replace />;
}

function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-[var(--color-ink)] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>
      <PromoBanner />
      <Nav />
      <main id="main-content" className="flex-1">
        <Routes>
          <Route path="/" element={<Browse />} />
          <Route path="/listing/:id" element={<ListingDetail />} />
          <Route path="/sell" element={<CreateListing />} />
          <Route path="/sell/confirm" element={<ListingCheckoutConfirm />} />
          <Route path="/sell/club-gear/new" element={<CreateClubGearListing />} />
          <Route path="/sell/club-gear/existing" element={<CreateClubGearBundle />} />
          <Route path="/checkout/listing/:id" element={<Checkout kind="listing" />} />
          <Route path="/checkout/order/:id" element={<Checkout kind="order" />} />
          <Route path="/purchase/confirm" element={<PurchaseCheckoutConfirm />} />
          <Route path="/club-gear" element={<ClubGearBoard />} />
          <Route path="/club-gear/:id" element={<ClubGearDetail />} />
          <Route path="/scan/:token" element={<ScanHandover />} />
          <Route path="/auth/reset-password" element={<ResetPassword />} />
          {/* Old URLs — redirect rather than break existing links */}
          <Route path="/sell/fleet/new" element={<Navigate to="/sell/club-gear/new" replace />} />
          <Route path="/sell/fleet/existing" element={<Navigate to="/sell/club-gear/existing" replace />} />
          <Route path="/fleets" element={<Navigate to="/club-gear" replace />} />
          <Route path="/fleet/:id" element={<RedirectLegacyFleetPath />} />
          <Route path="/account" element={<Account />} />
          <Route path="/seller/:id" element={<SellerProfile />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/about" element={<About />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/start" element={<GetStarted />} />
          <Route path="/start/:sport" element={<GetStarted />} />
          <Route path="/parts" element={<Parts />} />
          <Route path="/faq" element={<Faq />} />
          <Route path="/faq/tax" element={<Navigate to="/faq#tax" replace />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/admin/reports" element={<AdminReports />} />
          <Route path="/admin/users" element={<AdminUsers />} />
          <Route path="/admin/orders" element={<AdminOrders />} />
          <Route path="/admin/feedback" element={<AdminFeedbackPage />} />
          <Route path="/admin/log" element={<AdminAuditLog />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      <InstallPrompt />
    </div>
  );
}

export default App;
