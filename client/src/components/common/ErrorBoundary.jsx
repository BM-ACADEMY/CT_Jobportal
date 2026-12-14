import { Component } from 'react';
import ErrorFallback from '../../pages/system/ErrorFallback';

// Catches a crash anywhere below it and shows the friendly error screen instead of a blank page.
class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidCatch(error) {
    // Console only: nothing about the visitor is sent anywhere.
    console.error('Page crashed:', error?.message || error);
  }

  render() { return this.state.failed ? <ErrorFallback /> : this.props.children; }
}

export default ErrorBoundary;
