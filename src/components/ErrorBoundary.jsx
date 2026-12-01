import { Component } from "react";

/**
 * React Error Boundary global untuk menangani error tak terduga dengan aman
 * tanpa membocorkan stack trace ke UI maupun merusak seluruh halaman.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("Aplikasi menangkap error boundary:", error, info?.componentStack);
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
            backgroundColor: "#fbf7f9",
          }}
        >
          <div
            className="clay-card-3d"
            style={{
              maxWidth: "420px",
              width: "100%",
              textAlign: "center",
              padding: "32px 28px",
              gap: "14px",
            }}
          >
            <div style={{ fontSize: "40px" }}>🌸</div>
            <h2 style={{ margin: 0, color: "#3f314c", fontSize: "20px" }}>
              Oops, ada sedikit kendala tampilan
            </h2>
            <p style={{ margin: 0, color: "#6b5a75", fontSize: "13.5px", lineHeight: 1.5 }}>
              Tenang, data kamu tersimpan aman. Muat ulang halaman untuk melanjutkan kembali.
            </p>
            <button
              type="button"
              className="clay-btn-primary"
              onClick={this.handleReload}
              style={{ marginTop: "6px" }}
            >
              🔄 Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
