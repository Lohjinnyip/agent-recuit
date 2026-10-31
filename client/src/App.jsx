import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Overview from './pages/Overview.jsx';
import Discover from './pages/Discover.jsx';
import Jobs from './pages/Jobs.jsx';
import JobDetail from './pages/JobDetail.jsx';
import ResumeStudio from './pages/ResumeStudio.jsx';
import Advisor from './pages/Advisor.jsx';
import Profile from './pages/Profile.jsx';
import Settings from './pages/Settings.jsx';
import LoginDetails from './pages/LoginDetails.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Overview />} />
          <Route path="discover" element={<Discover />} />
          <Route path="jobs" element={<Jobs />} />
          <Route path="jobs/:id" element={<JobDetail />} />
          <Route path="applications" element={<Navigate to="/jobs" replace />} />
          <Route path="resume" element={<ResumeStudio />} />
          <Route path="assistant" element={<Advisor />} />
          <Route path="profile" element={<Profile />} />
          <Route path="settings" element={<Settings />} />
          <Route path="logins" element={<LoginDetails />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
