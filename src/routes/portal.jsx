import { Navigate } from "react-router-dom";

// The portal chooser is retired: "/" is the single sign-in page for members and
// the office. Old links and bookmarks land there instead of the old screen.
export default function PortalRedirect() {
  return <Navigate to="/" replace />;
}