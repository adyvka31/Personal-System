import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";

/**
 * Custom Claymorphic Select Dropdown yang dirender menggunakan React Portal (document.body).
 * Tidak pernah terpotong oleh overflow modal popup maupun mendorong footer modal saat dibuka.
 */
export default function ClaySelect({
  value,
  onChange,
  options = [],
  placeholder = "-- Pilih --",
  className = "",
  triggerClassName = "",
  compact = false,
  disabled = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState({});
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const selectedOption = options.find((opt) => String(opt.value) === String(value));
  const displayLabel = selectedOption ? selectedOption.label : placeholder;

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const estimatedMenuHeight = Math.min(260, options.length * 40 + 16);

    const spaceBelow = viewportHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow;

    const minWidth = Math.max(rect.width, compact ? 130 : rect.width);
    const left = Math.min(rect.left, viewportWidth - minWidth - 12);

    if (openUpward) {
      setMenuStyle({
        position: "fixed",
        bottom: `${viewportHeight - rect.top + 6}px`,
        left: `${Math.max(12, left)}px`,
        width: `${minWidth}px`,
        maxHeight: `${Math.min(260, spaceAbove)}px`,
        zIndex: 2000000,
      });
    } else {
      setMenuStyle({
        position: "fixed",
        top: `${rect.bottom + 6}px`,
        left: `${Math.max(12, left)}px`,
        width: `${minWidth}px`,
        maxHeight: `${Math.min(260, Math.max(120, spaceBelow))}px`,
        zIndex: 2000000,
      });
    }
  }, [options.length, compact]);

  const handleToggle = () => {
    if (disabled) return;
    if (!isOpen) {
      updatePosition();
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  };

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
      // Abaikan jika user sedang men-scroll di dalam dropdown menu itu sendiri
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
            {options.map((opt, idx) => {
              const isSelected = String(opt.value) === String(value);
              const showGroupHeader =
                opt.group && (idx === 0 || options[idx - 1].group !== opt.group);

              return (
                <div key={`${opt.value}_${idx}`}>
                  {showGroupHeader && (
                    <div className="clay-dropdown-group-label">{opt.group}</div>
                  )}
                  <div
                    role="option"
                    aria-selected={isSelected}
                    className={`clay-custom-dropdown-item ${isSelected ? "selected" : ""}`}
                    onClick={() => handleSelect(opt.value)}
                  >
                    <span>{opt.label}</span>
                    {isSelected && <span className="dropdown-check-mark">✓</span>}
                  </div>
                </div>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}
