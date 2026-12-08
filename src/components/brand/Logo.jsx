// The church's original logo, prepared from the supplied artwork as transparent PNGs.
// `tone` picks the ink for the surface it sits on: "dark" ink for light surfaces,
// "light" ink for the black rail, the splash and the auth panel.
const SRC = {
  dark: { full: "./brand/logo.png", mark: "./brand/mark.png" },
  light: { full: "./brand/logo-light.png", mark: "./brand/mark-light.png" },
};

export function LogoMark({ size = 40, tone = "dark", className = "" }) {
  return (
    <img
      src={SRC[tone].mark}
      alt="Rise-Up Bible Church"
      style={{ height: size, width: "auto" }}
      className={className}
    />
  );
}

export default function Logo({ size = 48, tone = "dark", withWordmark = true, className = "" }) {
  if (!withWordmark) return <LogoMark size={size} tone={tone} className={className} />;
  return (
    <img
      src={SRC[tone].full}
      alt="Rise-Up Bible Church"
      style={{ height: size, width: "auto" }}
      className={className}
    />
  );
}
