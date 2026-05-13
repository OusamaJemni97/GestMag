import { Component } from 'react';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: '40px', fontFamily: 'sans-serif', maxWidth: '600px', margin: '40px auto' }}>
          <h2 style={{ color: '#dc2626', marginBottom: '16px' }}>Erreur d'application</h2>
          <div style={{ background: '#fef2f2', padding: '16px', borderRadius: '8px', overflow: 'auto', fontSize: '14px' }}>
            <p style={{ fontWeight: 600, marginBottom: '8px' }}>{this.state.error.message}</p>
            <pre style={{ whiteSpace: 'pre-wrap', color: '#6b7280', fontSize: '12px' }}>{this.state.error.stack}</pre>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
