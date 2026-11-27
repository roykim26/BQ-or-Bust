import { Component, type ReactNode } from 'react';

interface GameErrorBoundaryProps {
  onError: (error: Error) => void;
  children: ReactNode;
}

interface GameErrorBoundaryState {
  failed: boolean;
}

export class GameErrorBoundary extends Component<
  GameErrorBoundaryProps,
  GameErrorBoundaryState
> {
  state: GameErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): GameErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error): void {
    this.props.onError(error);
  }

  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}
