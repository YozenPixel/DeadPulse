import { Component, type ReactNode } from 'react';
import { FeedbackPanel } from '@/components/ui/feedback-panel';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <FeedbackPanel
          variant="error"
          title="Something went wrong"
          description={this.state.error?.message || 'An unexpected error occurred.'}
          actionLabel="Try again"
          onAction={this.handleRetry}
        />
      );
    }

    return this.props.children;
  }
}
