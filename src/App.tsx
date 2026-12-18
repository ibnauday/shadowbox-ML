import { HashRouter, Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import { Category, DesignPage, Saved } from './pages/Browse'
import Editor from './pages/Editor'
import { Checkout, OrderTrack, Orders, Proof, Review } from './pages/Order'
import { AdminDesignEdit, AdminDesigns, AdminElements, AdminOrder, AdminOrders, AdminSettings } from './pages/admin/Admin'

// HashRouter works on any static host and inside the preview.
// On the real domain switch to BrowserRouter so ad links read /d/bestie.
export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/c/:cat" element={<Category />} />
        <Route path="/d/:id" element={<DesignPage />} />
        <Route path="/edit/:id" element={<Editor />} />
        <Route path="/review/:id" element={<Review />} />
        <Route path="/proof/:id" element={<Proof />} />
        <Route path="/checkout/:id" element={<Checkout />} />
        <Route path="/order/:oid" element={<OrderTrack />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/saved" element={<Saved />} />
        <Route path="/admin" element={<AdminOrders />} />
        <Route path="/admin/order/:oid" element={<AdminOrder />} />
        <Route path="/admin/designs" element={<AdminDesigns />} />
        <Route path="/admin/designs/:id" element={<AdminDesignEdit />} />
        <Route path="/admin/elements" element={<AdminElements />} />
        <Route path="/admin/settings" element={<AdminSettings />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </HashRouter>
  )
}
