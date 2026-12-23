import style from "./Logo.module.css";

const Logo = ({ size = 24, isLoading = false }) => (
  <svg
    className={style.logo}
    data-loading={isLoading || undefined}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path d="M4.5 12H8c5 0 4.5-6.5 11.5-6.5" />
    <path d="M4.5 12H8c5 0 4.5 6.5 11.5 6.5" />
    <path
      className={style.flow}
      pathLength="100"
      d="M4.5 12H8c5 0 4.5-6.5 11.5-6.5"
    />
    <path
      className={style.flow}
      pathLength="100"
      d="M4.5 12H8c5 0 4.5 6.5 11.5 6.5"
    />
    <circle cx="4.5" cy="12" r="3" />
    <circle cx="19.5" cy="5.5" r="3" />
    <circle cx="19.5" cy="18.5" r="3" />
  </svg>
);

export default Logo;
