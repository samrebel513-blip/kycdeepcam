import { Component, ErrorInfo, ReactNode } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  declare props: Readonly<Props>;
  declare setState: (state: Partial<State> | ((prevState: Readonly<State>) => Partial<State>)) => void;

  public state: State = {
    hasError: false,
    errorMessage: "",
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || "An unexpected application error occurred.",
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Application ErrorBoundary caught:", error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: "" });
  };

  public render() {
    if (this.state.hasError) {
      let parsedError: string = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && typeof parsed === "object" && parsed.error) {
          parsedError = `${parsed.error}${parsed.path ? ` (${parsed.operationType} at ${parsed.path})` : ""}`;
        }
      } catch {
        // Use raw message
      }

      return (
        <div className="min-h-screen w-full bg-[#edeef2] flex items-center justify-center p-4 font-sans">
          <div className="max-w-md w-full bg-white rounded-2xl border border-neutral-200 shadow-lg p-6 space-y-4">
            <div className="flex items-center gap-3 text-red-600">
              <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-black text-neutral-900 uppercase tracking-wide">
                  Application Error
                </h2>
                <p className="text-xs text-neutral-500">
                  KYC DEEP CAM encountered an unexpected issue.
                </p>
              </div>
            </div>
            <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg text-xs font-mono text-neutral-700 break-words max-h-40 overflow-y-auto">
              {parsedError}
            </div>
            <button
              onClick={this.handleReset}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload Workspace</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
