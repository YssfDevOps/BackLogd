/** The app’s logo. `public/favicon.svg` is the only copy; every icon comes from it. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <img
      className="logo-mark"
      src={`${import.meta.env.BASE_URL}favicon.svg`}
      width={size}
      height={size}
      alt="BackLogd"
    />
  );
}
