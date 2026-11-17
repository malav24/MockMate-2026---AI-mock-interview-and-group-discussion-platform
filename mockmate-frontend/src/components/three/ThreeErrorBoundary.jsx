import { Component } from 'react';

/**
 * Error boundary around a 3D scene.
 * If Three.js throws (e.g. a GPU/driver problem), the rest of the page keeps
 * working and the static `fallback` is shown instead (nothing if omitted).
 */
export default class ThreeErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.warn('3D scene disabled, showing fallback:', error);
  }

  render() {
    return this.state.hasError ? (this.props.fallback ?? null) : this.props.children;
  }
}
