import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";

/**
 * Custom Claymorphic Select Dropdown yang dirender menggunakan React Portal (document.body).
 * Mendukung pencarian otomatis saat jumlah opsi banyak, serta tidak pernah terpotong oleh overflow modal.
 */
export default function ClaySelect({
  value,
  onChange,
  options = [],
  placeholder = "-- Pilih --",
  searchPlaceholder = "Cari...",
  searchable,
  className = "",
  triggerClassName = "",
  compact = false,
  disabled = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [menuStyle, setMenuStyle] = useState({});
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const searchInputRef = useRef(null);

  const isSearchable =
    typeof searchable === "boolean" ? searchable : options.length >= 8;

  const selectedOption = options.find((opt) => String(opt.value) === String(value));
  const displayLabel = selectedOption ? selectedOption.label : placeholder;

  const filteredOptions = useMemo(() => {
    if (!isSearchable || !searchQuery.trim()) return options;
    const q = searchQuery.trim().toLowerCase();
    return options.filter(
      (opt) =>
        String(opt.label || "").toLowerCase().includes(q) ||
        String(opt.group || "").toLowerCase().includes(q),
    );
  }, [options, isSearchable, searchQuery]);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const searchHeaderHeight = isSearchable ? 48 : 0;
    const estimatedMenuHeight = Math.min(
      280,
      options.length * 40 + 16 + searchHeaderHeight,
    );

    const spaceBelow = viewportHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow;

    const minWidth = Math.max(rect.width, compact ? 160 : rect.width);
    const left = Math.min(rect.left, viewportWidth - minWidth - 12);

    if (openUpward) {
      setMenuStyle({
        position: "fixed",
        bottom: `${viewportHeight - rect.top + 6}px`,
        left: `${Math.max(12, left)}px`,
        width: `${minWidth}px`,
        maxHeight: `${Math.min(280, spaceAbove)}px`,
        zIndex: 2000000,
      });
    } else {
      setMenuStyle({
        position: "fixed",
        top: `${rect.bottom + 6}px`,
        left: `${Math.max(12, left)}px`,
        width: `${minWidth}px`,
        maxHeight: `${Math.min(280, Math.max(140, spaceBelow))}px`,
        zIndex: 2000000,
      });
    }
  }, [options.length, compact, isSearchable]);

  const handleToggle = () => {
    if (disabled) return;
    if (!isOpen) {
      setSearchQuery("");
      updatePosition();
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    if (isSearchable) {
      const raf = requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
      return () => cancelAnimationFrame(raf);
    }
    return undefined;
  }, [isOpen, isSearchable]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(e.target) &&
        menuRef.current &&
        !menuRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    const handleScrollOrResize = (e) => {
      if (menuRef.current && menuRef.current.contains(e.target)) {
        return;
      }
      updatePosition();
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [isOpen, updatePosition]);

  const handleSelect = (optValue) => {
    if (onChange) {
      onChange(optValue);
    }
    setSearchQuery("");
    setIsOpen(false);
  };

  return (
    <div className={`clay-select-wrapper ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        className={`clay-custom-select-trigger ${compact ? "compact" : ""} ${isOpen ? "open" : ""} ${triggerClassName}`}
        onClick={handleToggle}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className={`clay-select-value-text ${!selectedOption ? "placeholder" : ""}`}>
          {displayLabel}
        </span>
        <span className={`select-arrow-icon ${isOpen ? "rotated" : ""}`}>▼</span>
      </button>

      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            className="clay-custom-dropdown-portal-list"
            style={menuStyle}
            role="listbox"
          >
            {isSearchable && (
              <div
                className="clay-dropdown-search-wrap"
                onClick={(e) => e.stopPropagation()}
              >
                <input
                  ref={searchInputRef}
                  type="text"
                  className="clay-dropdown-search-input"
                  placeholder={searchPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            )}

            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt, idx) => {
                const isSelected = String(opt.value) === String(value);
                const isDisabled = Boolean(opt.disabled);
                const showGroupHeader =
                  opt.group &&
                  (idx === 0 || filteredOptions[idx - 1].group !== opt.group);

                return (
                  <div key={`${opt.value}_${idx}`}>
                    {showGroupHeader && (
                      <div className="clay-dropdown-group-label">{opt.group}</div>
                    )}
                    <div
                      role="option"
                      aria-selected={isSelected}
                      aria-disabled={isDisabled}
                      className={`clay-custom-dropdown-item ${isSelected ? "selected" : ""} ${isDisabled ? "disabled" : ""}`}
                      onClick={() => {
                        if (isDisabled) return;
                        handleSelect(opt.value);
                      }}
                    >
                      <span>{opt.label}</span>
                      {isSelected && <span className="dropdown-check-mark">✓</span>}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="clay-dropdown-empty-state">Tidak ditemukan</div>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
