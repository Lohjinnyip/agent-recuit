import { Link } from 'react-router-dom';
import { Page } from '../components/Layout.jsx';
import { Button, Eyebrow } from '../components/ui.jsx';

export default function NotFound() {
  return (
    <Page title="Not found" width="max-w-[640px]">
      <div className="py-20">
        <Eyebrow>404</Eyebrow>
        <h2 className="mt-2 text-[28px] font-semibold tracking-[-0.02em] text-fg">This page doesn't exist</h2>
        <p className="mt-2 text-[14px] text-fg-2">The link may be outdated, or the role was deleted.</p>
        <Link to="/" className="mt-6 inline-block">
          <Button>Back to Overview</Button>
        </Link>
      </div>
    </Page>
  );
}
