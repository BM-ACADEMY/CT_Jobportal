import { TriangleAlert } from 'lucide-react';
import StatusScreen, { primaryBtn, ghostBtn } from '../../components/common/StatusScreen';

// Shown when a page crashes. No technical detail is shown to the visitor.
const ErrorFallback = () => (
  <StatusScreen icon={TriangleAlert} title="Something went wrong" text="Sorry, this page hit a problem. Reloading usually fixes it. Your account and data are safe.">
    <button type="button" onClick={() => window.location.reload()} className={primaryBtn}>Reload page</button>
    <a href="/" className={ghostBtn}>Go to home</a>
  </StatusScreen>
);

export default ErrorFallback;
