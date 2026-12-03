import avatarImg from "../assets/logo-closeup.png";
import footerImg from "../assets/logo2.png";

export default function Sidebar({
  currentMenu,
  onNavigate,
  isMobileMenuOpen,
  setIsMobileMenuOpen,
  onLogout,
}) {
  const handleItemClick = (menu) => {
    onNavigate(menu);
    if (setIsMobileMenuOpen) {
      setIsMobileMenuOpen(false);
    }
  };

  return (
    <aside className={`pastel-sidebar ${isMobileMenuOpen ? "mobile-open" : ""}`}>
      {/* Tombol Tutup Mobile */}
      <button
        type="button"
        className="sidebar-mobile-close-btn"
        onClick={() => setIsMobileMenuOpen && setIsMobileMenuOpen(false)}
        aria-label="Tutup Menu"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>

      {/* 1. BAGIAN PROFIL ATAS */}
      <div className="sidebar-profile-box">
        <div className="profile-avatar-circle">
          <img
            src={avatarImg}
            alt="Avatar Emily"
            className="profile-avatar-img"
          />
        </div>
        <h3 className="sidebar-greeting">Welcome, Angel! 👋🩷</h3>
        <p className="sidebar-subtext">
          Your System & Dream Hub 
        </p>
      </div>

      {/* 2. MENU NAVIGASI TENGAH */}
      <div className="sidebar-menu-list">
        <button
          className={`sidebar-menu-item ${currentMenu === "dashboard" ? "active" : ""}`}
          onClick={() => handleItemClick("dashboard")}
        >
          <span className="menu-icon">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </span>
          <span className="menu-text">Dashboard</span>
        </button>

        <button
          className={`sidebar-menu-item ${currentMenu === "laporan" ? "active" : ""}`}
          onClick={() => handleItemClick("laporan")}
        >
          <span className="menu-icon">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          </span>
          <span className="menu-text">Penulisan Catatan</span>
        </button>

        <button
          className={`sidebar-menu-item ${currentMenu === "jadwal" ? "active" : ""}`}
          onClick={() => handleItemClick("jadwal")}
        >
          <span className="menu-icon">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </span>
          <span className="menu-text">Jadwal Kegiatan</span>
        </button>

        <button
          className={`sidebar-menu-item ${currentMenu === "todolist" ? "active" : ""}`}
          onClick={() => handleItemClick("todolist")}
        >
          <span className="menu-icon">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="9 11 12 14 22 4" />
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>
          </span>
          <span className="menu-text">Daftar Tugas</span>
        </button>

 <button
          className={`sidebar-menu-item ${currentMenu === "finance" ? "active" : ""}`}
          onClick={() => handleItemClick("finance")}
        >
          <span className="menu-icon">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
              <line x1="1" y1="10" x2="23" y2="10" />
            </svg>
          </span>
          <span className="menu-text">Keuangan & Kas</span>
        </button>

        <button
          className={`sidebar-menu-item ${currentMenu === "akademik" ? "active" : ""}`}
          onClick={() => handleItemClick("akademik")}
        >
          <span className="menu-icon">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
              <path d="M6 12v5c3 3 9 3 12 0v-5" />
            </svg>
          </span>
          <span className="menu-text">Capaian Belajar</span>
        </button>

        <button
          className={`sidebar-menu-item ${currentMenu === "ibadah" ? "active" : ""}`}
          onClick={() => handleItemClick("ibadah")}
        >
          <span className="menu-icon">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          </span>
          <span className="menu-text">Ibadah & Hafalan</span>
        </button>

        <button
          className={`sidebar-menu-item ${currentMenu === "cycle" ? "active" : ""}`}
          onClick={() => handleItemClick("cycle")}
        >
          <span className="menu-icon">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
            </svg>
          </span>
          <span className="menu-text">Haid Tracker</span>
        </button>
      </div>

      {/* 3. WIDGET KARTU BAWAH 3D */}
      <div className="sidebar-bottom-widget-3d">
        <div className="widget-3d-icon-wrapper">
          <img src={footerImg} alt="3D Footer Icon" className="widget-3d-img" />
        </div>
        <p className="widget-title">Kesayangan Kamu 🌸</p>
        <p className="widget-subtitle">Rafif Sava Adyvka Pratama</p>
        {onLogout && (
          <button
            type="button"
            className="sidebar-logout-btn"
            onClick={onLogout}
            title="Keluar dari akun"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>Keluar Akun</span>
          </button>
        )}
      </div>
    </aside>
  );
}
