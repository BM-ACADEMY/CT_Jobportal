import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import StatusScreen, { primaryBtn, ghostBtn } from '../../components/common/StatusScreen';

// Shown for any address that does not exist (replaces the old silent redirect to the home page).
const NotFound = () => (
  <StatusScreen code="404" icon={Compass} title="This page could not be found" text="The link may be old or mistyped. Let's get you back to jobs.">
    <Link to="/" className={primaryBtn}>Go to home</Link>
    <Link to="/jobs" className={ghostBtn}>Browse jobs</Link>
  </StatusScreen>
);

export default NotFound;
