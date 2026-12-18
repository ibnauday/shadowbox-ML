import { lazy, Suspense } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import { Category, DesignPage, Saved } from './pages/Browse'
import Editor from './pages/Editor'
import { Checkout, OrderTrack, Orders, Proof, Review } from './pages/Order'
import { useDB } from './lib/store'

// Admin screens load only when the team opens /admin, so customers never download them.
const admin = () => import('./pages/admin/Admin')
const AdminOrders = lazy(() => admin().then((m) => ({ default: m.AdminOrders })))
const AdminOrder = lazy(() => admin().then((m) => ({ default: m.AdminOrder })))
const AdminDesigns = lazy(() => admin().then((m) => ({ default: m.AdminDesigns })))
const AdminDesignEdit = lazy(() => admin().then((m) => ({ default: m.AdminDesignEdit })))
const AdminElements = lazy(() => admin().then((m) => ({ default: m.AdminElements })))
const AdminSettings = lazy(() => admin().then((m) => ({ default: m.AdminSettings })))
const AdminTeam = lazy(() => admin().then((m) => ({ default: m.AdminTeam })))

function Toast() {
  const { toast, offline } = useDB()
  return (
    <>
      {offline && <div className="offline" role="status">Can’t reach the server. You can look around, but ordering needs a connection.</div>}
      {toast && <div className="toast" role="alert">{toast}</div>}
    </>
  )
}

// HashRouter works on any host without server rules.
// On the real domain you can switch to BrowserRouter so ad links read /d/bestie.
export default function App() {
  return (
    <HashRouter>
      <Suspense fallback={<div className="page empty"><p>Loading…</p></div>}>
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
          <Route path="/admin/team" element={<AdminTeam />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </Suspense>
      <Toast />
    </HashRouter>
  )
}
