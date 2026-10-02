
import { BrowserRouter, Routes, Route, Link, Navigate } from "react-router-dom";
import Home from "./pages/Home"
import Newsletter from "./pages/Newsletter"
import Events from "./pages/Events"
import Clubs from "./pages/Clubs"
import Calendar from "./pages/Calendar"
import Login from "./pages/Login"
import Register from "./pages/Register"


function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isLoggedIn = localStorage.getItem("isLoggedIn");

  if (isLoggedIn !== "true") {
    return <Navigate to="/" />;
  }

  return children;
}

function App() {
  return (
    <BrowserRouter>

      <div className="min-h-screen bg-slate-950 text-white">

        {/* Navigation */}
        <nav className="border-b border-slate-800">

          <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">

            <Link to="/" className="text-2xl font-bold">
              AICOE<span className="text-blue-500">.</span>
            </Link>

            <div className="flex gap-8 text-slate-300">

              <Link to="/" className="hover:text-white">
                Home
              </Link>

              <Link to="/newsletter" className="hover:text-white">
                Newsletter
              </Link>

              <Link to="/events" className="hover:text-white">
                Events
              </Link>

              <Link to="/clubs" className="hover:text-white">
                Clubs
              </Link>

              <Link to="/calendar" className="hover:text-white">
                Calendar
              </Link>

            </div>

            <Link
  to="/login"
  className="bg-blue-600 hover:bg-blue-700 px-5 py-2 rounded-lg"
>
  Login
</Link>

          </div>

        </nav>

        {/* Pages */}
        <Routes>
  <Route path="/" element={<Login />} />
<Route
  path="/home"
  element={
    <ProtectedRoute>
      <Home />
    </ProtectedRoute>
  }
/>
  <Route path="/newsletter" element={<Newsletter />} />
  <Route path="/events" element={<Events />} />
  <Route path="/clubs" element={<Clubs />} />
  <Route path="/calendar" element={<Calendar />} />
  <Route path="/login" element={<Login />} />
  <Route path="/register" element={<Register />} />
</Routes>

      </div>

    </BrowserRouter>
  )
}

export default App