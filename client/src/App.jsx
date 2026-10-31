import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { FileText, Radar, Sparkles } from 'lucide-react';
import Layout from './components/Layout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Jobs from './pages/Jobs.jsx';
import JobDetail from './pages/JobDetail.jsx';
import Profile from './pages/Profile.jsx';
import ComingSoon from './pages/ComingSoon.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="jobs" element={<Jobs />} />
          <Route path="jobs/:id" element={<JobDetail />} />
          <Route path="profile" element={<Profile />} />
          <Route
            path="discover"
            element={
              <ComingSoon
                icon={Radar}
                title="Job Discovery"
                stage="Stage 8"
                text="Search JSearch (Google for Jobs) and public company career boards (Greenhouse, Lever, Ashby, Workable) for junior frontend and web roles in KL / Selangor, then import results straight into your tracker."
              />
            }
          />
          <Route
            path="resume"
            element={
              <ComingSoon
                icon={FileText}
                title="Resume Studio"
                stage="Stage 7"
                text="Generate an ATS-friendly resume tailored to each job from your master profile — never inventing skills — and export it as a clean single-column PDF."
              />
            }
          />
          <Route
            path="assistant"
            element={
              <ComingSoon
                icon={Sparkles}
                title="AI Career Assistant"
                stage="Stage 7"
                text="Ask which jobs to prioritise, why a recruiter might reject you, how to answer interview questions about your own projects, and what skills to improve next."
              />
            }
          />
          <Route path="*" element={<ComingSoon title="Page not found" text="That page doesn't exist." />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
