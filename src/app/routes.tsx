import { BrowserRouter, Route, Routes, Outlet } from 'react-router';
import { Header } from './components/Header';
import { CartSidebar } from './components/CartSidebar';
import { BottomNav } from './components/BottomNav';
import { Footer } from './components/Footer';
import { Home } from './pages/Home';
import { Categories } from './pages/Categories';
import { ProductDetail } from './pages/ProductDetail';
import { Checkout } from './pages/Checkout';
import { Success } from './pages/Success';
import { Login } from './pages/Login';
import { Profile } from './pages/Profile';
import { EditProfile } from './pages/EditProfile';
import { ManageAddresses } from './pages/ManageAddresses';
import { Orders } from './pages/Orders';
import { OrderTracking } from './pages/OrderTracking';
import { PaymentStatus } from './pages/PaymentStatus';
import { Wishlist } from './pages/Wishlist';

function Root() {
  return (
    <>
      <Header />
      <main className="min-h-[60vh] pb-16 sm:pb-0">
        <Outlet />
      </main>
      <Footer />
      <CartSidebar />
      <BottomNav />
    </>
  );
}

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Root />}>
          <Route index element={<Home />} />
          <Route path="categories" element={<Categories />} />
          <Route path="product/:id" element={<ProductDetail />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="success" element={<Success />} />
          <Route path="login" element={<Login />} />
          <Route path="profile" element={<Profile />} />
          <Route path="edit-profile" element={<EditProfile />} />
          <Route path="addresses" element={<ManageAddresses />} />
          <Route path="orders" element={<Orders />} />
          <Route path="order/:id" element={<OrderTracking />} />
          <Route path="wishlist" element={<Wishlist />} />
          <Route path="payment-status" element={<PaymentStatus />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
