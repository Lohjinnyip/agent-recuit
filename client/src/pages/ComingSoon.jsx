import { Link } from 'react-router-dom';
import { Construction } from 'lucide-react';
import { Button, Card, EmptyState, PageHeader } from '../components/ui.jsx';

export default function ComingSoon({ icon = Construction, title, stage, text }) {
  return (
    <>
      <PageHeader title={title} subtitle={stage ? `Being built in ${stage}` : undefined} />
      <Card>
        <EmptyState
          icon={icon}
          title={stage ? 'Not connected yet' : title}
          text={text}
          action={
            <Link to="/jobs">
              <Button variant="secondary">Go to Job Tracker</Button>
            </Link>
          }
        />
      </Card>
    </>
  );
}
