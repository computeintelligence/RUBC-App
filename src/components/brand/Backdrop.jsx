// Fixed decorative background: light rays, bronze glows, drifting gold orb and film grain.
export function Backdrop() {
  return (
    <>
      <div className="ph-bg-layers" aria-hidden="true" />
      <div className="ph-orb" aria-hidden="true" />
      <div className="ph-grain" aria-hidden="true" />
    </>
  );
}

export default Backdrop;