import { useState, useEffect } from "react";
import { db } from "../firebase";
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
} from "firebase/firestore";
import {
  notifySuccess,
  notifyDelete,
  notifyWarning,
  notifyError,
} from "../utils/notification";
import { askConfirm } from "../utils/confirmDialog";
import { formatIndoDate } from "../utils/dateFormatter";
import ClaySelect from "../components/ClaySelect";

const parseRupiahDigits = (val) => String(val || "").replace(/\D/g, "");

const formatRupiahInput = (digits) => {
  const clean = parseRupiahDigits(digits);
  if (!clean) return "";
  return Number(clean).toLocaleString("id-ID");
};

export default function FinancePage({
  financeRecords = [],
  setFinanceRecords,
}) {
  const [activeTab, setActiveTab] = useState("all");

  // State Modal Catat Transaksi
  const [isFinModalOpen, setIsFinModalOpen] = useState(false);
  const [finTitle, setFinTitle] = useState("");
  const [finAmount, setFinAmount] = useState("");
  const [finType, setFinType] = useState("expense");

  // Preset Transaksi Kas
  const handleApplyPreset = (title, amount, type = "expense") => {
    setFinTitle(title);
    setFinAmount(String(amount));
    setFinType(type);
  };

  // State Tabungan dari Firestore
  const [savingsList, setSavingsList] = useState([]);
  const [isSavModalOpen, setIsSavModalOpen] = useState(false);
  const [savTitle, setSavTitle] = useState("");
  const [savTarget, setSavTarget] = useState("");
  const [savCategory, setSavCategory] = useState("Pendidikan");

  // State Pengeluaran Rutin dari Firestore (Berdasarkan Tanggal)
  const [recurringList, setRecurringList] = useState([]);
  const [isRecModalOpen, setIsRecModalOpen] = useState(false);
  const [recTitle, setRecTitle] = useState("");
  const [recAmount, setRecAmount] = useState("");
  const [recDate, setRecDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [recCategory, setRecCategory] = useState("Listrik");

  // 1. SINKRONISASI REALTIME TRANSAKSI KAS ('finances')
  useEffect(() => {
    const financesRef = collection(db, "finances");
    const unsubscribe = onSnapshot(
      financesRef,
      (snapshot) => {
        const data = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        data.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        if (setFinanceRecords) {
          setFinanceRecords(data);
        }
      },
      (error) => {
        console.error("Gagal menyinkronkan data keuangan:", error);
      },
    );

    return () => unsubscribe();
  }, [setFinanceRecords]);

  // 2. SINKRONISASI REALTIME TARGET TABUNGAN ('savings')
  useEffect(() => {
    const savingsRef = collection(db, "savings");
    const unsubscribe = onSnapshot(
      savingsRef,
      (snapshot) => {
        const data = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        data.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
        setSavingsList(data);
      },
      (error) => {
        console.error("Gagal menyinkronkan target tabungan:", error);
      },
    );

    return () => unsubscribe();
  }, []);

  // 3. SINKRONISASI REALTIME PENGELUARAN RUTIN ('recurring')
  useEffect(() => {
    const recurringRef = collection(db, "recurring");
    const unsubscribe = onSnapshot(
      recurringRef,
      (snapshot) => {
        const data = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        data.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
        setRecurringList(data);
      },
      (error) => {
        console.error("Gagal menyinkronkan pengeluaran rutin:", error);
      },
    );

    return () => unsubscribe();
  }, []);

  // 4. OTOMATISASI PENGELUARAN RUTIN
  useEffect(() => {
    if (!recurringList.length) return;

    const todayStr = new Date().toISOString().split("T")[0];

    recurringList.forEach(async (rec) => {
      if (
        rec.dueDate &&
        todayStr >= rec.dueDate &&
        rec.lastDeductedDate !== rec.dueDate
      ) {
        try {
          await addDoc(collection(db, "finances"), {
            title: `Tagihan Rutin: ${rec.title}`,
            amount: Number(rec.amount),
            type: "expense",
            date: todayStr,
            createdAt: Date.now(),
          });

          await updateDoc(doc(db, "recurring", rec.id), {
            lastDeductedDate: rec.dueDate,
          });
        } catch (err) {
          console.error("Gagal auto-deduct pengeluaran rutin:", err);
        }
      }
    });
  }, [recurringList]);

  // 5. KALKULASI STATISTIK: RESET OTOMATIS TIAP AWAL BULAN
  const now = new Date();
  const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const namaBulan = now.toLocaleDateString("id-ID", { month: "long" });

  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevYearMonth = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, "0")}`;
  const namaBulanLalu = prevMonthDate.toLocaleDateString("id-ID", { month: "long" });

  // Pemasukan & Pengeluaran hanya dihitung dari transaksi bulan berjalan
  const monthlyRecords = financeRecords.filter((rec) =>
    rec.date ? rec.date.startsWith(currentYearMonth) : false,
  );

  const monthlyIncome = monthlyRecords
    .filter((r) => r.type === "income")
    .reduce((acc, curr) => acc + Number(curr.amount || 0), 0);

  const monthlyExpense = monthlyRecords
    .filter((r) => r.type === "expense")
    .reduce((acc, curr) => acc + Number(curr.amount || 0), 0);

  // Perbandingan dengan bulan lalu
  const prevMonthRecords = financeRecords.filter((rec) =>
    rec.date ? rec.date.startsWith(prevYearMonth) : false,
  );
  const prevMonthlyIncome = prevMonthRecords
    .filter((r) => r.type === "income")
    .reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
  const prevMonthlyExpense = prevMonthRecords
    .filter((r) => r.type === "expense")
    .reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
  const prevMonthEndBalance = financeRecords
    .filter((rec) => (rec.date ? rec.date < `${currentYearMonth}-01` : false))
    .reduce((acc, curr) => {
      return curr.type === "income"
        ? acc + Number(curr.amount || 0)
        : acc - Number(curr.amount || 0);
    }, 0);

  const formatMonthComparison = (currentVal, prevVal) => {
    if (prevVal === 0) {
      return currentVal === 0
        ? `Sama seperti bulan ${namaBulanLalu}`
        : `Belum ada data bulan ${namaBulanLalu}`;
    }
    const diffPct = Math.round(((currentVal - prevVal) / Math.abs(prevVal)) * 100);
    if (diffPct === 0) return `0% dibanding bulan ${namaBulanLalu}`;
    const sign = diffPct > 0 ? "+" : "";
    return `${sign}${diffPct}% dibanding bulan ${namaBulanLalu}`;
  };

  // Saldo Kantong Utama tetap dihitung dari akumulasi seluruh waktu (all-time)
  const currentBalance = financeRecords.reduce((acc, curr) => {
    return curr.type === "income"
      ? acc + Number(curr.amount || 0)
      : acc - Number(curr.amount || 0);
  }, 0);

  // Helper Ikon Tabungan
  const getSavingIcon = (cat) => {
    switch (cat.toLowerCase()) {
      case "pendidikan":
        return "📚";
      case "darurat":
        return "🛡️";
      case "kendaraan":
        return "🚗";
      case "liburan":
        return "✈️";
      default:
        return "🎯";
    }
  };

  // Helper Ikon Pengeluaran Rutin
  const getRecurringIcon = (cat) => {
    switch (cat.toLowerCase()) {
      case "listrik":
        return "⚡";
      case "internet":
        return "📶";
      case "kost":
        return "🏠";
      case "langganan":
        return "🎬";
      default:
        return "💡";
    }
  };

  // Handler Transaksi Kas
  const handleAddFinance = async (e) => {
    e.preventDefault();
    const numericAmount = Number(parseRupiahDigits(finAmount));
    if (!finTitle.trim() || !numericAmount) return;

    const confirmed = await askConfirm({
      title: finType === "income" ? "Catat Pemasukan?" : "Catat Pengeluaran?",
      message: `${finType === "income" ? "Pemasukan" : "Pengeluaran"} "${finTitle.trim()}" sebesar Rp ${numericAmount.toLocaleString("id-ID")}?`,
      confirmText: "Ya, Catat",
      variant: "add",
    });
    if (!confirmed) return;

    try {
      await addDoc(collection(db, "finances"), {
        title: finTitle.trim(),
        amount: numericAmount,
        type: finType,
        date: new Date().toISOString().split("T")[0],
        createdAt: Date.now(),
      });
      notifySuccess(
        `Transaksi "${finTitle.trim()}" berhasil dicatat!`,
        finType === "income" ? "Pemasukan Tercatat 💵" : "Pengeluaran Tercatat 💸",
      );
      setFinTitle("");
      setFinAmount("");
      setIsFinModalOpen(false);
    } catch (error) {
      console.error("Gagal menambahkan transaksi kas:", error);
      notifyError("Terjadi kesalahan saat menyimpan transaksi.");
    }
  };

  const handleDeleteFinance = async (id) => {
    const target = financeRecords.find((f) => f.id === id);
    const confirmed = await askConfirm({
      title: "Hapus Catatan Transaksi?",
      message: `Hapus transaksi "${target?.title || "ini"}" sebesar Rp ${Number(target?.amount || 0).toLocaleString("id-ID")}?`,
      confirmText: "Ya, Hapus",
      variant: "danger",
    });
    if (!confirmed) return;

    try {
      await deleteDoc(doc(db, "finances", id));
      notifyDelete(
        `Transaksi "${target?.title || ""}" berhasil dihapus.`,
        "Transaksi Dihapus 🗑️",
      );
    } catch (error) {
      console.error("Gagal menghapus transaksi:", error);
      notifyError("Terjadi kesalahan saat menghapus transaksi.");
    }
  };

  // Handler Tabungan
  const handleAddSaving = async (e) => {
    e.preventDefault();
    const numericTarget = Number(parseRupiahDigits(savTarget));
    if (!savTitle.trim() || !numericTarget) return;

    const confirmed = await askConfirm({
      title: "Buat Target Tabungan?",
      message: `Buat target "${savTitle.trim()}" senilai Rp ${numericTarget.toLocaleString("id-ID")}?`,
      confirmText: "Ya, Buat Target",
      variant: "add",
    });
    if (!confirmed) return;

    try {
      await addDoc(collection(db, "savings"), {
        title: savTitle.trim(),
        category: savCategory,
        current: 0,
        target: numericTarget,
        icon: getSavingIcon(savCategory),
        createdAt: Date.now(),
      });
      notifySuccess(
        `Target tabungan "${savTitle.trim()}" berhasil dibuat!`,
        "Target Tabungan Baru 🎯",
      );
      setSavTitle("");
      setSavTarget("");
      setIsSavModalOpen(false);
    } catch (error) {
      console.error("Gagal menambahkan target tabungan:", error);
      notifyError("Terjadi kesalahan saat membuat target tabungan.");
    }
  };

  const handleDepositSaving = async (sav, nominal) => {
    if (currentBalance < nominal) {
      notifyWarning("Saldo Kantong Utama tidak mencukupi untuk menabung!", "Saldo Tidak Cukup");
      return;
    }

    const updatedCurrent = Math.min((sav.current || 0) + nominal, sav.target);
    const actualDeduction = updatedCurrent - (sav.current || 0);

    if (actualDeduction <= 0) {
      notifyWarning("Target tabungan ini sudah tercapai 100%!", "Target Tercapai");
      return;
    }

    const confirmed = await askConfirm({
      title: "Setor ke Tabungan?",
      message: `Alokasikan Rp ${actualDeduction.toLocaleString("id-ID")} dari Kantong Utama ke "${sav.title}"?`,
      confirmText: "Ya, Nabung",
      variant: "add",
    });
    if (!confirmed) return;

    try {
      await updateDoc(doc(db, "savings", sav.id), {
        current: updatedCurrent,
      });

      await addDoc(collection(db, "finances"), {
        title: `Nabung: ${sav.title}`,
        amount: actualDeduction,
        type: "expense",
        date: new Date().toISOString().split("T")[0],
        createdAt: Date.now(),
      });
      notifySuccess(
        `Menambahkan Rp ${actualDeduction.toLocaleString("id-ID")} ke "${sav.title}"`,
        "Berhasil Menabung 💰",
      );
    } catch (error) {
      console.error("Gagal menabung:", error);
      notifyError("Terjadi kesalahan saat memproses tabungan.", "Gagal Menabung");
    }
  };

  const handleWithdrawSaving = async (sav, nominal) => {
    if ((sav.current || 0) <= 0) {
      notifyWarning("Saldo tabungan ini masih 0!", "Tabungan Kosong");
      return;
    }

    const actualWithdraw = Math.min(sav.current || 0, nominal);
    const confirmed = await askConfirm({
      title: "Tarik Dana Tabungan?",
      message: `Cairkan Rp ${actualWithdraw.toLocaleString("id-ID")} dari "${sav.title}" kembali ke Kantong Utama?`,
      confirmText: "Ya, Tarik Dana",
      variant: "warning",
    });
    if (!confirmed) return;

    try {
      const updatedCurrent = (sav.current || 0) - actualWithdraw;

      await updateDoc(doc(db, "savings", sav.id), {
        current: updatedCurrent,
      });

      await addDoc(collection(db, "finances"), {
        title: `Tarik Tabungan: ${sav.title}`,
        amount: actualWithdraw,
        type: "income",
        date: new Date().toISOString().split("T")[0],
        createdAt: Date.now(),
      });
      notifySuccess(
        `Menarik Rp ${actualWithdraw.toLocaleString("id-ID")} dari "${sav.title}" ke Kas Utama`,
        "Berhasil Tarik Dana 💸",
      );
    } catch (error) {
      console.error("Gagal menarik tabungan:", error);
      notifyError("Terjadi kesalahan saat mencairkan tabungan.", "Gagal Tarik Dana");
    }
  };

  const handleDeleteSaving = async (id) => {
    const target = savingsList.find((s) => s.id === id);
    const confirmed = await askConfirm({
      title: "Hapus Target Tabungan?",
      message: `Yakin ingin menghapus target tabungan "${target?.title || "ini"}"?`,
      confirmText: "Ya, Hapus",
      variant: "danger",
    });
    if (confirmed) {
      try {
        await deleteDoc(doc(db, "savings", id));
        notifyDelete(
          `Target tabungan "${target?.title || ""}" berhasil dihapus.`,
          "Target Dihapus 🗑️",
        );
      } catch (error) {
        console.error("Gagal menghapus tabungan:", error);
        notifyError("Terjadi kesalahan saat menghapus target.", "Gagal Menghapus");
      }
    }
  };

  // Handler Pengeluaran Rutin
  const handleAddRecurring = async (e) => {
    e.preventDefault();
    const numericRecAmount = Number(parseRupiahDigits(recAmount));
    if (!recTitle.trim() || !numericRecAmount || !recDate) return;

    const confirmed = await askConfirm({
      title: "Simpan Pengeluaran Rutin?",
      message: `Tambahkan tagihan "${recTitle.trim()}" sebesar Rp ${numericRecAmount.toLocaleString("id-ID")}?`,
      confirmText: "Ya, Simpan",
      variant: "add",
    });
    if (!confirmed) return;

    try {
      await addDoc(collection(db, "recurring"), {
        title: recTitle.trim(),
        category: recCategory,
        amount: numericRecAmount,
        dueDate: recDate,
        lastDeductedDate: null,
        icon: getRecurringIcon(recCategory),
        createdAt: Date.now(),
      });
      notifySuccess(
        `Pengeluaran rutin "${recTitle.trim()}" berhasil dijadwalkan!`,
        "Pengeluaran Rutin Tersimpan ✨",
      );
      setRecTitle("");
      setRecAmount("");
      setRecDate(new Date().toISOString().split("T")[0]);
      setIsRecModalOpen(false);
    } catch (error) {
      console.error("Gagal menambahkan pengeluaran rutin:", error);
      notifyError("Terjadi kesalahan saat menyimpan pengeluaran rutin.");
    }
  };

  const handleDeleteRecurring = async (id) => {
    const target = recurringList.find((r) => r.id === id);
    const confirmed = await askConfirm({
      title: "Hapus Pengeluaran Rutin?",
      message: `Hapus jadwal pengeluaran rutin "${target?.title || "ini"}"?`,
      confirmText: "Ya, Hapus",
      variant: "danger",
    });
    if (!confirmed) return;

    try {
      await deleteDoc(doc(db, "recurring", id));
      notifyDelete(
        `Pengeluaran rutin "${target?.title || ""}" berhasil dihapus.`,
        "Pengeluaran Rutin Dihapus 🗑️",
      );
    } catch (error) {
      console.error("Gagal menghapus pengeluaran rutin:", error);
      notifyError("Terjadi kesalahan saat menghapus pengeluaran rutin.");
    }
  };

  const filteredRecords = financeRecords.filter((rec) => {
    if (activeTab === "income") return rec.type === "income";
    if (activeTab === "expense") return rec.type === "expense";
    return true;
  });

  return (
    <div className="hub-view-container fade-in">
      {/* 1. STATS SECTION (KANTONG UTAMA, PEMASUKAN & PENGELUARAN) */}
          <div className="clay-stats-grid finance-stats-grid-3">
            <div className="clay-stat-card purple-theme interactive-clay">
              <div className="clay-icon-box">🔮</div>
              <div className="clay-stat-meta">
                <span className="hub-stat-label">Kantong Utama</span>
                <span className="hub-stat-value">
                  Rp {currentBalance.toLocaleString("id-ID")}
                </span>
                <span className="clay-stat-sub">
                  {formatMonthComparison(currentBalance, prevMonthEndBalance)}
                </span>
              </div>
            </div>

            <div className="clay-stat-card green-theme interactive-clay">
              <div className="clay-icon-box">☘️</div>
              <div className="clay-stat-meta">
                <span className="hub-stat-label">Pemasukan ({namaBulan})</span>
                <span className="hub-stat-value font-income">
                  +Rp {monthlyIncome.toLocaleString("id-ID")}
                </span>
                <span className="clay-stat-sub">
                  {formatMonthComparison(monthlyIncome, prevMonthlyIncome)}
                </span>
              </div>
            </div>

            <div className="clay-stat-card pink-theme interactive-clay">
              <div className="clay-icon-box">🌺</div>
              <div className="clay-stat-meta">
                <span className="hub-stat-label">Pengeluaran ({namaBulan})</span>
                <span className="hub-stat-value font-expense">
                  -Rp {monthlyExpense.toLocaleString("id-ID")}
                </span>
                <span className="clay-stat-sub">
                  {formatMonthComparison(monthlyExpense, prevMonthlyExpense)}
                </span>
              </div>
            </div>
          </div>

      {/* 2. SECTION TABEL RIWAYAT TRANSAKSI */}
      <div
        className="clay-card-3d finance-full-width-col"
        style={{ marginBottom: "20px" }}
      >
        <div className="finance-section-top-bar">
          <div>
            <h3 className="clay-card-title">Riwayat Transaksi</h3>
          </div>
          <button
            className="clay-btn-primary"
            onClick={() => setIsFinModalOpen(true)}
          >
            + Tambah Data Keuangan
          </button>
        </div>

        <div className="finance-tabs-group">
          <button
            className={`fin-tab-btn all-tab ${activeTab === "all" ? "active" : ""}`}
            onClick={() => setActiveTab("all")}
          >
            Semua ({financeRecords.length})
          </button>
          <button
            className={`fin-tab-btn income-tab ${activeTab === "income" ? "active" : ""}`}
            onClick={() => setActiveTab("income")}
          >
            Uang Masuk
          </button>
          <button
            className={`fin-tab-btn expense-tab ${activeTab === "expense" ? "active" : ""}`}
            onClick={() => setActiveTab("expense")}
          >
            Uang Keluar
          </button>
        </div>

        <div className="clay-todo-scroll-box" style={{ maxHeight: "320px" }}>
          {filteredRecords.length > 0 ? (
            <div className="hub-finance-table">
              {filteredRecords.map((rec) => (
                <div key={rec.id} className={`hub-finance-row ${rec.type}`}>
                  <div className="fin-row-left">
                    <div className="fin-item-icon-badge">
                      {rec.type === "income" ? "📈" : "📉"}
                    </div>
                    <div className="fin-item-details">
                      <span className="fin-item-title">{rec.title}</span>
                      <div className="fin-meta-row">
                        <span className={`fin-type-pill ${rec.type}`}>
                          {rec.type === "income" ? "Uang Masuk" : "Uang Keluar"}
                        </span>
                        <span className="fin-item-date">📅 {formatIndoDate(rec.date)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="fin-row-right">
                    <span className={`fin-item-amount ${rec.type}`}>
                      {rec.type === "income" ? "+Rp " : "-Rp "}
                      {rec.amount.toLocaleString("id-ID")}
                    </span>
                    <button
                      className="hub-btn-icon-danger"
                      onClick={() => handleDeleteFinance(rec.id)}
                      title="Hapus transaksi"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="empty-state-text">
              Belum ada riwayat transaksi pada kategori ini.
            </p>
          )}
        </div>
      </div>

      {/* 3. SECTION BAWAH (50 : 50) */}
      <div className="finance-row-50-50">
        {/* Kolom Kiri: Target Tabungan */}
        <div className="clay-card-3d finance-half-col">
          <div className="finance-section-top-bar">
            <div>
              <h3 className="clay-card-title">Target Tabungan</h3>
            </div>
            <button
              className="clay-btn-primary"
              style={{ fontSize: "11px", padding: "6px 12px" }}
              onClick={() => setIsSavModalOpen(true)}
            >
              + Target
            </button>
          </div>

          <div className="clay-todo-scroll-box">
            {savingsList.length > 0 ? (
              <div className="savings-vertical-list">
                {savingsList.map((sav) => {
                  const percent = Math.min(
                    Math.round(((sav.current || 0) / (sav.target || 1)) * 100),
                    100,
                  );
                  return (
                    <div key={sav.id} className="saving-vertical-card">
                      <div className="saving-card-header">
                        <span className="saving-icon">{sav.icon}</span>
                        <div className="saving-title-group" style={{ flex: 1 }}>
                          <div className="saving-title-row">
                            <h5 className="saving-title">{sav.title}</h5>
                            <button
                              className="hub-btn-icon-danger"
                              onClick={() => handleDeleteSaving(sav.id)}
                              title="Hapus Target"
                            >
                              🗑️
                            </button>
                          </div>
                          <span className="saving-amounts">
                            Rp {(sav.current || 0).toLocaleString("id-ID")} / Rp{" "}
                            {(sav.target || 0).toLocaleString("id-ID")} • (
                            {sav.category})
                          </span>
                        </div>
                      </div>

                      <div className="saving-progress-bg">
                        <div
                          className="saving-progress-fill"
                          style={{ width: `${percent}%` }}
                        />
                      </div>

                      {/* Baris Tombol Aksi: Kiri (Tarik) - Tengah (Tercapai) - Kanan (Nabung) */}
                      <div className="saving-footer-row">
                        {/* Tombol Pengurangan Tabungan (Kiri) */}
                        <div className="quick-withdraw-group">
                          <button
                            className="saving-withdraw-fund-btn"
                            onClick={() => handleWithdrawSaving(sav, 20000)}
                            title="Tarik 20.000"
                          >
                            -20rb
                          </button>
                          <button
                            className="saving-withdraw-fund-btn"
                            onClick={() => handleWithdrawSaving(sav, 50000)}
                            title="Tarik 50.000"
                          >
                            -50rb
                          </button>
                          <button
                            className="saving-withdraw-fund-btn"
                            onClick={() => handleWithdrawSaving(sav, 100000)}
                            title="Tarik 100.000"
                          >
                            -100rb
                          </button>
                        </div>

                        {/* Text Progress Tercapai (Tengah) */}
                        <span className="saving-percent-text">
                          {percent}% Tercapai
                        </span>

                        {/* Tombol Tambah Tabungan (Kanan) */}
                        <div className="quick-deposit-group">
                          <button
                            className="saving-add-fund-btn"
                            onClick={() => handleDepositSaving(sav, 20000)}
                            title="Tabung 20.000"
                          >
                            +20rb
                          </button>
                          <button
                            className="saving-add-fund-btn"
                            onClick={() => handleDepositSaving(sav, 50000)}
                            title="Tabung 50.000"
                          >
                            +50rb
                          </button>
                          <button
                            className="saving-add-fund-btn"
                            onClick={() => handleDepositSaving(sav, 100000)}
                            title="Tabung 100.000"
                          >
                            +100rb
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="empty-state-text">
                Belum ada target tabungan yang dibuat.
              </p>
            )}
          </div>
        </div>

        {/* Kolom Kanan: Pengeluaran Rutin */}
        <div className="clay-card-3d finance-half-col">
          <div className="finance-section-top-bar">
            <div>
              <h3 className="clay-card-title">Pengeluaran Rutin</h3>
            </div>
            <button
              className="clay-btn-primary"
              style={{ fontSize: "11px", padding: "6px 12px" }}
              onClick={() => setIsRecModalOpen(true)}
            >
              + Rutin
            </button>
          </div>

          <div className="clay-todo-scroll-box">
            {recurringList.length > 0 ? (
              <div className="savings-vertical-list">
                {recurringList.map((rec) => {
                  const todayStr = new Date().toISOString().split("T")[0];
                  const isDeducted = rec.lastDeductedDate === rec.dueDate;

                  return (
                    <div
                      key={rec.id}
                      className="saving-vertical-card"
                      style={{ backgroundColor: "#fef6eb" }}
                    >
                      <div className="saving-card-header">
                        <span className="saving-icon">{rec.icon}</span>
                        <div className="saving-title-group" style={{ flex: 1 }}>
                          <div className="saving-title-row">
                            <h5 className="saving-title">{rec.title}</h5>
                            <span className="doc-status-pill draft">
                              {rec.category}
                            </span>
                          </div>
                          <span className="saving-amounts">
                            Rp {(rec.amount || 0).toLocaleString("id-ID")} •
                            Tanggal: {formatIndoDate(rec.dueDate)}
                          </span>
                        </div>
                      </div>

                      <div
                        className="saving-footer-row"
                        style={{ marginTop: "6px" }}
                      >
                        <span
                          className="saving-percent-text"
                          style={{
                            color: isDeducted ? "#059669" : "#d97706",
                            fontSize: "10px",
                          }}
                        >
                          {isDeducted
                            ? "✅ Terpotong Otomatis"
                            : todayStr >= rec.dueDate
                              ? "Memproses..."
                              : "Menunggu Tanggal"}
                        </span>
                        <button
                          className="hub-btn-icon-danger"
                          onClick={() => handleDeleteRecurring(rec.id)}
                          title="Hapus pengeluaran rutin"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="empty-state-text">
                Belum ada pengeluaran rutin tercatat.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 4. MODAL TAMBAH DATA KEUANGAN */}
      {isFinModalOpen && (
        <div
          className="clay-modal-overlay"
          onClick={() => setIsFinModalOpen(false)}
        >
          <div className="clay-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">💵</span>
                <div>
                  <h3 className="clay-card-title">Catat Transaksi Kas</h3>
                  <p className="clay-card-subtitle">
                    Tulis data keuangan kamu disini cinta
                  </p>
                </div>
              </div>
              <button
                className="clay-modal-close-btn"
                onClick={() => setIsFinModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form className="clay-modal-form" onSubmit={handleAddFinance}>
              {/* FITUR 💰 5: PRESET CEPAT PENGELOLAAN BUDGET PEJUANG / KAMPUS */}
              <div className="finance-preset-chips-wrap">
                <span className="preset-chips-label">Preset Cepat:</span>
                <div className="preset-chips-row">
                  <button
                    type="button"
                    className="preset-chip-btn"
                    onClick={() => handleApplyPreset("Beli Paket Try Out SNBT", 35000, "expense")}
                  >
                    🎯 Try Out (35rb)
                  </button>
                  <button
                    type="button"
                    className="preset-chip-btn"
                    onClick={() => handleApplyPreset("Buku / Modul Soal", 50000, "expense")}
                  >
                    📚 Modul Soal (50rb)
                  </button>
                  <button
                    type="button"
                    className="preset-chip-btn"
                    onClick={() => handleApplyPreset("Print Laporan Praktikum", 15000, "expense")}
                  >
                    📑 Print Laporan (15rb)
                  </button>
                  <button
                    type="button"
                    className="preset-chip-btn"
                    onClick={() => handleApplyPreset("Diktat / Modul Kuliah", 60000, "expense")}
                  >
                    📖 Diktat Kuliah (60rb)
                  </button>
                  <button
                    type="button"
                    className="preset-chip-btn"
                    onClick={() => handleApplyPreset("Jas Lab & Alat Tulis", 50000, "expense")}
                  >
                    🥼 Jas Lab / ATK (50rb)
                  </button>
                  <button
                    type="button"
                    className="preset-chip-btn"
                    onClick={() => handleApplyPreset("Biaya Pendaftaran Ujian Mandiri", 250000, "expense")}
                  >
                    🏛️ Ujian Mandiri (250rb)
                  </button>
                  <button
                    type="button"
                    className="preset-chip-btn"
                    onClick={() => handleApplyPreset("Belajar Cafe / Transport", 25000, "expense")}
                  >
                    ☕ Cafe/Transport (25rb)
                  </button>
                  <button
                    type="button"
                    className="preset-chip-btn"
                    onClick={() => handleApplyPreset("Makan Siang Kampus", 25000, "expense")}
                  >
                    🍱 Makan Siang (25rb)
                  </button>
                </div>
              </div>

              <div className="clay-form-group">
                <label className="clay-form-label">Keterangan Transaksi</label>
                <input
                  type="text"
                  className="clay-form-input"
                  placeholder="Print Laporan Praktikum..."
                  value={finTitle}
                  onChange={(e) => setFinTitle(e.target.value)}
                  required
                />
              </div>

              <div className="clay-form-group">
                <label className="clay-form-label">Jumlah Nominal (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  className="clay-form-input"
                  placeholder="50.000"
                  value={formatRupiahInput(finAmount)}
                  onChange={(e) => setFinAmount(parseRupiahDigits(e.target.value))}
                  required
                />
              </div>

              <div className="clay-form-group">
                <label className="clay-form-label">Tipe Transaksi</label>
                <ClaySelect
                  value={finType}
                  onChange={(val) => setFinType(val)}
                  options={[
                    { value: "expense", label: "Pengeluaran (-)" },
                    { value: "income", label: "Pemasukan (+)" },
                  ]}
                />
              </div>

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="clay-btn-secondary hub-btn-half"
                  onClick={() => setIsFinModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="clay-btn-primary hub-btn-half">
                  Simpan Transaksi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. MODAL TAMBAH TARGET TABUNGAN */}
      {isSavModalOpen && (
        <div
          className="clay-modal-overlay"
          onClick={() => setIsSavModalOpen(false)}
        >
          <div className="clay-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">🎯</span>
                <div>
                  <h3 className="clay-card-title">Buat Target Tabungan</h3>
                  <p className="clay-card-subtitle">
                    Buat target finansial kamu
                  </p>
                </div>
              </div>
              <button
                className="clay-modal-close-btn"
                onClick={() => setIsSavModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form className="clay-modal-form" onSubmit={handleAddSaving}>
              <div className="clay-form-group">
                <label className="clay-form-label">Nama Target / Impian</label>
                <input
                  type="text"
                  className="clay-form-input"
                  placeholder="Beli Laptop / Dana Liburan..."
                  value={savTitle}
                  onChange={(e) => setSavTitle(e.target.value)}
                  required
                />
              </div>

              <div className="clay-form-group">
                <label className="clay-form-label">Kategori Tabungan</label>
                <ClaySelect
                  value={savCategory}
                  onChange={(val) => setSavCategory(val)}
                  options={[
                    { value: "Pendidikan", label: "Pendidikan (📚)" },
                    { value: "Darurat", label: "Darurat (🛡️)" },
                    { value: "Kendaraan", label: "Kendaraan (🚗)" },
                    { value: "Liburan", label: "Liburan (✈️)" },
                    { value: "Lainnya", label: "Lainnya (🎯)" },
                  ]}
                />
              </div>

              <div className="clay-form-group">
                <label className="clay-form-label">Target Nominal (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  className="clay-form-input"
                  placeholder="2.000.000"
                  value={formatRupiahInput(savTarget)}
                  onChange={(e) => setSavTarget(parseRupiahDigits(e.target.value))}
                  required
                />
              </div>

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="clay-btn-secondary hub-btn-half"
                  onClick={() => setIsSavModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="clay-btn-primary hub-btn-half">
                  Buat Target
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. MODAL TAMBAH PENGELUARAN RUTIN */}
      {isRecModalOpen && (
        <div
          className="clay-modal-overlay"
          onClick={() => setIsRecModalOpen(false)}
        >
          <div className="clay-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="clay-modal-header">
              <div className="clay-modal-title-wrap">
                <span className="modal-icon-badge">⚡</span>
                <div>
                  <h3 className="clay-card-title">Tambah Pengeluaran Rutin</h3>
                  <p className="clay-card-subtitle">
                    Uang akan otomatis terpotong saat mencapai tanggal yang
                    ditentukan
                  </p>
                </div>
              </div>
              <button
                className="clay-modal-close-btn"
                onClick={() => setIsRecModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form className="clay-modal-form" onSubmit={handleAddRecurring}>
              <div className="clay-form-group">
                <label className="clay-form-label">
                  Nama Tagihan / Pengeluaran
                </label>
                <input
                  type="text"
                  className="clay-form-input"
                  placeholder="WiFi Kos / Listrik..."
                  value={recTitle}
                  onChange={(e) => setRecTitle(e.target.value)}
                  required
                />
              </div>

              <div className="clay-form-group">
                <label className="clay-form-label">Kategori Pengeluaran</label>
                <ClaySelect
                  value={recCategory}
                  onChange={(val) => setRecCategory(val)}
                  options={[
                    { value: "Listrik", label: "Listrik (⚡)" },
                    { value: "Internet", label: "Internet (📶)" },
                    { value: "Kost", label: "Kost (🏠)" },
                    { value: "Langganan", label: "Langganan (🎬)" },
                    { value: "Lainnya", label: "Lainnya (💡)" },
                  ]}
                />
              </div>

              <div className="clay-form-group">
                <label className="clay-form-label">Nominal (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  className="clay-form-input"
                  placeholder="150.000"
                  value={formatRupiahInput(recAmount)}
                  onChange={(e) => setRecAmount(parseRupiahDigits(e.target.value))}
                  required
                />
              </div>

              <div className="clay-form-group">
                <label className="clay-form-label">
                  Tanggal Jatuh Tempo Pembayaran
                </label>
                <input
                  type="date"
                  className="clay-form-input"
                  value={recDate}
                  onChange={(e) => setRecDate(e.target.value)}
                  required
                />
              </div>

              <div className="clay-modal-actions">
                <button
                  type="button"
                  className="clay-btn-secondary hub-btn-half"
                  onClick={() => setIsRecModalOpen(false)}
                >
                  Batal
                </button>
                <button type="submit" className="clay-btn-primary hub-btn-half">
                  Simpan Rutin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
