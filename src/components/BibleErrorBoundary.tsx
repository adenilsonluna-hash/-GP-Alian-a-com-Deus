import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class BibleErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Erro inesperado ao carregar os dados da Bíblia.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('BibleErrorBoundary caught error:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
          <div className="gp-card rounded-2xl border border-[#4a3a14] p-6 text-center">
            <AlertTriangle className="mx-auto h-8 w-8 text-[#ffc069]" aria-hidden="true" />
            <h2 className="font-serif-display mt-3 text-2xl font-semibold text-[#f5dc8e]">
              Não foi possível sincronizar a Bíblia agora
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-[#c8bfa8]">
              Ocorreu um problema ao acessar os dados sincronizados. Suas alterações locais foram
              preservadas com segurança.
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#d9b24c] px-5 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-[#f5dc8e]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Tentar novamente</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
